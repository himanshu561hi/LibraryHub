import crypto from 'node:crypto';
import {
  Question,
  Exam,
  PracticeSession,
  MockTest,
  ExamAttempt,
  QuestionBookmark,
  QuestionReport,
  SiteSetting,
} from '../../models/index.js';
import { successResponse, errorResponse } from '../../utils/response.js';
import {
  resolveTenantId,
  cryptoShuffle,
  randomizeQuestionOptions,
  mapDisplayOptionToOriginal,
  sanitizeQuestionForStudent,
  evaluateSessionItems,
} from '../../services/examPrep/questionBankService.js';
import { getCache, setCache } from '../../services/examPrep/metadataCache.js';
import { getKolkataDateKey } from '../../utils/attendanceCode.js';

const computeCoverageStatus = (publishedCount) => {
  if (publishedCount >= 1000) return 'AVAILABLE';
  if (publishedCount >= 300) return 'PARTIAL_COVERAGE';
  if (publishedCount > 0) return 'LIMITED_PRACTICE';
  return 'COMING_SOON';
};

export const getVisibility = async (req, res, next) => {
  try {
    const setting = await SiteSetting.findOne({ key: 'exam_prep_enabled' }).lean();
    return successResponse(res, { examPrepEnabled: setting?.value === true });
  } catch (err) {
    next(err);
  }
};

export const requireExamPrepEnabled = async (req, res, next) => {
  try {
    if (req.user?.isAdmin) return next();
    const setting = await SiteSetting.findOne({ key: 'exam_prep_enabled' }).lean();
    if (setting?.value !== true) {
      return errorResponse(
        res,
        'Exam Preparation module is currently hidden by the administrator.',
        403,
        'EXAM_PREP_DISABLED'
      );
    }
    return next();
  } catch (err) {
    next(err);
  }
};

export const getOverview = async (req, res, next) => {
  try {
    const tenantId = resolveTenantId(req.user);
    const userId = req.user._id;

    const [publishedCount, attempts, openSession, bookmarkCount, mockTestsCount] = await Promise.all([
      Question.countDocuments({ lifecycleStatus: 'PUBLISHED' }),
      ExamAttempt.find({ tenantId, userId }).sort({ submittedAt: -1 }).limit(20).lean(),
      PracticeSession.findOne({ tenantId, userId, status: 'IN_PROGRESS' }).sort({ updatedAt: -1 }).lean(),
      QuestionBookmark.countDocuments({ tenantId, userId }),
      MockTest.countDocuments({ tenantId, isPublished: true }),
    ]);

    let totalAttempted = 0;
    let totalCorrect = 0;
    let totalIncorrect = 0;
    const subjStats = {};

    for (const att of attempts) {
      totalAttempted += att.attempted || 0;
      totalCorrect += att.correct || 0;
      totalIncorrect += att.incorrect || 0;
      for (const [subj, st] of Object.entries(att.subjectBreakdown || {})) {
        if (!subjStats[subj]) subjStats[subj] = { attempted: 0, correct: 0 };
        subjStats[subj].attempted += st.attempted || 0;
        subjStats[subj].correct += st.correct || 0;
      }
    }

    const overallAccuracy = totalAttempted > 0 ? Number(((totalCorrect / totalAttempted) * 100).toFixed(2)) : 0;
    const weakSubjects = Object.entries(subjStats)
      .map(([subject, st]) => ({
        subject,
        attempted: st.attempted,
        accuracy: st.attempted > 0 ? Number(((st.correct / st.attempted) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => a.accuracy - b.accuracy)
      .slice(0, 5);

    return successResponse(res, {
      targetExam: req.user.targetExam || null,
      publishedQuestions: publishedCount,
      totalAttempted,
      totalCorrect,
      totalIncorrect,
      overallAccuracy,
      bookmarkCount,
      completedMockTests: attempts.filter((a) => a.attemptType === 'MOCK_TEST').length,
      availableMockTests: mockTestsCount,
      recentAttempts: attempts.slice(0, 5),
      weakSubjects,
      incompleteSession: openSession
        ? {
            sessionId: openSession.sessionId,
            examCode: openSession.examCode,
            subject: openSession.subject,
            totalQuestions: openSession.totalQuestions,
            currentQuestionIndex: openSession.currentQuestionIndex,
            mode: openSession.mode,
          }
        : null,
    });
  } catch (err) {
    next(err);
  }
};

export const listExams = async (req, res, next) => {
  try {
    const cacheKey = 'exams_with_counts';
    const cached = getCache(cacheKey);
    if (cached) return successResponse(res, cached);

    const [exams, counts] = await Promise.all([
      Exam.find({ isActive: true }).sort({ category: 1, name: 1 }).lean(),
      Question.aggregate([
        { $match: { lifecycleStatus: 'PUBLISHED' } },
        { $unwind: '$examTags' },
        { $group: { _id: '$examTags', count: { $sum: 1 } } },
      ]),
    ]);
    const countMap = new Map(counts.map((c) => [c._id, c.count]));
    const data = exams.map((e) => {
      const publishedQuestionCount = countMap.get(e.code) || 0;
      return {
        ...e,
        publishedQuestionCount,
        coverageStatus: computeCoverageStatus(publishedQuestionCount),
      };
    });
    setCache(cacheKey, data, 60_000);
    return successResponse(res, data);
  } catch (err) {
    next(err);
  }
};

export const listSubjectsAndTopics = async (req, res, next) => {
  try {
    const { examCode } = req.query;
    const normCode = examCode ? String(examCode).toUpperCase() : 'ALL';
    const cacheKey = `subjects_${normCode}`;
    const cached = getCache(cacheKey);
    if (cached) return successResponse(res, cached);

    const match = { lifecycleStatus: 'PUBLISHED' };
    if (examCode) match.examTags = normCode;

    const rows = await Question.aggregate([
      { $match: match },
      { $group: { _id: { subject: '$subject', topic: '$topic' }, count: { $sum: 1 } } },
      { $sort: { '_id.subject': 1, '_id.topic': 1 } },
    ]);

    const bySubject = {};
    for (const r of rows) {
      const s = r._id.subject || 'Unknown';
      const t = r._id.topic || 'General';
      if (!bySubject[s]) bySubject[s] = { subject: s, totalQuestions: 0, topics: [] };
      bySubject[s].totalQuestions += r.count;
      bySubject[s].topics.push({ topic: t, count: r.count });
    }
    const result = Object.values(bySubject);
    setCache(cacheKey, result, 60_000);
    return successResponse(res, result);
  } catch (err) {
    next(err);
  }
};

export const listMockTests = async (req, res, next) => {
  try {
    const tenantId = resolveTenantId(req.user);
    const { examCode } = req.query;
    const filter = { tenantId, isPublished: true };
    if (examCode) filter.examCode = String(examCode).toUpperCase();
    const tests = await MockTest.find(filter).sort({ createdAt: -1 }).lean();
    return successResponse(res, tests);
  } catch (err) {
    next(err);
  }
};

export const startSession = async (req, res, next) => {
  try {
    const tenantId = resolveTenantId(req.user);
    const userId = req.user._id;
    const {
      examCode = null,
      subject = null,
      topic = null,
      difficulty = 'mixed',
      language = 'en',
      mode = 'LEARNING',
      sessionType = 'PRACTICE',
      questionCount = 10,
      durationMinutes = null,
      positiveMarks = 1,
      negativeMarks = 0,
      mockTestId = null,
    } = req.body || {};

    const count = Math.min(Math.max(Number(questionCount) || 10, 1), 100);
    const query = { lifecycleStatus: 'PUBLISHED' };
    if (examCode) query.examTags = String(examCode).toUpperCase();
    if (subject) query.subject = subject;
    if (topic) query.topic = topic;
    if (difficulty && difficulty !== 'mixed') query.difficulty = difficulty;
    if (language) query.availableLanguages = language;

    let candidates = [];
    if (sessionType === 'BOOKMARKED') {
      const bms = await QuestionBookmark.find({ tenantId, userId }).select('questionId').lean();
      const ids = bms.map((b) => b.questionId);
      if (ids.length === 0) {
        return errorResponse(res, 'No bookmarked questions found.', 400, 'NO_QUESTIONS_AVAILABLE');
      }
      candidates = await Question.find({ lifecycleStatus: 'PUBLISHED', questionId: { $in: ids } }).lean();
    } else if (sessionType === 'RETRY_INCORRECT') {
      const recent = await PracticeSession.find({ tenantId, userId, status: 'COMPLETED' })
        .sort({ submittedAt: -1 })
        .limit(10)
        .select('items')
        .lean();
      const wrongIds = new Set();
      for (const s of recent) {
        for (const it of s.items || []) {
          if (it.isCorrect === false) wrongIds.add(it.questionId);
        }
      }
      if (wrongIds.size === 0) {
        return errorResponse(res, 'No incorrect questions found to retry.', 400, 'NO_QUESTIONS_AVAILABLE');
      }
      candidates = await Question.find({ lifecycleStatus: 'PUBLISHED', questionId: { $in: Array.from(wrongIds) } }).lean();
    } else {
      candidates = await Question.find(query).limit(count * 3).lean();
    }

    if (candidates.length === 0) {
      return errorResponse(
        res,
        'No published questions match your selected filters. Ask an administrator to review and publish eligible questions.',
        400,
        'NO_QUESTIONS_AVAILABLE'
      );
    }

    const selected = cryptoShuffle(candidates).slice(0, count);
    const items = selected.map((q, idx) => {
      const { displayedOptions, optionOrderMap } = randomizeQuestionOptions(q.options || []);
      return {
        questionId: q.questionId,
        questionVersion: q.versionNumber || 1,
        optionOrderMap,
        displayedOptions,
        selectedDisplayOption: null,
        selectedOriginalOption: null,
        state: idx === 0 ? 'UNANSWERED' : 'NOT_VISITED',
        isCorrect: null,
        timeSpentSeconds: 0,
      };
    });

    const durationSeconds = durationMinutes ? Number(durationMinutes) * 60 : null;
    const startedAt = new Date();
    const expiresAt = durationSeconds ? new Date(startedAt.getTime() + durationSeconds * 1000) : null;
    const sessionId = `ps_${crypto.randomBytes(10).toString('hex')}`;

    const session = await PracticeSession.create({
      sessionId,
      tenantId,
      userId,
      examCode: examCode ? String(examCode).toUpperCase() : null,
      subject,
      topic,
      difficulty,
      language: language === 'hi' ? 'hi' : 'en',
      mode: mode === 'EXAM' ? 'EXAM' : 'LEARNING',
      sessionType,
      mockTestId: mockTestId || null,
      totalQuestions: items.length,
      durationSeconds,
      positiveMarks: Number(positiveMarks) || 1,
      negativeMarks: Number(negativeMarks) || 0,
      currentQuestionIndex: 0,
      items,
      status: 'IN_PROGRESS',
      startedAt,
      expiresAt,
    });

    const sanitizedQuestions = selected.map((q, i) => sanitizeQuestionForStudent(q, items[i]));

    return successResponse(
      res,
      {
        sessionId: session.sessionId,
        mode: session.mode,
        language: session.language,
        totalQuestions: session.totalQuestions,
        durationSeconds: session.durationSeconds,
        expiresAt: session.expiresAt,
        currentQuestionIndex: 0,
        status: session.status,
        questions: sanitizedQuestions,
        palette: items.map((it, idx) => ({
          index: idx,
          questionId: it.questionId,
          state: it.state,
          selectedDisplayOption: it.selectedDisplayOption,
        })),
      },
      'Practice session started',
      201
    );
  } catch (err) {
    next(err);
  }
};

export const getSession = async (req, res, next) => {
  try {
    const tenantId = resolveTenantId(req.user);
    const { sessionId } = req.params;
    const session = await PracticeSession.findOne({ sessionId, tenantId, userId: req.user._id }).lean();
    if (!session) {
      return errorResponse(res, 'Practice session not found.', 404, 'SESSION_NOT_FOUND');
    }

    const qIds = session.items.map((i) => i.questionId);
    const qs = await Question.find({ questionId: { $in: qIds } }).lean();
    const qMap = new Map(qs.map((q) => [q.questionId, q]));

    const remainingSeconds = session.expiresAt
      ? Math.max(0, Math.floor((new Date(session.expiresAt).getTime() - Date.now()) / 1000))
      : null;

    return successResponse(res, {
      sessionId: session.sessionId,
      mode: session.mode,
      language: session.language,
      examCode: session.examCode,
      subject: session.subject,
      topic: session.topic,
      totalQuestions: session.totalQuestions,
      durationSeconds: session.durationSeconds,
      remainingSeconds,
      expiresAt: session.expiresAt,
      currentQuestionIndex: session.currentQuestionIndex,
      status: session.status,
      questions: session.items.map((it) => sanitizeQuestionForStudent(qMap.get(it.questionId), it)),
      palette: session.items.map((it, idx) => ({
        index: idx,
        questionId: it.questionId,
        state: it.state,
        selectedDisplayOption: it.selectedDisplayOption,
      })),
    });
  } catch (err) {
    next(err);
  }
};

export const submitAnswer = async (req, res, next) => {
  try {
    const tenantId = resolveTenantId(req.user);
    const { sessionId } = req.params;
    const { questionId, selectedDisplayOption, markForReview = false, timeSpentSeconds = 0, currentQuestionIndex } = req.body || {};

    const session = await PracticeSession.findOne({ sessionId, tenantId, userId: req.user._id });
    if (!session) return errorResponse(res, 'Practice session not found.', 404, 'SESSION_NOT_FOUND');
    if (session.status !== 'IN_PROGRESS') return errorResponse(res, 'Session is already closed.', 400, 'SESSION_CLOSED');

    if (session.expiresAt && Date.now() > new Date(session.expiresAt).getTime()) {
      return errorResponse(res, 'Session time has expired. Please finish the session.', 400, 'SESSION_EXPIRED');
    }

    const idx = session.items.findIndex((i) => i.questionId === questionId);
    if (idx === -1) return errorResponse(res, 'Question is not part of this session.', 400, 'INVALID_QUESTION');

    const item = session.items[idx];
    const cleanOpt = selectedDisplayOption ? String(selectedDisplayOption).toUpperCase() : null;
    const origOpt = mapDisplayOptionToOriginal(cleanOpt, item.optionOrderMap);
    if (cleanOpt && !origOpt) {
      return errorResponse(res, 'Invalid option selection.', 400, 'INVALID_OPTION');
    }

    item.selectedDisplayOption = cleanOpt;
    item.selectedOriginalOption = origOpt;
    item.timeSpentSeconds = Number(timeSpentSeconds || item.timeSpentSeconds || 0);
    item.answeredAt = cleanOpt ? new Date() : null;

    if (cleanOpt && markForReview) item.state = 'ANSWERED_AND_MARKED';
    else if (cleanOpt) item.state = 'ANSWERED';
    else if (markForReview) item.state = 'MARKED_FOR_REVIEW';
    else item.state = 'UNANSWERED';

    if (typeof currentQuestionIndex === 'number' && currentQuestionIndex >= 0 && currentQuestionIndex < session.items.length) {
      session.currentQuestionIndex = currentQuestionIndex;
    }

    let feedback = null;
    if (session.mode === 'LEARNING' && cleanOpt) {
      const q = await Question.findOne({ questionId }).select('+correctOption +explanation.en +explanation.hi').lean();
      const isCorrect = Boolean(q && origOpt === String(q.correctOption).toUpperCase());
      item.isCorrect = isCorrect;
      const correctDisplayOption = Object.entries(item.optionOrderMap || {}).find(
        ([, orig]) => String(orig).toUpperCase() === String(q?.correctOption || '').toUpperCase()
      )?.[0] || null;
      feedback = {
        isCorrect,
        correctDisplayOption,
        explanation: q?.explanation || { en: null, hi: null },
        attribution: q?.source?.attribution || null,
      };
    }

    session.markModified('items');
    await session.save();

    return successResponse(res, {
      questionId,
      state: item.state,
      selectedDisplayOption: item.selectedDisplayOption,
      ...(feedback ? { feedback } : {}),
    });
  } catch (err) {
    next(err);
  }
};

export const skipQuestion = async (req, res, next) => {
  try {
    const tenantId = resolveTenantId(req.user);
    const { sessionId } = req.params;
    const { questionId, markForReview = false } = req.body || {};

    const session = await PracticeSession.findOne({ sessionId, tenantId, userId: req.user._id });
    if (!session) return errorResponse(res, 'Practice session not found.', 404, 'SESSION_NOT_FOUND');
    if (session.status !== 'IN_PROGRESS') return errorResponse(res, 'Session is already closed.', 400, 'SESSION_CLOSED');

    const item = session.items.find((i) => i.questionId === questionId);
    if (!item) return errorResponse(res, 'Question not found in session.', 400, 'INVALID_QUESTION');

    item.state = markForReview ? 'MARKED_FOR_REVIEW' : 'SKIPPED';
    session.markModified('items');
    await session.save();

    return successResponse(res, { questionId, state: item.state });
  } catch (err) {
    next(err);
  }
};

export const finishSession = async (req, res, next) => {
  try {
    const tenantId = resolveTenantId(req.user);
    const { sessionId } = req.params;

    // Atomic transition guard prevents duplicate final submissions
    const session = await PracticeSession.findOneAndUpdate(
      { sessionId, tenantId, userId: req.user._id, status: 'IN_PROGRESS' },
      { $set: { status: 'COMPLETED', submittedAt: new Date() } },
      { new: true }
    );
    if (!session) {
      const existing = await PracticeSession.findOne({ sessionId, tenantId, userId: req.user._id }).lean();
      if (!existing) return errorResponse(res, 'Practice session not found.', 404, 'SESSION_NOT_FOUND');
      const attempt = await ExamAttempt.findOne({ sessionId, tenantId, userId: req.user._id }).lean();
      return successResponse(res, { alreadyCompleted: true, attemptId: attempt?.attemptId || null, summary: existing.summary });
    }

    const qIds = session.items.map((i) => i.questionId);
    const qs = await Question.find({ questionId: { $in: qIds } })
      .select('+correctOption +explanation.en +explanation.hi')
      .lean();
    const qMap = new Map(qs.map((q) => [q.questionId, q]));

    const { evaluatedItems, summary, subjectBreakdown, difficultyBreakdown } = evaluateSessionItems(
      session.items.map((it) => (typeof it.toObject === 'function' ? it.toObject() : it)),
      qMap,
      session.positiveMarks,
      session.negativeMarks
    );

    session.items = evaluatedItems;
    session.summary = summary;
    session.markModified('items');
    await session.save();

    const attemptId = `att_${crypto.randomBytes(10).toString('hex')}`;
    const attempt = await ExamAttempt.create({
      attemptId,
      tenantId,
      userId: req.user._id,
      sessionId: session.sessionId,
      mockTestId: session.mockTestId,
      examCode: session.examCode,
      attemptType: session.sessionType,
      totalQuestions: session.totalQuestions,
      ...summary,
      subjectBreakdown,
      difficultyBreakdown,
      submittedAt: session.submittedAt,
    });

    return successResponse(res, { attemptId: attempt.attemptId, summary, subjectBreakdown, difficultyBreakdown });
  } catch (err) {
    next(err);
  }
};

export const getAttemptResult = async (req, res, next) => {
  try {
    const tenantId = resolveTenantId(req.user);
    const { attemptId } = req.params;
    const attempt = await ExamAttempt.findOne({ attemptId, tenantId, userId: req.user._id }).lean();
    if (!attempt) return errorResponse(res, 'Attempt result not found.', 404, 'ATTEMPT_NOT_FOUND');

    const session = await PracticeSession.findOne({ sessionId: attempt.sessionId, tenantId, userId: req.user._id }).lean();
    const qIds = (session?.items || []).map((i) => i.questionId);
    const qs = await Question.find({ questionId: { $in: qIds } })
      .select('+correctOption +explanation.en +explanation.hi')
      .lean();
    const qMap = new Map(qs.map((q) => [q.questionId, q]));

    const review = (session?.items || []).map((it) => {
      const q = qMap.get(it.questionId);
      const correctDisplayOption = Object.entries(it.optionOrderMap || {}).find(
        ([, orig]) => String(orig).toUpperCase() === String(q?.correctOption || '').toUpperCase()
      )?.[0] || null;
      return {
        questionId: it.questionId,
        subject: q?.subject,
        topic: q?.topic,
        difficulty: q?.difficulty,
        question: q?.question,
        options: it.displayedOptions,
        selectedDisplayOption: it.selectedDisplayOption,
        correctDisplayOption,
        isCorrect: it.isCorrect,
        explanation: q?.explanation || { en: null, hi: null },
        sourceAttribution: q?.source?.attribution || null,
      };
    });

    return successResponse(res, { attempt, review });
  } catch (err) {
    next(err);
  }
};

export const listBookmarks = async (req, res, next) => {
  try {
    const tenantId = resolveTenantId(req.user);
    const bms = await QuestionBookmark.find({ tenantId, userId: req.user._id }).sort({ createdAt: -1 }).lean();
    if (bms.length === 0) return successResponse(res, []);

    const qIds = bms.map((b) => b.questionId);
    const qs = await Question.find({ questionId: { $in: qIds } })
      .select('questionId question subject topic difficulty availableLanguages')
      .lean();
    const qMap = new Map(qs.map((q) => [q.questionId, q]));

    const enriched = bms.map((b) => {
      const q = qMap.get(b.questionId);
      return {
        ...b,
        question: q?.question || null,
        subject: q?.subject || b.subject,
        topic: q?.topic || b.topic,
        difficulty: q?.difficulty || null,
        availableLanguages: q?.availableLanguages || [],
      };
    });
    return successResponse(res, enriched);
  } catch (err) {
    next(err);
  }
};

export const getDailyQuizStatus = async (req, res, next) => {
  try {
    const tenantId = resolveTenantId(req.user);
    const dateKey = getKolkataDateKey(new Date());
    const startOfDay = new Date(`${dateKey}T00:00:00+05:30`);
    const [publishedCount, todayAttempt] = await Promise.all([
      Question.countDocuments({ lifecycleStatus: 'PUBLISHED' }),
      ExamAttempt.findOne({
        tenantId,
        userId: req.user._id,
        attemptType: 'DAILY_QUIZ',
        submittedAt: { $gte: startOfDay },
      }).lean(),
    ]);

    return successResponse(res, {
      date: dateKey,
      timezone: 'Asia/Kolkata',
      questionCount: Math.min(10, publishedCount),
      available: publishedCount >= 10,
      completedToday: Boolean(todayAttempt),
      todayResult: todayAttempt
        ? {
            attemptId: todayAttempt.attemptId,
            finalScore: todayAttempt.finalScore,
            maxScore: todayAttempt.maxScore,
            accuracy: todayAttempt.accuracy,
          }
        : null,
    });
  } catch (err) {
    next(err);
  }
};

export const getRecommendations = async (req, res, next) => {
  try {
    const tenantId = resolveTenantId(req.user);
    const attempts = await ExamAttempt.find({ tenantId, userId: req.user._id })
      .sort({ submittedAt: -1 })
      .limit(15)
      .lean();

    const subjStats = {};
    for (const att of attempts) {
      for (const [subj, st] of Object.entries(att.subjectBreakdown || {})) {
        if (!subjStats[subj]) subjStats[subj] = { attempted: 0, correct: 0, incorrect: 0 };
        subjStats[subj].attempted += st.attempted || 0;
        subjStats[subj].correct += st.correct || 0;
        subjStats[subj].incorrect += st.incorrect || 0;
      }
    }

    const recommendations = [];
    const ranked = Object.entries(subjStats)
      .filter(([, st]) => st.attempted >= 3)
      .map(([subject, st]) => ({
        subject,
        attempted: st.attempted,
        accuracy: Math.round((st.correct / st.attempted) * 100),
        incorrect: st.incorrect,
      }))
      .sort((a, b) => a.accuracy - b.accuracy);

    if (ranked.length > 0 && ranked[0].accuracy < 70) {
      recommendations.push({
        type: 'WEAK_SUBJECT',
        title: `Revise ${ranked[0].subject}`,
        reason: `Your recent accuracy is ${ranked[0].accuracy}% across ${ranked[0].attempted} attempted questions.`,
        subject: ranked[0].subject,
      });
    }
    if (attempts.some((a) => (a.incorrect || 0) > 0)) {
      recommendations.push({
        type: 'RETRY_INCORRECT',
        title: 'Retry Previous Mistakes',
        reason: 'Re-attempting incorrect questions reinforces retention.',
      });
    }
    if (recommendations.length === 0) {
      recommendations.push({
        type: 'DAILY_PRACTICE',
        title: 'Take Today’s 10-Question Daily Quiz',
        reason: 'Build a consistent preparation streak with mixed verified questions.',
      });
    }
    return successResponse(res, recommendations);
  } catch (err) {
    next(err);
  }
};

export const addBookmark = async (req, res, next) => {
  try {
    const tenantId = resolveTenantId(req.user);
    const { questionId, examCode = null, note = '' } = req.body || {};
    const q = await Question.findOne({ questionId, lifecycleStatus: 'PUBLISHED' }).lean();
    if (!q) return errorResponse(res, 'Published question not found.', 404, 'QUESTION_NOT_FOUND');

    const bm = await QuestionBookmark.findOneAndUpdate(
      { tenantId, userId: req.user._id, questionId },
      { $set: { examCode, subject: q.subject, topic: q.topic, note } },
      { upsert: true, new: true }
    );
    return successResponse(res, bm, 'Question bookmarked', 201);
  } catch (err) {
    next(err);
  }
};

export const removeBookmark = async (req, res, next) => {
  try {
    const tenantId = resolveTenantId(req.user);
    await QuestionBookmark.deleteOne({ tenantId, userId: req.user._id, questionId: req.params.questionId });
    return successResponse(res, null, 'Bookmark removed');
  } catch (err) {
    next(err);
  }
};

export const listIncorrectQuestions = async (req, res, next) => {
  try {
    const tenantId = resolveTenantId(req.user);
    const sessions = await PracticeSession.find({ tenantId, userId: req.user._id, status: 'COMPLETED' })
      .sort({ submittedAt: -1 })
      .limit(20)
      .lean();
    const wrongIds = [];
    const seen = new Set();
    for (const s of sessions) {
      for (const it of s.items || []) {
        if (it.isCorrect === false && !seen.has(it.questionId)) {
          seen.add(it.questionId);
          wrongIds.push(it.questionId);
        }
      }
    }
    const qs = await Question.find({ questionId: { $in: wrongIds.slice(0, 50) }, lifecycleStatus: 'PUBLISHED' }).lean();
    return successResponse(res, qs.map((q) => sanitizeQuestionForStudent(q)));
  } catch (err) {
    next(err);
  }
};

export const listHistory = async (req, res, next) => {
  try {
    const tenantId = resolveTenantId(req.user);
    const attempts = await ExamAttempt.find({ tenantId, userId: req.user._id }).sort({ submittedAt: -1 }).limit(50).lean();
    return successResponse(res, attempts);
  } catch (err) {
    next(err);
  }
};

export const reportQuestion = async (req, res, next) => {
  try {
    const tenantId = resolveTenantId(req.user);
    const { questionId, reason, details = '' } = req.body || {};
    if (!questionId || !reason) {
      return errorResponse(res, 'questionId and reason are required.', 400, 'VALIDATION_ERROR');
    }
    const report = await QuestionReport.create({
      tenantId,
      userId: req.user._id,
      questionId,
      reason,
      details: String(details).slice(0, 1000),
    });
    return successResponse(res, report, 'Report submitted', 201);
  } catch (err) {
    next(err);
  }
};

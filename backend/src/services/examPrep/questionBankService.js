import crypto from 'node:crypto';

export const ALLOWED_LIFECYCLE_TRANSITIONS = {
  DRAFT: ['VALIDATED', 'UNDER_REVIEW', 'QUARANTINED', 'ARCHIVED'],
  VALIDATED: ['UNDER_REVIEW', 'APPROVED', 'QUARANTINED', 'DRAFT', 'ARCHIVED'],
  UNDER_REVIEW: ['APPROVED', 'VALIDATED', 'DRAFT', 'QUARANTINED', 'ARCHIVED'],
  APPROVED: ['PUBLISHED', 'UNDER_REVIEW', 'QUARANTINED', 'ARCHIVED'],
  PUBLISHED: ['ARCHIVED', 'UNDER_REVIEW', 'QUARANTINED'],
  QUARANTINED: ['DRAFT', 'UNDER_REVIEW', 'ARCHIVED'],
  ARCHIVED: ['DRAFT'],
};

export const DISPLAY_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

export const canTransitionLifecycle = (fromStatus, toStatus) => {
  if (fromStatus === toStatus) return true;
  const allowed = ALLOWED_LIFECYCLE_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
};

export const canPublishQuestion = (question) => {
  if (!question) return { ok: false, reason: 'Question not found.' };
  const licStatus = question.verification?.licenseStatus;
  if (licStatus !== 'APPROVED') {
    return { ok: false, reason: `License status must be APPROVED before publishing (current: ${licStatus || 'UNKNOWN'}).` };
  }
  const ansStatus = question.verification?.answerStatus;
  if (!['VERIFIED', 'HUMAN_APPROVED'].includes(ansStatus)) {
    return { ok: false, reason: `Answer must be VERIFIED or HUMAN_APPROVED before publishing (current: ${ansStatus || 'UNKNOWN'}).` };
  }
  if (!question.options || question.options.length < 2) {
    return { ok: false, reason: 'Question must have at least 2 options.' };
  }
  const validIds = new Set(question.options.map((o) => String(o.id).toUpperCase()));
  if (!validIds.has(String(question.correctOption || '').toUpperCase())) {
    return { ok: false, reason: 'correctOption does not match any existing option.' };
  }
  return { ok: true };
};

export const resolveTenantId = (user) => {
  if (!user) return 'library_hub_nawalpur';
  return user.tenantId || user.libraryId || 'library_hub_nawalpur';
};

export const cryptoShuffle = (items) => {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

/**
 * Randomize options securely on the server and return:
 * - displayedOptions: [{ id: 'A', en, hi }, ...]
 * - optionOrderMap: { A: 'C', B: 'A', ... }  (displayId -> originalId)
 */
export const randomizeQuestionOptions = (options = []) => {
  const shuffled = cryptoShuffle(options);
  const displayedOptions = [];
  const optionOrderMap = {};
  shuffled.forEach((opt, idx) => {
    const displayId = DISPLAY_LABELS[idx] || `OPT${idx + 1}`;
    optionOrderMap[displayId] = String(opt.id).toUpperCase();
    displayedOptions.push({
      id: displayId,
      en: opt.en ?? null,
      hi: opt.hi ?? null,
    });
  });
  return { displayedOptions, optionOrderMap };
};

/**
 * Maps a student's displayed selection (e.g. 'B') back to the original option ID
 * using the persisted optionOrderMap.
 */
export const mapDisplayOptionToOriginal = (displayOption, optionOrderMap = {}) => {
  if (!displayOption) return null;
  const key = String(displayOption).trim().toUpperCase();
  return optionOrderMap[key] || null;
};

/**
 * Strips ALL answer-revealing fields from a question before sending to a student
 * during an active session (Learning or Exam mode).
 */
export const sanitizeQuestionForStudent = (questionDoc, sessionItem = null) => {
  if (!questionDoc) return null;
  const q = typeof questionDoc.toObject === 'function' ? questionDoc.toObject() : questionDoc;
  return {
    questionId: q.questionId,
    questionType: q.questionType || 'MCQ',
    subject: q.subject,
    topic: q.topic,
    subtopic: q.subtopic || null,
    difficulty: q.difficulty || null,
    availableLanguages: q.availableLanguages || [],
    question: {
      en: q.question?.en ?? null,
      hi: q.question?.hi ?? null,
    },
    options: sessionItem?.displayedOptions || (q.options || []).map((o) => ({ id: o.id, en: o.en ?? null, hi: o.hi ?? null })),
    optionCount: q.optionCount || (q.options || []).length,
    marks: q.marks ?? 1,
    sourceAttribution: q.source?.attribution || q.source?.datasetName || null,
    // Strictly never include correctOption, explanation, normalizedHash, or verification internals here
  };
};

/**
 * Evaluates a completed (or being-submitted) session strictly on the server.
 */
export const evaluateSessionItems = (items = [], questionById = new Map(), positiveMarks = 1, negativeMarks = 0) => {
  let attempted = 0;
  let correct = 0;
  let incorrect = 0;
  let unattempted = 0;
  let totalTimeSeconds = 0;
  const subjectBreakdown = {};
  const difficultyBreakdown = {};

  const evaluatedItems = items.map((item) => {
    const q = questionById.get(item.questionId);
    const subj = q?.subject || 'Unknown';
    const diff = q?.difficulty || 'unspecified';
    if (!subjectBreakdown[subj]) {
      subjectBreakdown[subj] = { total: 0, attempted: 0, correct: 0, incorrect: 0 };
    }
    if (!difficultyBreakdown[diff]) {
      difficultyBreakdown[diff] = { total: 0, attempted: 0, correct: 0, incorrect: 0 };
    }
    subjectBreakdown[subj].total += 1;
    difficultyBreakdown[diff].total += 1;
    totalTimeSeconds += Number(item.timeSpentSeconds || 0);

    const selectedOrig = item.selectedOriginalOption || mapDisplayOptionToOriginal(item.selectedDisplayOption, item.optionOrderMap);
    if (!selectedOrig) {
      unattempted += 1;
      return { ...item, selectedOriginalOption: null, isCorrect: null };
    }

    attempted += 1;
    subjectBreakdown[subj].attempted += 1;
    difficultyBreakdown[diff].attempted += 1;

    const correctOrig = String(q?.correctOption || '').toUpperCase();
    const isCorrect = Boolean(correctOrig && selectedOrig.toUpperCase() === correctOrig);
    if (isCorrect) {
      correct += 1;
      subjectBreakdown[subj].correct += 1;
      difficultyBreakdown[diff].correct += 1;
    } else {
      incorrect += 1;
      subjectBreakdown[subj].incorrect += 1;
      difficultyBreakdown[diff].incorrect += 1;
    }
    return { ...item, selectedOriginalOption: selectedOrig, isCorrect };
  });

  const positiveScore = Number((correct * positiveMarks).toFixed(2));
  const negativeScore = Number((incorrect * negativeMarks).toFixed(2));
  const finalScore = Number((positiveScore - negativeScore).toFixed(2));
  const maxScore = Number((items.length * positiveMarks).toFixed(2));
  const accuracy = attempted > 0 ? Number(((correct / attempted) * 100).toFixed(2)) : 0;

  return {
    evaluatedItems,
    summary: {
      attempted,
      correct,
      incorrect,
      unattempted,
      positiveScore,
      negativeScore,
      finalScore,
      maxScore,
      accuracy,
      totalTimeSeconds,
    },
    subjectBreakdown,
    difficultyBreakdown,
  };
};

export default {
  ALLOWED_LIFECYCLE_TRANSITIONS,
  canTransitionLifecycle,
  canPublishQuestion,
  resolveTenantId,
  cryptoShuffle,
  randomizeQuestionOptions,
  mapDisplayOptionToOriginal,
  sanitizeQuestionForStudent,
  evaluateSessionItems,
};

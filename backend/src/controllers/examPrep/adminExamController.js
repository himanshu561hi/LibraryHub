import crypto from 'node:crypto';
import {
  Question,
  QuestionVersion,
  QuestionReview,
  DatasetImportJob,
  QuestionReport,
  Exam,
  MockTest,
  ExamAttempt,
  AuditLog,
  SiteSetting,
} from '../../models/index.js';
import { successResponse, errorResponse } from '../../utils/response.js';
import {
  canTransitionLifecycle,
  canPublishQuestion,
  resolveTenantId,
} from '../../services/examPrep/questionBankService.js';
import { invalidateExamMetadataCache } from '../../services/examPrep/metadataCache.js';

const ACTION_TO_STATUS = {
  VALIDATE: 'VALIDATED',
  APPROVE: 'APPROVED',
  REJECT: 'DRAFT',
  REQUEST_CORRECTION: 'UNDER_REVIEW',
  QUARANTINE: 'QUARANTINED',
  PUBLISH: 'PUBLISHED',
  ARCHIVE: 'ARCHIVED',
};

const writeAudit = async (req, action, entityId, details = {}) => {
  try {
    await AuditLog.create({
      actorType: 'admin',
      actorId: req.user._id,
      action,
      entityType: 'QuestionBank',
      entityId: String(entityId || ''),
      reason: details?.reason || details?.note || action,
      metadata: { actorEmail: req.user.email, ...details },
    });
  } catch {
    // Non-blocking audit write
  }
};

export const listAdminQuestions = async (req, res, next) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
    const { search, subject, topic, examCode, difficulty, language, lifecycleStatus, licensePartition } = req.query;

    const filter = {};
    if (subject) filter.subject = subject;
    if (topic) filter.topic = topic;
    if (examCode) filter.examTags = String(examCode).toUpperCase();
    if (difficulty) filter.difficulty = difficulty;
    if (language) filter.availableLanguages = language;
    if (lifecycleStatus) filter.lifecycleStatus = lifecycleStatus;
    if (licensePartition) filter['source.licensePartition'] = licensePartition;
    if (search) {
      const rx = new RegExp(String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ 'question.en': rx }, { 'question.hi': rx }, { questionId: rx }];
    }

    const [items, total] = await Promise.all([
      Question.find(filter)
        .select('+correctOption +explanation.en +explanation.hi')
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Question.countDocuments(filter),
    ]);

    return successResponse(res, {
      items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
};

export const createAdminQuestion = async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!body.question?.en && !body.question?.hi) {
      return errorResponse(res, 'Question text in English or Hindi is required.', 400, 'VALIDATION_ERROR');
    }
    if (!Array.isArray(body.options) || body.options.length < 2) {
      return errorResponse(res, 'At least 2 options are required.', 400, 'VALIDATION_ERROR');
    }
    const qText = String(body.question.en || body.question.hi).toLowerCase().trim();
    const contentHash = crypto.createHash('sha256').update(qText).digest('hex');
    const optHash = crypto.createHash('sha256').update(body.options.map((o) => String(o.en || o.hi || '').toLowerCase().trim()).sort().join('|')).digest('hex');
    const questionId = `qb_adm_${contentHash.slice(0, 14)}`;

    const doc = await Question.create({
      questionId,
      questionType: body.questionType || 'MCQ',
      examTags: body.examTags || [],
      subject: body.subject || 'General Knowledge',
      topic: body.topic || 'General',
      subtopic: body.subtopic || null,
      difficulty: body.difficulty || null,
      availableLanguages: [body.question?.en ? 'en' : null, body.question?.hi ? 'hi' : null].filter(Boolean),
      question: { en: body.question?.en || null, hi: body.question?.hi || null },
      options: body.options,
      optionCount: body.options.length,
      fourOptionEligible: body.options.length === 4,
      correctOption: String(body.correctOption || 'A').toUpperCase(),
      explanation: { en: body.explanation?.en || null, hi: body.explanation?.hi || null },
      source: {
        datasetName: 'LibraryHub Admin Authored',
        sourceUrl: 'internal://admin',
        license: 'PROPRIETARY_INTERNAL',
        licensePartition: 'PERMISSIVE_COMMERCIAL',
        sourceType: 'ADMIN_AUTHORED',
      },
      verification: {
        answerStatus: 'HUMAN_APPROVED',
        independentlyVerified: true,
        licenseStatus: 'APPROVED',
        reviewStatus: 'APPROVED',
      },
      lifecycleStatus: 'DRAFT',
      status: 'DRAFT',
      normalizedHash: contentHash,
      questionContentHash: contentHash,
      optionSetHash: optHash,
    });

    await writeAudit(req, 'QB_CREATE_QUESTION', questionId);
    return successResponse(res, doc, 'Question created as DRAFT', 201);
  } catch (err) {
    next(err);
  }
};

export const updateAdminQuestion = async (req, res, next) => {
  try {
    const { questionId } = req.params;
    const existing = await Question.findOne({ questionId }).select('+correctOption +explanation.en +explanation.hi');
    if (!existing) return errorResponse(res, 'Question not found.', 404, 'QUESTION_NOT_FOUND');

    // Save immutable version snapshot before updating
    await QuestionVersion.create({
      questionId,
      versionNumber: existing.versionNumber || 1,
      snapshot: existing.toObject(),
      changeReason: req.body?.changeReason || 'Admin edit',
      changedBy: req.user._id,
    });

    const allowed = ['question', 'options', 'correctOption', 'explanation', 'subject', 'topic', 'subtopic', 'difficulty', 'examTags'];
    for (const key of allowed) {
      if (req.body[key] !== undefined) existing[key] = req.body[key];
    }
    if (Array.isArray(existing.options)) {
      existing.optionCount = existing.options.length;
      existing.fourOptionEligible = existing.options.length === 4;
    }
    existing.versionNumber = (existing.versionNumber || 1) + 1;
    await existing.save();

    await writeAudit(req, 'QB_UPDATE_QUESTION', questionId, { versionNumber: existing.versionNumber });
    return successResponse(res, existing, 'Question updated');
  } catch (err) {
    next(err);
  }
};

export const transitionQuestionLifecycle = async (req, res, next) => {
  try {
    const { questionId } = req.params;
    const { action, reason = '', notes = '' } = req.body || {};
    const targetStatus = ACTION_TO_STATUS[String(action || '').toUpperCase()];
    if (!targetStatus) {
      return errorResponse(res, `Invalid action. Allowed: ${Object.keys(ACTION_TO_STATUS).join(', ')}`, 400, 'INVALID_ACTION');
    }

    const q = await Question.findOne({ questionId }).select('+correctOption +explanation.en +explanation.hi');
    if (!q) return errorResponse(res, 'Question not found.', 404, 'QUESTION_NOT_FOUND');

    const prevStatus = q.lifecycleStatus;
    if (!canTransitionLifecycle(prevStatus, targetStatus)) {
      return errorResponse(res, `Cannot transition from ${prevStatus} to ${targetStatus}.`, 400, 'INVALID_TRANSITION');
    }

    if (targetStatus === 'PUBLISHED') {
      const check = canPublishQuestion(q);
      if (!check.ok) {
        return errorResponse(res, check.reason, 400, 'PUBLISH_BLOCKED');
      }
    }

    q.lifecycleStatus = targetStatus;
    q.status = targetStatus;
    if (action === 'APPROVE') {
      q.verification.reviewStatus = 'APPROVED';
      if (q.verification.answerStatus !== 'VERIFIED') {
        q.verification.answerStatus = 'HUMAN_APPROVED';
        q.verification.independentlyVerified = true;
      }
    } else if (action === 'QUARANTINE') {
      q.verification.reviewStatus = 'QUARANTINED';
    }
    await q.save();

    await QuestionReview.create({
      questionId,
      reviewerId: req.user._id,
      reviewerEmail: req.user.email,
      action: String(action).toUpperCase(),
      previousStatus: prevStatus,
      newStatus: targetStatus,
      reason,
      notes,
    });
    await writeAudit(req, `QB_${String(action).toUpperCase()}`, questionId, { from: prevStatus, to: targetStatus, reason });
    invalidateExamMetadataCache();

    return successResponse(res, { questionId, previousStatus: prevStatus, lifecycleStatus: targetStatus });
  } catch (err) {
    next(err);
  }
};

export const bulkReviewQuestions = async (req, res, next) => {
  try {
    const { questionIds = [], action, reason = '' } = req.body || {};
    const targetStatus = ACTION_TO_STATUS[String(action || '').toUpperCase()];
    if (!Array.isArray(questionIds) || questionIds.length === 0 || !targetStatus) {
      return errorResponse(res, 'questionIds array and valid action are required.', 400, 'VALIDATION_ERROR');
    }
    if (targetStatus === 'PUBLISHED') {
      return errorResponse(res, 'Bulk publishing is disabled for safety. Publish individually after verification.', 400, 'BULK_PUBLISH_DISABLED');
    }

    const resUpdate = await Question.updateMany(
      { questionId: { $in: questionIds.slice(0, 200) } },
      { $set: { lifecycleStatus: targetStatus, status: targetStatus } }
    );
    await writeAudit(req, 'QB_BULK_REVIEW', `${questionIds.length}_items`, { action, targetStatus, reason });
    return successResponse(res, { modifiedCount: resUpdate.modifiedCount, targetStatus });
  } catch (err) {
    next(err);
  }
};

export const getQuestionVersions = async (req, res, next) => {
  try {
    const versions = await QuestionVersion.find({ questionId: req.params.questionId }).sort({ versionNumber: -1 }).lean();
    return successResponse(res, versions);
  } catch (err) {
    next(err);
  }
};

export const listImportJobs = async (req, res, next) => {
  try {
    const jobs = await DatasetImportJob.find().sort({ createdAt: -1 }).limit(30).lean();
    return successResponse(res, jobs);
  } catch (err) {
    next(err);
  }
};

export const listQuestionReports = async (req, res, next) => {
  try {
    const status = req.query.status || undefined;
    const filter = status ? { status } : {};
    const reports = await QuestionReport.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    return successResponse(res, reports);
  } catch (err) {
    next(err);
  }
};

export const resolveQuestionReport = async (req, res, next) => {
  try {
    const { status = 'RESOLVED', resolutionNote = '' } = req.body || {};
    const report = await QuestionReport.findByIdAndUpdate(
      req.params.reportId,
      { $set: { status, resolutionNote, resolvedBy: req.user._id } },
      { new: true }
    );
    if (!report) return errorResponse(res, 'Report not found.', 404, 'REPORT_NOT_FOUND');
    await writeAudit(req, 'QB_RESOLVE_REPORT', report.questionId, { status, resolutionNote });
    return successResponse(res, report);
  } catch (err) {
    next(err);
  }
};

export const getAdminAnalytics = async (req, res, next) => {
  try {
    const tenantId = resolveTenantId(req.user);
    const [byLifecycle, byLicense, bySubject, openReports, attemptsCount] = await Promise.all([
      Question.aggregate([{ $group: { _id: '$lifecycleStatus', count: { $sum: 1 } } }]),
      Question.aggregate([{ $group: { _id: '$source.license', count: { $sum: 1 } } }]),
      Question.aggregate([{ $group: { _id: '$subject', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 15 }]),
      QuestionReport.countDocuments({ status: 'OPEN' }),
      ExamAttempt.countDocuments({ tenantId }),
    ]);

    return successResponse(res, {
      byLifecycle: Object.fromEntries(byLifecycle.map((x) => [x._id || 'UNKNOWN', x.count])),
      byLicense: Object.fromEntries(byLicense.map((x) => [x._id || 'UNKNOWN', x.count])),
      topSubjects: bySubject.map((x) => ({ subject: x._id || 'Unknown', count: x.count })),
      openReports,
      tenantAttemptsCount: attemptsCount,
    });
  } catch (err) {
    next(err);
  }
};

export const listAdminExams = async (req, res, next) => {
  try {
    const exams = await Exam.find().sort({ category: 1, name: 1 }).lean();
    return successResponse(res, exams);
  } catch (err) {
    next(err);
  }
};

export const createAdminExam = async (req, res, next) => {
  try {
    const exam = await Exam.create(req.body);
    await writeAudit(req, 'QB_CREATE_EXAM', exam.code);
    return successResponse(res, exam, 'Exam created', 201);
  } catch (err) {
    next(err);
  }
};

export const listAdminMockTests = async (req, res, next) => {
  try {
    const tenantId = resolveTenantId(req.user);
    const tests = await MockTest.find({ tenantId }).sort({ createdAt: -1 }).lean();
    return successResponse(res, tests);
  } catch (err) {
    next(err);
  }
};

export const createAdminMockTest = async (req, res, next) => {
  try {
    const tenantId = resolveTenantId(req.user);
    const test = await MockTest.create({ ...req.body, tenantId, createdBy: req.user._id });
    await writeAudit(req, 'QB_CREATE_MOCK_TEST', test._id);
    return successResponse(res, test, 'Mock test created', 201);
  } catch (err) {
    next(err);
  }
};

/**
 * Super Admin explicit authorization for proprietary internal commercial use
 * of original template-generated questions (never auto-releases as CC0).
 */
export const authorizeOriginalTemplateLicensing = async (req, res, next) => {
  try {
    const { confirmed = false, policyName = 'PROPRIETARY_INTERNAL_COMMERCIAL', note = '' } = req.body || {};
    if (confirmed !== true) {
      return errorResponse(
        res,
        'Explicit owner confirmation (confirmed: true) is required to authorize internal commercial licensing.',
        400,
        'CONFIRMATION_REQUIRED'
      );
    }

    const authorizedAt = new Date();
    const resUpdate = await Question.updateMany(
      {
        'source.sourceType': 'ORIGINAL_TEMPLATE_GENERATED',
        'verification.licenseStatus': 'PENDING_OWNER_DECISION',
      },
      {
        $set: {
          'source.license': policyName,
          'source.licensePartition': 'PERMISSIVE_COMMERCIAL',
          'verification.licenseStatus': 'APPROVED',
          'verification.licenseAuthorizedBy': req.user.email,
          'verification.licenseAuthorizedAt': authorizedAt,
        },
      }
    );

    await writeAudit(req, 'QB_OWNER_LICENSE_AUTHORIZE', 'ORIGINAL_TEMPLATE_GENERATED', {
      policyName,
      modifiedCount: resUpdate.modifiedCount,
      authorizedAt: authorizedAt.toISOString(),
      note,
    });

    return successResponse(res, {
      policyName,
      modifiedCount: resUpdate.modifiedCount,
      authorizedBy: req.user.email,
      authorizedAt,
    }, 'Owner licensing authorization recorded');
  } catch (err) {
    next(err);
  }
};

/**
 * Super Admin batch review specifically scoped to independently verified
 * original template-generated questions with explicit confirmation & audit log.
 */
export const batchReviewVerifiedTemplates = async (req, res, next) => {
  try {
    const { confirmed = false, targetStatus = 'APPROVED', reason = 'Verified original template batch review' } = req.body || {};
    if (confirmed !== true) {
      return errorResponse(res, 'Explicit confirmation (confirmed: true) is required.', 400, 'CONFIRMATION_REQUIRED');
    }
    if (!['UNDER_REVIEW', 'APPROVED'].includes(targetStatus)) {
      return errorResponse(res, 'targetStatus must be UNDER_REVIEW or APPROVED. Publish requires explicit verification gate.', 400, 'INVALID_STATUS');
    }

    const filter = {
      'source.sourceType': 'ORIGINAL_TEMPLATE_GENERATED',
      'verification.answerStatus': 'VERIFIED',
      'verification.independentlyVerified': true,
      ...(targetStatus === 'APPROVED' ? { 'verification.licenseStatus': 'APPROVED' } : {}),
      lifecycleStatus: { $in: ['VALIDATED', 'UNDER_REVIEW'] },
    };

    const candidates = await Question.find(filter).select('questionId lifecycleStatus').lean();
    if (candidates.length === 0) {
      return successResponse(res, { modifiedCount: 0, targetStatus }, 'No eligible template questions matched.');
    }

    const ids = candidates.map((c) => c.questionId);
    const updateRes = await Question.updateMany(
      { questionId: { $in: ids } },
      {
        $set: {
          lifecycleStatus: targetStatus,
          status: targetStatus,
          ...(targetStatus === 'APPROVED' ? { 'verification.reviewStatus': 'APPROVED' } : { 'verification.reviewStatus': 'UNDER_REVIEW' }),
        },
      }
    );

    await writeAudit(req, 'QB_BATCH_REVIEW_TEMPLATES', `${ids.length}_templates`, { targetStatus, reason });
    return successResponse(res, { modifiedCount: updateRes.modifiedCount, targetStatus });
  } catch (err) {
    next(err);
  }
};

export const getExamPrepSettings = async (req, res, next) => {
  try {
    const setting = await SiteSetting.findOne({ key: 'exam_prep_enabled' }).lean();
    return successResponse(res, {
      examPrepEnabled: setting?.value === true,
      updatedAt: setting?.updatedAt || null,
    });
  } catch (err) {
    next(err);
  }
};

export const updateExamPrepSettings = async (req, res, next) => {
  try {
    const { examPrepEnabled } = req.body || {};
    if (typeof examPrepEnabled !== 'boolean') {
      return errorResponse(res, 'examPrepEnabled must be a boolean.', 400, 'VALIDATION_ERROR');
    }

    const doc = await SiteSetting.findOneAndUpdate(
      { key: 'exam_prep_enabled' },
      {
        $set: {
          value: examPrepEnabled,
          description: 'Controls visibility and student access for the Exam Preparation / Quiz module (default: hidden).',
          updatedByAdminId: req.user._id,
        },
      },
      { upsert: true, new: true }
    );

    await writeAudit(req, 'QB_TOGGLE_STUDENT_VISIBILITY', 'exam_prep_enabled', { examPrepEnabled });
    return successResponse(res, {
      examPrepEnabled: doc.value === true,
      updatedAt: doc.updatedAt,
    }, examPrepEnabled ? 'Exam Preparation is now visible to students' : 'Exam Preparation is now hidden from students');
  } catch (err) {
    next(err);
  }
};

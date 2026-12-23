import { Router } from 'express';
import { authenticateToken, requireRole } from '../middlewares/auth.js';
import * as studentCtrl from '../controllers/examPrep/studentExamController.js';
import * as adminCtrl from '../controllers/examPrep/adminExamController.js';

const router = Router();

// All exam-prep endpoints require authentication
router.use(authenticateToken);

// Student visibility check (always accessible to authenticated users)
router.get('/visibility', studentCtrl.getVisibility);

// Student Exam Preparation APIs (gated by Admin visibility toggle; default OFF)
const requireEnabled = studentCtrl.requireExamPrepEnabled;
router.get('/overview', requireEnabled, studentCtrl.getOverview);
router.get('/exams', requireEnabled, studentCtrl.listExams);
router.get('/subjects', requireEnabled, studentCtrl.listSubjectsAndTopics);
router.get('/mock-tests', requireEnabled, studentCtrl.listMockTests);
router.post('/sessions', requireEnabled, studentCtrl.startSession);
router.get('/sessions/:sessionId', requireEnabled, studentCtrl.getSession);
router.post('/sessions/:sessionId/answer', requireEnabled, studentCtrl.submitAnswer);
router.post('/sessions/:sessionId/skip', requireEnabled, studentCtrl.skipQuestion);
router.post('/sessions/:sessionId/finish', requireEnabled, studentCtrl.finishSession);
router.get('/results/:attemptId', requireEnabled, studentCtrl.getAttemptResult);
router.get('/bookmarks', requireEnabled, studentCtrl.listBookmarks);
router.post('/bookmarks', requireEnabled, studentCtrl.addBookmark);
router.delete('/bookmarks/:questionId', requireEnabled, studentCtrl.removeBookmark);
router.get('/incorrect-questions', requireEnabled, studentCtrl.listIncorrectQuestions);
router.get('/history', requireEnabled, studentCtrl.listHistory);
router.get('/daily-quiz', requireEnabled, studentCtrl.getDailyQuizStatus);
router.get('/recommendations', requireEnabled, studentCtrl.getRecommendations);
router.post('/reports', requireEnabled, studentCtrl.reportQuestion);

// Admin Question Bank Management APIs (RBAC protected)
const adminOnly = requireRole('admin', 'super_admin');
router.get('/admin/settings', adminOnly, adminCtrl.getExamPrepSettings);
router.patch('/admin/settings', adminOnly, adminCtrl.updateExamPrepSettings);
router.get('/admin/questions', adminOnly, adminCtrl.listAdminQuestions);
router.post('/admin/questions', adminOnly, adminCtrl.createAdminQuestion);
router.patch('/admin/questions/:questionId', adminOnly, adminCtrl.updateAdminQuestion);
router.post('/admin/questions/:questionId/lifecycle', adminOnly, adminCtrl.transitionQuestionLifecycle);
router.post('/admin/questions/bulk-review', adminOnly, adminCtrl.bulkReviewQuestions);
router.get('/admin/questions/:questionId/versions', adminOnly, adminCtrl.getQuestionVersions);
router.get('/admin/imports', adminOnly, adminCtrl.listImportJobs);
router.get('/admin/reports', adminOnly, adminCtrl.listQuestionReports);
router.patch('/admin/reports/:reportId', adminOnly, adminCtrl.resolveQuestionReport);
router.get('/admin/analytics', adminOnly, adminCtrl.getAdminAnalytics);
router.get('/admin/exams', adminOnly, adminCtrl.listAdminExams);
router.post('/admin/exams', adminOnly, adminCtrl.createAdminExam);
router.get('/admin/mock-tests', adminOnly, adminCtrl.listAdminMockTests);
router.post('/admin/mock-tests', adminOnly, adminCtrl.createAdminMockTest);

// Super Admin Owner Licensing & Verified Template Batch Review
const superAdminOnly = requireRole('super_admin');
router.post('/admin/licensing/authorize-templates', superAdminOnly, adminCtrl.authorizeOriginalTemplateLicensing);
router.post('/admin/questions/batch-template-review', superAdminOnly, adminCtrl.batchReviewVerifiedTemplates);

export default router;

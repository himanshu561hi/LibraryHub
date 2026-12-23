import mongoose from 'mongoose';

const examAttemptSchema = new mongoose.Schema(
  {
    attemptId: { type: String, required: true, unique: true, index: true },
    tenantId: { type: String, default: 'library_hub_nawalpur', index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sessionId: { type: String, required: true, index: true },
    mockTestId: { type: mongoose.Schema.Types.ObjectId, ref: 'MockTest', default: null },
    examCode: { type: String, default: null, index: true },
    attemptType: { type: String, enum: ['PRACTICE', 'MOCK_TEST', 'DAILY_QUIZ', 'RETRY_INCORRECT', 'BOOKMARKED'], default: 'PRACTICE' },
    totalQuestions: { type: Number, required: true },
    attempted: { type: Number, default: 0 },
    correct: { type: Number, default: 0 },
    incorrect: { type: Number, default: 0 },
    unattempted: { type: Number, default: 0 },
    positiveScore: { type: Number, default: 0 },
    negativeScore: { type: Number, default: 0 },
    finalScore: { type: Number, default: 0 },
    maxScore: { type: Number, default: 0 },
    accuracy: { type: Number, default: 0 },
    totalTimeSeconds: { type: Number, default: 0 },
    subjectBreakdown: { type: mongoose.Schema.Types.Mixed, default: {} },
    difficultyBreakdown: { type: mongoose.Schema.Types.Mixed, default: {} },
    submittedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

examAttemptSchema.index({ tenantId: 1, userId: 1, submittedAt: -1 });

export const ExamAttempt = mongoose.model('ExamAttempt', examAttemptSchema);
export default ExamAttempt;

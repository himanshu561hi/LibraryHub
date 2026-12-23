import mongoose from 'mongoose';

const sessionItemSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true },
    questionVersion: { type: Number, default: 1 },
    // Maps displayed option label ('A'..) -> original option ID ('C'..)
    optionOrderMap: { type: mongoose.Schema.Types.Mixed, required: true },
    displayedOptions: { type: [mongoose.Schema.Types.Mixed], default: [] },
    selectedDisplayOption: { type: String, default: null },
    selectedOriginalOption: { type: String, default: null },
    state: {
      type: String,
      enum: ['NOT_VISITED', 'UNANSWERED', 'ANSWERED', 'MARKED_FOR_REVIEW', 'ANSWERED_AND_MARKED', 'SKIPPED'],
      default: 'NOT_VISITED',
    },
    isCorrect: { type: Boolean, default: null },
    timeSpentSeconds: { type: Number, default: 0 },
    answeredAt: { type: Date, default: null },
  },
  { _id: false }
);

const practiceSessionSchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true, unique: true, index: true },
    tenantId: { type: String, default: 'library_hub_nawalpur', index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    examCode: { type: String, default: null, index: true },
    subject: { type: String, default: null },
    topic: { type: String, default: null },
    difficulty: { type: String, default: 'mixed' },
    language: { type: String, enum: ['en', 'hi'], default: 'en' },
    mode: { type: String, enum: ['LEARNING', 'EXAM'], default: 'LEARNING' },
    sessionType: { type: String, enum: ['PRACTICE', 'MOCK_TEST', 'DAILY_QUIZ', 'RETRY_INCORRECT', 'BOOKMARKED'], default: 'PRACTICE' },
    mockTestId: { type: mongoose.Schema.Types.ObjectId, ref: 'MockTest', default: null },
    totalQuestions: { type: Number, required: true },
    durationSeconds: { type: Number, default: null },
    positiveMarks: { type: Number, default: 1 },
    negativeMarks: { type: Number, default: 0 },
    currentQuestionIndex: { type: Number, default: 0 },
    items: { type: [sessionItemSchema], default: [] },
    status: { type: String, enum: ['IN_PROGRESS', 'COMPLETED', 'EXPIRED', 'ABANDONED'], default: 'IN_PROGRESS', index: true },
    startedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: null },
    submittedAt: { type: Date, default: null },
    summary: {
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
    },
  },
  { timestamps: true }
);

practiceSessionSchema.index({ tenantId: 1, userId: 1, status: 1, createdAt: -1 });

export const PracticeSession = mongoose.model('PracticeSession', practiceSessionSchema);
export default PracticeSession;

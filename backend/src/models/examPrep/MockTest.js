import mongoose from 'mongoose';

const mockTestSchema = new mongoose.Schema(
  {
    tenantId: { type: String, default: 'library_hub_nawalpur', index: true },
    title: { type: String, required: true, trim: true },
    examCode: { type: String, required: true, uppercase: true, index: true },
    testType: {
      type: String,
      enum: ['FULL_LENGTH', 'SUBJECT_WISE', 'SECTIONAL', 'MINI_MOCK'],
      default: 'MINI_MOCK',
    },
    questionCount: { type: Number, required: true, min: 5, max: 200 },
    durationMinutes: { type: Number, required: true, min: 5, max: 240 },
    positiveMarks: { type: Number, default: 2 },
    negativeMarks: { type: Number, default: 0.5 },
    attemptLimit: { type: Number, default: 3 },
    sections: { type: [mongoose.Schema.Types.Mixed], default: [] },
    questionIds: { type: [String], default: [] },
    difficultyDistribution: { type: mongoose.Schema.Types.Mixed, default: {} },
    availableFrom: { type: Date, default: null },
    availableUntil: { type: Date, default: null },
    isPublished: { type: Boolean, default: false, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
  },
  { timestamps: true }
);

export const MockTest = mongoose.model('MockTest', mockTestSchema);
export default MockTest;

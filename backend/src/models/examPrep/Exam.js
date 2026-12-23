import mongoose from 'mongoose';

const examSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    category: {
      type: String,
      required: true,
      enum: ['SSC', 'Railways', 'Banking', 'Police', 'Defence', 'UPSC', 'State PSC', 'Teaching', 'Other'],
      index: true,
    },
    authority: { type: String, default: '' },
    officialUrl: { type: String, default: '' },
    applicableCycle: { type: String, default: '2025-2026' },
    preferredOptionCount: { type: [Number], default: [4] },
    defaultDurationMinutes: { type: Number, default: 60 },
    defaultPositiveMarks: { type: Number, default: 1 },
    defaultNegativeMarks: { type: Number, default: 0.25 },
    languages: { type: [String], default: ['en', 'hi'] },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const Exam = mongoose.model('Exam', examSchema);
export default Exam;

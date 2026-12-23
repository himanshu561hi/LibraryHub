import mongoose from 'mongoose';

const examSyllabusSchema = new mongoose.Schema(
  {
    examCode: { type: String, required: true, uppercase: true, index: true },
    version: { type: String, required: true, default: '2.0.0' },
    applicableCycle: { type: String, default: '2025-2026' },
    officialUrl: { type: String, default: '' },
    difficultyRange: { type: [String], default: ['easy', 'medium', 'hard'] },
    coreSubjects: { type: mongoose.Schema.Types.Mixed, default: {} },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

examSyllabusSchema.index({ examCode: 1, version: 1 }, { unique: true });

export const ExamSyllabus = mongoose.model('ExamSyllabus', examSyllabusSchema);
export default ExamSyllabus;

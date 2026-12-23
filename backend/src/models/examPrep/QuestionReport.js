import mongoose from 'mongoose';

const questionReportSchema = new mongoose.Schema(
  {
    tenantId: { type: String, default: 'library_hub_nawalpur', index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    questionId: { type: String, required: true, index: true },
    reason: {
      type: String,
      enum: ['WRONG_ANSWER', 'AMBIGUOUS_QUESTION', 'WRONG_EXPLANATION', 'TRANSLATION_ERROR', 'TYPO_OR_FORMATTING', 'OUTDATED_CONTENT', 'OTHER'],
      required: true,
    },
    details: { type: String, default: '', maxlength: 1000 },
    status: { type: String, enum: ['OPEN', 'REVIEWED', 'RESOLVED', 'DISMISSED'], default: 'OPEN', index: true },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
    resolutionNote: { type: String, default: '' },
  },
  { timestamps: true }
);

export const QuestionReport = mongoose.model('QuestionReport', questionReportSchema);
export default QuestionReport;

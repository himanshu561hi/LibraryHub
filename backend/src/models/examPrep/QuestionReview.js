import mongoose from 'mongoose';

const questionReviewSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true, index: true },
    reviewerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
    reviewerEmail: { type: String, default: '' },
    action: {
      type: String,
      enum: ['APPROVE', 'REJECT', 'REQUEST_CORRECTION', 'QUARANTINE', 'PUBLISH', 'ARCHIVE', 'VALIDATE'],
      required: true,
    },
    previousStatus: { type: String, default: '' },
    newStatus: { type: String, required: true },
    reason: { type: String, default: '' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

export const QuestionReview = mongoose.model('QuestionReview', questionReviewSchema);
export default QuestionReview;

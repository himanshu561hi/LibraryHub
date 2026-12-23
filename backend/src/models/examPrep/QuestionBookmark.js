import mongoose from 'mongoose';

const questionBookmarkSchema = new mongoose.Schema(
  {
    tenantId: { type: String, default: 'library_hub_nawalpur', index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    questionId: { type: String, required: true, index: true },
    examCode: { type: String, default: null },
    subject: { type: String, default: null },
    topic: { type: String, default: null },
    note: { type: String, default: '' },
  },
  { timestamps: true }
);

questionBookmarkSchema.index({ tenantId: 1, userId: 1, questionId: 1 }, { unique: true });

export const QuestionBookmark = mongoose.model('QuestionBookmark', questionBookmarkSchema);
export default QuestionBookmark;

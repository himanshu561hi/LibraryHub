import mongoose from 'mongoose';

const questionVersionSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true, index: true },
    versionNumber: { type: Number, required: true },
    snapshot: { type: mongoose.Schema.Types.Mixed, required: true },
    changeReason: { type: String, default: '' },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
  },
  { timestamps: true }
);

questionVersionSchema.index({ questionId: 1, versionNumber: 1 }, { unique: true });

export const QuestionVersion = mongoose.model('QuestionVersion', questionVersionSchema);
export default QuestionVersion;

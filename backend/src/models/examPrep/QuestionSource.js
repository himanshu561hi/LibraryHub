import mongoose from 'mongoose';

const questionSourceSchema = new mongoose.Schema(
  {
    datasetName: { type: String, required: true, unique: true },
    repoId: { type: String, default: '' },
    sourceUrl: { type: String, required: true },
    license: { type: String, required: true },
    licensePartition: {
      type: String,
      enum: ['PERMISSIVE_COMMERCIAL', 'SHARE_ALIKE_CC_BY_SA', 'LEGAL_QUARANTINE'],
      default: 'PERMISSIVE_COMMERCIAL',
    },
    commercialUseAllowed: { type: Boolean, default: false },
    shareAlikeRequired: { type: Boolean, default: false },
    attributionText: { type: String, default: '' },
    version: { type: String, default: '2.1.0' },
  },
  { timestamps: true }
);

export const QuestionSource = mongoose.model('QuestionSource', questionSourceSchema);
export default QuestionSource;

import mongoose from 'mongoose';

const datasetImportJobSchema = new mongoose.Schema(
  {
    jobId: { type: String, required: true, unique: true, index: true },
    datasetName: { type: String, required: true },
    datasetVersion: { type: String, default: '2.1.0' },
    sourceFile: { type: String, required: true },
    mode: { type: String, enum: ['DRY_RUN', 'EXECUTE'], default: 'DRY_RUN' },
    status: {
      type: String,
      enum: ['PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'PARTIAL'],
      default: 'PENDING',
      index: true,
    },
    totalLines: { type: Number, default: 0 },
    processedCount: { type: Number, default: 0 },
    insertedCount: { type: Number, default: 0 },
    updatedCount: { type: Number, default: 0 },
    skippedCount: { type: Number, default: 0 },
    failedCount: { type: Number, default: 0 },
    lastProcessedLine: { type: Number, default: 0 },
    importErrors: { type: [mongoose.Schema.Types.Mixed], default: [] },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    initiatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
  },
  { timestamps: true }
);

export const DatasetImportJob = mongoose.model('DatasetImportJob', datasetImportJobSchema);
export default DatasetImportJob;

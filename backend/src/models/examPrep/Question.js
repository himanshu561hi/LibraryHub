import mongoose from 'mongoose';

const optionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true, uppercase: true },
    en: { type: String, default: null },
    hi: { type: String, default: null },
  },
  { _id: false }
);

const questionSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true, unique: true, index: true },
    questionType: { type: String, enum: ['MCQ', 'MULTI_SELECT'], default: 'MCQ' },
    examTags: { type: [String], default: [], index: true },
    subject: { type: String, required: true, index: true },
    topic: { type: String, required: true, index: true },
    subtopic: { type: String, default: null },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard', null], default: null, index: true },
    difficultyConfidence: { type: Number, default: 0 },
    availableLanguages: { type: [String], default: [], index: true },
    question: {
      en: { type: String, default: null },
      hi: { type: String, default: null },
    },
    options: { type: [optionSchema], required: true },
    optionCount: { type: Number, required: true, min: 2, max: 10 },
    fourOptionEligible: { type: Boolean, default: false, index: true },
    correctOption: { type: String, required: true, select: false },
    explanation: {
      en: { type: String, default: null, select: false },
      hi: { type: String, default: null, select: false },
    },
    marks: { type: Number, default: 1 },
    negativeMarks: { type: Number, default: 0 },
    source: {
      datasetName: { type: String, required: true, index: true },
      sourceUrl: { type: String, required: true },
      originalQuestionId: { type: String, default: null },
      license: { type: String, required: true, index: true },
      licensePartition: {
        type: String,
        enum: ['PERMISSIVE_COMMERCIAL', 'SHARE_ALIKE_CC_BY_SA', 'LEGAL_QUARANTINE'],
        default: 'PERMISSIVE_COMMERCIAL',
        index: true,
      },
      attribution: { type: String, default: '' },
      sourceType: {
        type: String,
        enum: ['OPEN_DATASET', 'OPEN_API', 'ORIGINAL_TEMPLATE_GENERATED', 'ADMIN_AUTHORED'],
        default: 'OPEN_DATASET',
      },
      examName: { type: String, default: null },
      examYear: { type: Number, default: null },
      isPreviousYearQuestion: { type: Boolean, default: false },
    },
    verification: {
      answerStatus: {
        type: String,
        enum: ['SOURCE_PROVIDED', 'SOURCE_WITH_CONSISTENT_RATIONALE', 'VERIFIED', 'REJECTED'],
        default: 'SOURCE_PROVIDED',
        index: true,
      },
      answerVerificationMethod: { type: String, default: 'STRUCTURAL_VALIDATION_ONLY' },
      independentlyVerified: { type: Boolean, default: false },
      translationStatus: { type: String, default: 'NOT_VERIFIED' },
      translationVersion: { type: String, default: null },
      licenseStatus: {
        type: String,
        enum: ['APPROVED', 'PENDING_OWNER_DECISION', 'QUARANTINED'],
        default: 'APPROVED',
        index: true,
      },
      classificationStatus: { type: String, default: 'NEEDS_REVIEW' },
      reviewStatus: { type: String, default: 'PENDING', index: true },
    },
    lifecycleStatus: {
      type: String,
      enum: ['DRAFT', 'VALIDATED', 'UNDER_REVIEW', 'APPROVED', 'PUBLISHED', 'ARCHIVED', 'QUARANTINED'],
      default: 'DRAFT',
      index: true,
    },
    status: { type: String, default: 'DRAFT', index: true },
    normalizedHash: { type: String, required: true, index: true },
    questionContentHash: { type: String, required: true, index: true },
    optionSetHash: { type: String, required: true },
    semanticDuplicateGroupId: { type: String, default: null, index: true },
    templateFamilyId: { type: String, default: null, index: true },
    templateParameterSignature: { type: String, default: null },
    versionNumber: { type: Number, default: 1 },
    schemaVersion: { type: Number, default: 2.1 },
    datasetVersion: { type: String, default: '2.1.0' },
  },
  { timestamps: true }
);

questionSchema.index({ lifecycleStatus: 1, subject: 1, topic: 1, difficulty: 1 });
questionSchema.index({ lifecycleStatus: 1, examTags: 1, fourOptionEligible: 1 });
questionSchema.index({ questionContentHash: 1, optionSetHash: 1 });

export const Question = mongoose.model('Question', questionSchema);
export default Question;

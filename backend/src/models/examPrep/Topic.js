import mongoose from 'mongoose';

const topicSchema = new mongoose.Schema(
  {
    subjectCode: { type: String, required: true, uppercase: true, index: true },
    subjectName: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    subtopics: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

topicSchema.index({ subjectCode: 1, name: 1 }, { unique: true });

export const Topic = mongoose.model('Topic', topicSchema);
export default Topic;

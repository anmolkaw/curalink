import { model, Schema, type InferSchemaType } from 'mongoose';

const chatSessionSchema = new Schema(
  {
    sessionId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    patientName: {
      type: String,
      trim: true,
    },
    diseaseContext: {
      type: String,
      trim: true,
    },
    location: {
      type: String,
      trim: true,
    },
    activeTopics: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export type ChatSession = InferSchemaType<typeof chatSessionSchema>;

export const ChatSessionModel = model('ChatSession', chatSessionSchema);

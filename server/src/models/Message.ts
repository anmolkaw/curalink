import { model, Schema, type InferSchemaType } from 'mongoose';

const structuredInputSchema = new Schema(
  {
    disease: { type: String, trim: true },
    additionalQuery: { type: String, trim: true },
    location: { type: String, trim: true },
  },
  { _id: false },
);

const retrievalSummarySchema = new Schema(
  {
    expandedQueries: { type: [String], default: [] },
    publicationCount: { type: Number, default: 0 },
    trialCount: { type: Number, default: 0 },
    selectedPublicationIds: { type: [String], default: [] },
    selectedTrialIds: { type: [String], default: [] },
  },
  { _id: false },
);

const messageSchema = new Schema(
  {
    sessionId: {
      type: String,
      required: true,
      index: true,
      trim: true,
    },
    role: {
      type: String,
      required: true,
      enum: ['user', 'assistant', 'system'],
    },
    content: {
      type: String,
      required: true,
      trim: true,
    },
    structuredInput: {
      type: structuredInputSchema,
      required: false,
    },
    retrievalSummary: {
      type: retrievalSummarySchema,
      required: false,
    },
    answerPayload: {
      type: Schema.Types.Mixed,
      required: false,
    },
  },
  {
    timestamps: {
      createdAt: true,
      updatedAt: false,
    },
    versionKey: false,
  },
);

messageSchema.index({ sessionId: 1, createdAt: 1 });

export type Message = InferSchemaType<typeof messageSchema>;

export const MessageModel = model('Message', messageSchema);

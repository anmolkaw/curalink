import { model, Schema, type InferSchemaType } from 'mongoose';

const sourceBreakdownSchema = new Schema(
  {
    pubmed: { type: Number, required: true, default: 0 },
    openalex: { type: Number, required: true, default: 0 },
    clinicalTrials: { type: Number, required: true, default: 0 },
  },
  { _id: false },
);

const retrievalCacheSchema = new Schema(
  {
    queryHash: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    rawQuery: {
      type: String,
      required: true,
      trim: true,
    },
    expandedQueries: {
      type: [String],
      required: true,
      default: [],
    },
    diseaseContext: {
      type: String,
      trim: true,
    },
    normalizedResults: {
      type: Schema.Types.Mixed,
      required: true,
      default: {},
    },
    sourceBreakdown: {
      type: sourceBreakdownSchema,
      required: true,
      default: {
        pubmed: 0,
        openalex: 0,
        clinicalTrials: 0,
      },
    },
    expiresAt: {
      type: Date,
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

export type RetrievalCache = InferSchemaType<typeof retrievalCacheSchema>;

export const RetrievalCacheModel = model('RetrievalCache', retrievalCacheSchema);

import mongoose, { Document, Schema } from 'mongoose';

export type AIFeatureType =
  | 'email'
  | 'summary'
  | 'proposal'
  | 'insights'
  | 'lead_score'
  | 'followup'
  | 'chat'
  | 'workflow';

export interface IAIInsight extends Document {
  _id: mongoose.Types.ObjectId;
  tenantId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  feature: AIFeatureType;
  promptVersion: string;
  aiModel: string;
  entityType?: 'Lead' | 'Workspace';
  entityId?: mongoose.Types.ObjectId;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  output: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const aiInsightSchema = new Schema<IAIInsight>(
  {
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    feature: {
      type: String,
      enum: [
        'email',
        'summary',
        'proposal',
        'insights',
        'lead_score',
        'followup',
        'chat',
        'workflow',
      ],
      required: true,
    },
    promptVersion: {
      type: String,
      required: true,
    },
    aiModel: {
      type: String,
      required: true,
      default: 'gemini-2.5-flash',
    },
    entityType: {
      type: String,
      enum: ['Lead', 'Workspace'],
    },
    entityId: {
      type: Schema.Types.ObjectId,
    },
    inputTokens: {
      type: Number,
      default: 0,
    },
    outputTokens: {
      type: Number,
      default: 0,
    },
    totalTokens: {
      type: Number,
      default: 0,
    },
    output: {
      type: Schema.Types.Mixed,
      required: true,
    },
  },
  { timestamps: true }
);

aiInsightSchema.index({ tenantId: 1, feature: 1, createdAt: -1 });

export const AIInsight = mongoose.model<IAIInsight>('AIInsight', aiInsightSchema);

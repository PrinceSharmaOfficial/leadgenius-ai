import mongoose, { Document, Schema } from 'mongoose';

export interface IPipelineStage extends Document {
  _id: mongoose.Types.ObjectId;
  tenantId: mongoose.Types.ObjectId;
  pipelineId: mongoose.Types.ObjectId;
  name: string;
  order: number;
  color: string;
  createdAt: Date;
  updatedAt: Date;
}

const pipelineStageSchema = new Schema<IPipelineStage>(
  {
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    pipelineId: {
      type: Schema.Types.ObjectId,
      ref: 'Pipeline',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    order: {
      type: Number,
      required: true,
      min: 0,
    },
    color: {
      type: String,
      default: '#3b82f6',
      trim: true,
    },
  },
  { timestamps: true }
);

pipelineStageSchema.index({ tenantId: 1, pipelineId: 1, order: 1 });

export const PipelineStage = mongoose.model<IPipelineStage>(
  'PipelineStage',
  pipelineStageSchema
);

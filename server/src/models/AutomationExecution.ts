import mongoose, { Document, Schema } from 'mongoose';

export type ExecutionStatus = 'success' | 'failed' | 'skipped';

export interface IAutomationExecution extends Document {
  _id: mongoose.Types.ObjectId;
  tenantId: mongoose.Types.ObjectId;
  automationId: mongoose.Types.ObjectId;
  triggerType: string;
  entityType: 'Lead' | 'Task' | 'Workspace';
  entityId?: mongoose.Types.ObjectId | null;
  status: ExecutionStatus;
  attempts: number;
  actionsExecuted: string[];
  errorMessage?: string;
  executedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const automationExecutionSchema = new Schema<IAutomationExecution>(
  {
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    automationId: {
      type: Schema.Types.ObjectId,
      ref: 'Automation',
      required: true,
      index: true,
    },
    triggerType: {
      type: String,
      required: true,
    },
    entityType: {
      type: String,
      enum: ['Lead', 'Task', 'Workspace'],
      default: 'Lead',
    },
    entityId: {
      type: Schema.Types.ObjectId,
      default: null,
    },
    status: {
      type: String,
      enum: ['success', 'failed', 'skipped'],
      required: true,
    },
    attempts: {
      type: Number,
      default: 1,
    },
    actionsExecuted: {
      type: [String],
      default: [],
    },
    errorMessage: {
      type: String,
      maxlength: 1000,
    },
    executedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

automationExecutionSchema.index({ tenantId: 1, automationId: 1, executedAt: -1 });

export const AutomationExecution = mongoose.model<IAutomationExecution>(
  'AutomationExecution',
  automationExecutionSchema
);

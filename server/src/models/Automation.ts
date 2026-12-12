import mongoose, { Document, Schema } from 'mongoose';

export const AUTOMATION_TRIGGERS = [
  'lead.created',
  'lead.stage_changed',
  'lead.assigned',
  'task.overdue',
  'scheduled.daily',
] as const;

export const CONDITION_FIELDS = [
  'estimatedValue',
  'status',
  'source',
  'priority',
  'serviceInterest',
] as const;

export const CONDITION_OPERATORS = [
  'gt',
  'lt',
  'gte',
  'lte',
  'equals',
  'not_equals',
  'contains',
] as const;

export const ACTION_TYPES = [
  'mark_high_priority',
  'create_task',
  'notify_assignee',
  'notify_admins',
  'assign_lead',
] as const;

export type AutomationTriggerType = (typeof AUTOMATION_TRIGGERS)[number];
export type ConditionField = (typeof CONDITION_FIELDS)[number];
export type ConditionOperator = (typeof CONDITION_OPERATORS)[number];
export type AutomationActionType = (typeof ACTION_TYPES)[number];

export interface IAutomationCondition {
  field: ConditionField;
  operator: ConditionOperator;
  value: string | number;
}

export interface IAutomationAction {
  type: AutomationActionType;
  config?: {
    title?: string;
    priority?: 'Low' | 'Medium' | 'High';
    dueInDays?: number;
    message?: string;
    assigneeId?: string;
  };
}

export interface IAutomation extends Document {
  _id: mongoose.Types.ObjectId;
  tenantId: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  trigger: {
    type: AutomationTriggerType;
  };
  conditions: IAutomationCondition[];
  actions: IAutomationAction[];
  isActive: boolean;
  maxRetries: number;
  executionCount: number;
  lastExecutedAt?: Date | null;
  createdBy: mongoose.Types.ObjectId;
  approvedBy?: mongoose.Types.ObjectId | null;
  approvedAt?: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const conditionSchema = new Schema<IAutomationCondition>(
  {
    field: {
      type: String,
      enum: CONDITION_FIELDS,
      required: true,
    },
    operator: {
      type: String,
      enum: CONDITION_OPERATORS,
      required: true,
    },
    value: {
      type: Schema.Types.Mixed,
      required: true,
    },
  },
  { _id: false }
);

const actionSchema = new Schema<IAutomationAction>(
  {
    type: {
      type: String,
      enum: ACTION_TYPES,
      required: true,
    },
    config: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  { _id: false }
);

const automationSchema = new Schema<IAutomation>(
  {
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    trigger: {
      type: {
        type: String,
        enum: AUTOMATION_TRIGGERS,
        required: true,
      },
    },
    conditions: {
      type: [conditionSchema],
      default: [],
    },
    actions: {
      type: [actionSchema],
      required: true,
      validate: {
        validator: (arr: IAutomationAction[]) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one action is required',
      },
    },
    isActive: {
      type: Boolean,
      default: false,
    },
    maxRetries: {
      type: Number,
      default: 2,
      min: 0,
      max: 5,
    },
    executionCount: {
      type: Number,
      default: 0,
    },
    lastExecutedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    approvedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

automationSchema.index({ tenantId: 1, deletedAt: 1, isActive: 1, 'trigger.type': 1 });

export const Automation = mongoose.model<IAutomation>('Automation', automationSchema);

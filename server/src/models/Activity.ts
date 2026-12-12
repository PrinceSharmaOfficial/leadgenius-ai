import mongoose, { Document, Schema } from 'mongoose';

export type ActivityEntityType = 'Lead' | 'Contact' | 'Company';
export type ActivityType =
  | 'created'
  | 'updated'
  | 'status_change'
  | 'assigned'
  | 'note'
  | 'call'
  | 'email'
  | 'meeting';

export interface IActivity extends Document {
  _id: mongoose.Types.ObjectId;
  tenantId: mongoose.Types.ObjectId;
  entityType: ActivityEntityType;
  entityId: mongoose.Types.ObjectId;
  type: ActivityType;
  description: string;
  metadata?: Record<string, unknown>;
  actorId: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const activitySchema = new Schema<IActivity>(
  {
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    entityType: {
      type: String,
      enum: ['Lead', 'Contact', 'Company'],
      required: true,
    },
    entityId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    type: {
      type: String,
      enum: ['created', 'updated', 'status_change', 'assigned', 'note', 'call', 'email', 'meeting'],
      required: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    metadata: {
      type: Schema.Types.Mixed,
    },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

activitySchema.index({ tenantId: 1, entityType: 1, entityId: 1, createdAt: -1 });

export const Activity = mongoose.model<IActivity>('Activity', activitySchema);

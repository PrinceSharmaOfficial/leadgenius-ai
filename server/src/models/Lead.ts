import mongoose, { Document, Schema } from 'mongoose';

export const LEAD_STATUSES = [
  'New',
  'Contacted',
  'Qualified',
  'Proposal Sent',
  'Negotiation',
  'Converted',
  'Lost',
] as const;

export const LEAD_SOURCES = [
  'Website',
  'Referral',
  'LinkedIn',
  'Cold Outreach',
  'Paid Ads',
  'Event',
  'Other',
] as const;

export const LEAD_PRIORITIES = ['Low', 'Medium', 'High'] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];
export type LeadSource = (typeof LEAD_SOURCES)[number];
export type LeadPriority = (typeof LEAD_PRIORITIES)[number];

export interface ILead extends Document {
  _id: mongoose.Types.ObjectId;
  tenantId: mongoose.Types.ObjectId;
  name: string;
  email?: string;
  phone?: string;
  companyName?: string;
  companyId?: mongoose.Types.ObjectId | null;
  contactId?: mongoose.Types.ObjectId | null;
  source: LeadSource;
  status: LeadStatus;
  priority: LeadPriority;
  estimatedValue: number;
  assignedTo?: mongoose.Types.ObjectId | null;
  notes?: string;
  customFields: Record<string, string>;
  lastActivityAt: Date;
  createdBy: mongoose.Types.ObjectId;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const leadSchema = new Schema<ILead>(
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
      maxlength: 160,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 150,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 40,
    },
    companyName: {
      type: String,
      trim: true,
      maxlength: 150,
    },
    companyId: {
      type: Schema.Types.ObjectId,
      ref: 'Company',
      default: null,
    },
    contactId: {
      type: Schema.Types.ObjectId,
      ref: 'Contact',
      default: null,
    },
    source: {
      type: String,
      enum: LEAD_SOURCES,
      default: 'Website',
    },
    status: {
      type: String,
      enum: LEAD_STATUSES,
      default: 'New',
    },
    priority: {
      type: String,
      enum: LEAD_PRIORITIES,
      default: 'Medium',
    },
    estimatedValue: {
      type: Number,
      default: 0,
      min: 0,
    },
    assignedTo: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 3000,
    },
    customFields: {
      type: Schema.Types.Mixed,
      default: {},
    },
    lastActivityAt: {
      type: Date,
      default: Date.now,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

leadSchema.index({ tenantId: 1, deletedAt: 1, status: 1, createdAt: -1 });
leadSchema.index({ tenantId: 1, assignedTo: 1 });

export const Lead = mongoose.model<ILead>('Lead', leadSchema);

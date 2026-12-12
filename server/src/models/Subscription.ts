import mongoose, { Document, Schema } from 'mongoose';
import { WorkspacePlan } from './Workspace';

export type BillingProvider = 'razorpay' | 'stripe' | 'manual';
export type SubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'cancelled';
export type BillingCycle = 'monthly' | 'yearly';

export interface IInvoiceRecord {
  invoiceNumber: string;
  plan: WorkspacePlan;
  amount: number;
  currency: string;
  status: 'paid' | 'pending';
  provider: BillingProvider;
  paidAt: Date;
}

export interface ISubscription extends Document {
  _id: mongoose.Types.ObjectId;
  tenantId: mongoose.Types.ObjectId;
  plan: WorkspacePlan;
  provider: BillingProvider;
  status: SubscriptionStatus;
  billingCycle: BillingCycle;
  amount: number;
  currency: string;
  externalCustomerId?: string;
  externalSubscriptionId?: string;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  invoices: IInvoiceRecord[];
  createdAt: Date;
  updatedAt: Date;
}

const invoiceSchema = new Schema<IInvoiceRecord>(
  {
    invoiceNumber: { type: String, required: true },
    plan: { type: String, enum: ['free', 'pro', 'enterprise'], required: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    status: { type: String, enum: ['paid', 'pending'], default: 'paid' },
    provider: { type: String, enum: ['razorpay', 'stripe', 'manual'], default: 'razorpay' },
    paidAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const subscriptionSchema = new Schema<ISubscription>(
  {
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      unique: true,
      index: true,
    },
    plan: {
      type: String,
      enum: ['free', 'pro', 'enterprise'],
      default: 'free',
    },
    provider: {
      type: String,
      enum: ['razorpay', 'stripe', 'manual'],
      default: 'razorpay',
    },
    status: {
      type: String,
      enum: ['active', 'trialing', 'past_due', 'cancelled'],
      default: 'active',
    },
    billingCycle: {
      type: String,
      enum: ['monthly', 'yearly'],
      default: 'monthly',
    },
    amount: {
      type: Number,
      default: 0,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    externalCustomerId: {
      type: String,
    },
    externalSubscriptionId: {
      type: String,
    },
    currentPeriodStart: {
      type: Date,
      default: Date.now,
    },
    currentPeriodEnd: {
      type: Date,
      default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
    cancelAtPeriodEnd: {
      type: Boolean,
      default: false,
    },
    invoices: {
      type: [invoiceSchema],
      default: [],
    },
  },
  { timestamps: true }
);

export const Subscription = mongoose.model<ISubscription>('Subscription', subscriptionSchema);

import { apiRequest } from './api';

export type WorkspacePlan = 'free' | 'pro' | 'enterprise';
export type BillingCycle = 'monthly' | 'yearly';
export type BillingProvider = 'razorpay' | 'stripe';

export interface PlanDefinition {
  id: WorkspacePlan;
  name: string;
  tagline: string;
  monthlyPriceInr: number;
  yearlyPriceInr: number;
  limits: {
    members: number;
    leads: number;
    aiRequestsPerDay: number;
    automations: number;
  };
  features: string[];
}

export interface InvoiceRecord {
  invoiceNumber: string;
  plan: WorkspacePlan;
  amount: number;
  currency: string;
  status: 'paid' | 'pending';
  provider: string;
  paidAt: string;
}

export interface SubscriptionRecord {
  _id: string;
  plan: WorkspacePlan;
  provider: BillingProvider | 'manual';
  status: 'active' | 'trialing' | 'past_due' | 'cancelled';
  billingCycle: BillingCycle;
  amount: number;
  currency: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  invoices: InvoiceRecord[];
}

export interface WorkspaceUsage {
  members: number;
  leads: number;
  activeAutomations: number;
  aiRequestsToday: number;
}

export const billingApi = {
  getOverview: () =>
    apiRequest<{
      subscription: SubscriptionRecord;
      usage: WorkspaceUsage;
      plans: PlanDefinition[];
    }>('/settings/billing'),

  subscribe: (payload: {
    plan: WorkspacePlan;
    billingCycle: BillingCycle;
    provider: BillingProvider;
  }) =>
    apiRequest<SubscriptionRecord>('/settings/billing/subscribe', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  cancel: () =>
    apiRequest<SubscriptionRecord>('/settings/billing/cancel', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
};

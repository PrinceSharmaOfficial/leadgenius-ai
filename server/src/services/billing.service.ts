import crypto from 'crypto';
import mongoose from 'mongoose';
import { AIInsight } from '../models/AIInsight';
import { Automation } from '../models/Automation';
import { Lead } from '../models/Lead';
import { Membership } from '../models/Membership';
import {
  BillingCycle,
  BillingProvider,
  Subscription,
} from '../models/Subscription';
import { Workspace, WorkspacePlan } from '../models/Workspace';
import { recordAuditLog } from './audit.service';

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

export const PLAN_CATALOG: PlanDefinition[] = [
  {
    id: 'free',
    name: 'Starter',
    tagline: 'For solo freelancers getting organized',
    monthlyPriceInr: 0,
    yearlyPriceInr: 0,
    limits: {
      members: 3,
      leads: 250,
      aiRequestsPerDay: 50,
      automations: 3,
    },
    features: [
      'Up to 3 workspace members',
      '250 active leads & Kanban pipeline',
      '50 Gemini AI requests / day',
      '3 active workflow automations',
    ],
  },
  {
    id: 'pro',
    name: 'Growth Pro',
    tagline: 'For agencies and growing sales teams',
    monthlyPriceInr: 1499,
    yearlyPriceInr: 14990,
    limits: {
      members: 15,
      leads: 5000,
      aiRequestsPerDay: 500,
      automations: 25,
    },
    features: [
      'Up to 15 workspace members',
      '5,000 active leads & CSV exports',
      '500 Gemini AI requests / day',
      '25 active workflow automations',
      'AI Proposal & Workflow Assistants',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    tagline: 'For multi-team organizations at scale',
    monthlyPriceInr: 4999,
    yearlyPriceInr: 49990,
    limits: {
      members: 100,
      leads: 100000,
      aiRequestsPerDay: 5000,
      automations: 200,
    },
    features: [
      'Up to 100 workspace members',
      '100,000 active leads & full audit logs',
      '5,000 Gemini AI requests / day',
      '200 active workflow automations',
      'Priority support & custom billing',
    ],
  },
];

export async function getOrCreateSubscription(tenantId: mongoose.Types.ObjectId) {
  let sub = await Subscription.findOne({ tenantId });
  if (!sub) {
    const workspace = await Workspace.findById(tenantId).select('plan');
    sub = await Subscription.create({
      tenantId,
      plan: workspace?.plan ?? 'free',
      provider: 'manual',
      status: 'active',
      billingCycle: 'monthly',
      amount: 0,
      currency: 'INR',
    });
  }
  return sub;
}

export async function getWorkspaceUsage(tenantId: mongoose.Types.ObjectId) {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [membersCount, leadsCount, automationsCount, aiUsedToday] = await Promise.all([
    Membership.countDocuments({ tenantId, status: { $in: ['active', 'invited'] } }),
    Lead.countDocuments({ tenantId, deletedAt: null }),
    Automation.countDocuments({ tenantId, deletedAt: null, isActive: true }),
    AIInsight.countDocuments({ tenantId, createdAt: { $gte: startOfDay } }),
  ]);

  return {
    members: membersCount,
    leads: leadsCount,
    activeAutomations: automationsCount,
    aiRequestsToday: aiUsedToday,
  };
}

export async function changeSubscriptionPlan(params: {
  tenantId: mongoose.Types.ObjectId;
  actorId: string;
  plan: WorkspacePlan;
  billingCycle: BillingCycle;
  provider: BillingProvider;
  ipAddress?: string;
}) {
  const planDef = PLAN_CATALOG.find((p) => p.id === params.plan)!;
  const amount =
    params.billingCycle === 'yearly' ? planDef.yearlyPriceInr : planDef.monthlyPriceInr;

  const periodDays = params.billingCycle === 'yearly' ? 365 : 30;
  const now = new Date();
  const periodEnd = new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000);

  const sub = await getOrCreateSubscription(params.tenantId);
  const prevPlan = sub.plan;

  sub.plan = params.plan;
  sub.billingCycle = params.billingCycle;
  sub.provider = params.provider;
  sub.amount = amount;
  sub.status = 'active';
  sub.cancelAtPeriodEnd = false;
  sub.currentPeriodStart = now;
  sub.currentPeriodEnd = periodEnd;

  if (amount > 0) {
    sub.externalSubscriptionId = `${params.provider}_sub_${crypto.randomBytes(6).toString('hex')}`;
    sub.invoices.unshift({
      invoiceNumber: `INV-${now.getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      plan: params.plan,
      amount,
      currency: 'INR',
      status: 'paid',
      provider: params.provider,
      paidAt: now,
    });
  }

  await sub.save();
  await Workspace.findByIdAndUpdate(params.tenantId, { plan: params.plan });

  await recordAuditLog({
    tenantId: params.tenantId,
    actorId: params.actorId,
    action: 'billing.plan_change',
    resourceType: 'Subscription',
    resourceId: sub._id.toString(),
    metadata: {
      prevPlan,
      newPlan: params.plan,
      billingCycle: params.billingCycle,
      provider: params.provider,
      amount,
    },
    ipAddress: params.ipAddress,
  });

  return sub;
}

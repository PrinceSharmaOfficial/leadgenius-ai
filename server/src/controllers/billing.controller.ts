import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { recordAuditLog } from '../services/audit.service';
import {
  changeSubscriptionPlan,
  getOrCreateSubscription,
  getWorkspaceUsage,
  PLAN_CATALOG,
} from '../services/billing.service';
import { sendSuccess } from '../utils/apiResponse';

export const subscribeSchema = z.object({
  plan: z.enum(['free', 'pro', 'enterprise']),
  billingCycle: z.enum(['monthly', 'yearly']).default('monthly'),
  provider: z.enum(['razorpay', 'stripe']).default('razorpay'),
});

export async function getBillingOverview(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const [subscription, usage] = await Promise.all([
      getOrCreateSubscription(tenantId),
      getWorkspaceUsage(tenantId),
    ]);

    sendSuccess(
      res,
      {
        subscription,
        usage,
        plans: PLAN_CATALOG,
      },
      'Billing overview retrieved'
    );
  } catch (error) {
    next(error);
  }
}

export async function subscribePlan(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const actorId = req.user!.userId;
    const { plan, billingCycle, provider } = req.body as z.infer<typeof subscribeSchema>;

    const subscription = await changeSubscriptionPlan({
      tenantId,
      actorId,
      plan,
      billingCycle,
      provider,
      ipAddress: req.ip,
    });

    sendSuccess(res, subscription, `Subscribed to ${plan} plan`);
  } catch (error) {
    next(error);
  }
}

export async function cancelSubscription(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const actorId = req.user!.userId;

    const subscription = await getOrCreateSubscription(tenantId);
    subscription.cancelAtPeriodEnd = true;
    await subscription.save();

    await recordAuditLog({
      tenantId,
      actorId,
      action: 'billing.cancel_scheduled',
      resourceType: 'Subscription',
      resourceId: subscription._id.toString(),
      metadata: { plan: subscription.plan },
      ipAddress: req.ip,
    });

    sendSuccess(res, subscription, 'Subscription cancellation scheduled at period end');
  } catch (error) {
    next(error);
  }
}

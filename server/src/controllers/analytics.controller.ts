import { NextFunction, Request, Response } from 'express';
import { Activity } from '../models/Activity';
import { Lead, LEAD_STATUSES } from '../models/Lead';
import { Membership } from '../models/Membership';
import { Task } from '../models/Task';
import { sendSuccess } from '../utils/apiResponse';

export async function getAnalyticsOverview(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const now = new Date();

    const [
      leads,
      pendingTasksCount,
      overdueTasksCount,
      upcomingTasks,
      recentActivities,
    ] = await Promise.all([
      Lead.find({ tenantId, deletedAt: null }).select(
        'status source estimatedValue createdAt'
      ),
      Task.countDocuments({
        tenantId,
        deletedAt: null,
        status: { $ne: 'Completed' },
      }),
      Task.countDocuments({
        tenantId,
        deletedAt: null,
        status: { $ne: 'Completed' },
        dueDate: { $lt: now, $ne: null },
      }),
      Task.find({
        tenantId,
        deletedAt: null,
        status: { $ne: 'Completed' },
      })
        .populate('leadId', 'name')
        .sort({ dueDate: 1, createdAt: -1 })
        .limit(5),
      Activity.find({ tenantId })
        .populate('actorId', 'name email')
        .sort({ createdAt: -1 })
        .limit(8),
    ]);

    const totalLeads = leads.length;
    const newLeads = leads.filter((l) => l.status === 'New').length;
    const qualifiedLeads = leads.filter((l) =>
      ['Qualified', 'Proposal Sent', 'Negotiation'].includes(l.status)
    ).length;
    const convertedLeads = leads.filter((l) => l.status === 'Converted').length;
    const lostLeads = leads.filter((l) => l.status === 'Lost').length;

    const conversionRate =
      totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 1000) / 10 : 0;

    const estimatedPipelineValue = leads
      .filter((l) => l.status !== 'Lost')
      .reduce((sum, l) => sum + (l.estimatedValue || 0), 0);

    const convertedRevenue = leads
      .filter((l) => l.status === 'Converted')
      .reduce((sum, l) => sum + (l.estimatedValue || 0), 0);

    const sourceMap = new Map<string, { source: string; count: number; value: number }>();
    for (const lead of leads) {
      const key = lead.source || 'Other';
      const current = sourceMap.get(key) || { source: key, count: 0, value: 0 };
      current.count += 1;
      current.value += lead.estimatedValue || 0;
      sourceMap.set(key, current);
    }

    sendSuccess(
      res,
      {
        kpis: {
          totalLeads,
          newLeads,
          qualifiedLeads,
          convertedLeads,
          lostLeads,
          conversionRate,
          estimatedPipelineValue,
          convertedRevenue,
          pendingTasksCount,
          overdueTasksCount,
        },
        sourceBreakdown: Array.from(sourceMap.values()).sort((a, b) => b.count - a.count),
        upcomingTasks,
        recentActivities,
      },
      'Analytics overview retrieved'
    );
  } catch (error) {
    next(error);
  }
}

export async function getConversionAnalytics(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const leads = await Lead.find({ tenantId, deletedAt: null }).select(
      'status estimatedValue'
    );
    const total = leads.length;

    const stages = LEAD_STATUSES.map((status) => {
      const matched = leads.filter((l) => l.status === status);
      const value = matched.reduce((sum, l) => sum + (l.estimatedValue || 0), 0);
      return {
        stage: status,
        count: matched.length,
        value,
        percentage: total > 0 ? Math.round((matched.length / total) * 1000) / 10 : 0,
      };
    });

    sendSuccess(res, { total, stages }, 'Conversion analytics retrieved');
  } catch (error) {
    next(error);
  }
}

export async function getRevenueAnalytics(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const leads = await Lead.find({ tenantId, deletedAt: null }).select(
      'status estimatedValue createdAt'
    );

    const months: Array<{
      key: string;
      label: string;
      pipelineValue: number;
      convertedRevenue: number;
      leadsCount: number;
    }> = [];

    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleString('en-US', { month: 'short', year: '2-digit' });
      months.push({
        key,
        label,
        pipelineValue: 0,
        convertedRevenue: 0,
        leadsCount: 0,
      });
    }

    for (const lead of leads) {
      const d = new Date(lead.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = months.find((m) => m.key === key);
      if (bucket) {
        bucket.leadsCount += 1;
        if (lead.status !== 'Lost') {
          bucket.pipelineValue += lead.estimatedValue || 0;
        }
        if (lead.status === 'Converted') {
          bucket.convertedRevenue += lead.estimatedValue || 0;
        }
      }
    }

    sendSuccess(res, { series: months }, 'Revenue analytics retrieved');
  } catch (error) {
    next(error);
  }
}

export async function getTeamAnalytics(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;

    const [memberships, leads, tasks] = await Promise.all([
      Membership.find({ tenantId, status: 'active' }).populate<{
        userId: { _id: string; name: string; email: string };
      }>('userId', 'name email'),
      Lead.find({ tenantId, deletedAt: null }).select('assignedTo status estimatedValue'),
      Task.find({ tenantId, deletedAt: null, status: 'Completed' }).select('assignedTo createdBy'),
    ]);

    const team = memberships
      .filter((m) => m.userId)
      .map((m) => {
        const uid = m.userId._id.toString();
        const assignedLeads = leads.filter((l) => l.assignedTo?.toString() === uid);
        const convertedLeads = assignedLeads.filter((l) => l.status === 'Converted').length;
        const pipelineValue = assignedLeads
          .filter((l) => l.status !== 'Lost')
          .reduce((sum, l) => sum + (l.estimatedValue || 0), 0);
        const completedTasks = tasks.filter(
          (t) =>
            t.assignedTo?.toString() === uid ||
            (!t.assignedTo && t.createdBy?.toString() === uid)
        ).length;

        return {
          userId: uid,
          name: m.userId.name,
          email: m.userId.email,
          role: m.role,
          assignedLeads: assignedLeads.length,
          convertedLeads,
          pipelineValue,
          completedTasks,
        };
      });

    sendSuccess(res, { team }, 'Team performance analytics retrieved');
  } catch (error) {
    next(error);
  }
}

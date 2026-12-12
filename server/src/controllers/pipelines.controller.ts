import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Lead, LEAD_STATUSES } from '../models/Lead';
import { Pipeline } from '../models/Pipeline';
import { PipelineStage } from '../models/PipelineStage';
import { AppError, sendSuccess } from '../utils/apiResponse';

const DEFAULT_STAGE_COLORS: Record<string, string> = {
  New: '#64748b',
  Contacted: '#f59e0b',
  Qualified: '#3b82f6',
  'Proposal Sent': '#6366f1',
  Negotiation: '#8b5cf6',
  Converted: '#10b981',
  Lost: '#ef4444',
};

async function ensureDefaultPipeline(
  tenantId: mongoose.Types.ObjectId,
  userId: string
) {
  let pipeline = await Pipeline.findOne({ tenantId, isDefault: true });
  if (!pipeline) {
    pipeline = await Pipeline.create({
      tenantId,
      name: 'Sales Pipeline',
      isDefault: true,
      createdBy: userId,
    });

    const stageDocs = LEAD_STATUSES.map((name, idx) => ({
      tenantId,
      pipelineId: pipeline!._id,
      name,
      order: idx,
      color: DEFAULT_STAGE_COLORS[name] || '#3b82f6',
    }));

    await PipelineStage.insertMany(stageDocs);
  }

  const stages = await PipelineStage.find({
    tenantId,
    pipelineId: pipeline._id,
  }).sort({ order: 1 });

  return { pipeline, stages };
}

export async function getDefaultPipeline(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const userId = req.user!.userId;

    const { pipeline, stages } = await ensureDefaultPipeline(tenantId, userId);

    const leadFilter: Record<string, unknown> = {
      tenantId,
      deletedAt: null,
    };

    const q = String(req.query.q || '').trim();
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      leadFilter.$or = [{ name: regex }, { companyName: regex }, { email: regex }];
    }

    const priority = String(req.query.priority || '').trim();
    if (priority && priority !== 'all') {
      leadFilter.priority = priority;
    }

    const leads = await Lead.find(leadFilter)
      .populate('assignedTo', 'name email')
      .sort({ lastActivityAt: -1 });

    const totalLeads = leads.length;
    const totalPipelineValue = leads.reduce((sum, l) => sum + (l.estimatedValue || 0), 0);

    const stageAnalytics = stages.map((stage) => {
      const stageLeads = leads.filter((l) => l.status === stage.name);
      const value = stageLeads.reduce((sum, l) => sum + (l.estimatedValue || 0), 0);
      return {
        stageId: stage._id.toString(),
        name: stage.name,
        color: stage.color,
        order: stage.order,
        count: stageLeads.length,
        totalValue: value,
        percentage: totalLeads > 0 ? Math.round((stageLeads.length / totalLeads) * 100) : 0,
      };
    });

    sendSuccess(
      res,
      {
        pipeline,
        stages,
        leads,
        analytics: {
          totalLeads,
          totalPipelineValue,
          stages: stageAnalytics,
        },
      },
      'Pipeline retrieved'
    );
  } catch (error) {
    next(error);
  }
}

export async function updatePipelineStages(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid pipeline ID', 400, 'INVALID_ID'));
    }

    const pipeline = await Pipeline.findOne({ _id: id, tenantId });
    if (!pipeline) {
      return next(new AppError('Pipeline not found', 404, 'PIPELINE_NOT_FOUND'));
    }

    const { stages } = req.body as { stages: Array<{ name: string; color: string }> };

    await PipelineStage.deleteMany({ tenantId, pipelineId: pipeline._id });

    const created = await PipelineStage.insertMany(
      stages.map((s, idx) => ({
        tenantId,
        pipelineId: pipeline._id,
        name: s.name,
        color: s.color || '#3b82f6',
        order: idx,
      }))
    );

    sendSuccess(res, created, 'Pipeline stages updated');
  } catch (error) {
    next(error);
  }
}

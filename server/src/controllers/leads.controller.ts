import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Activity } from '../models/Activity';
import { Lead, LEAD_STATUSES, LeadStatus } from '../models/Lead';
import { Membership } from '../models/Membership';
import { recordAuditLog } from '../services/audit.service';
import { createNotification, dispatchAutomationTrigger } from '../services/automation.service';
import { AppError, sendSuccess } from '../utils/apiResponse';

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildLeadFilter(req: Request) {
  const tenantId = req.workspace!.tenantId;
  const filter: Record<string, unknown> = {
    tenantId,
    deletedAt: null,
  };

  const q = String(req.query.q || '').trim();
  if (q) {
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { companyName: regex }, { phone: regex }];
  }

  const status = String(req.query.status || '').trim();
  if (status && status !== 'all') {
    filter.status = status;
  }

  const source = String(req.query.source || '').trim();
  if (source && source !== 'all') {
    filter.source = source;
  }

  const priority = String(req.query.priority || '').trim();
  if (priority && priority !== 'all') {
    filter.priority = priority;
  }

  const assignedTo = String(req.query.assignedTo || '').trim();
  if (assignedTo && mongoose.Types.ObjectId.isValid(assignedTo)) {
    filter.assignedTo = assignedTo;
  }

  return filter;
}

export async function listLeads(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const filter = buildLeadFilter(req);
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const sortBy = String(req.query.sortBy || 'createdAt');
    const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;

    const allowedSorts = ['createdAt', 'updatedAt', 'estimatedValue', 'name', 'lastActivityAt'];
    const sortField = allowedSorts.includes(sortBy) ? sortBy : 'createdAt';

    const [items, total] = await Promise.all([
      Lead.find(filter)
        .populate('assignedTo', 'name email')
        .populate('companyId', 'name')
        .sort({ [sortField]: sortOrder })
        .skip((page - 1) * limit)
        .limit(limit),
      Lead.countDocuments(filter),
    ]);

    sendSuccess(res, items, 'Leads retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  } catch (error) {
    next(error);
  }
}

export async function createLead(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const actorId = req.user!.userId;

    const lead = await Lead.create({
      ...req.body,
      tenantId,
      createdBy: actorId,
      lastActivityAt: new Date(),
    });

    await Activity.create({
      tenantId,
      entityType: 'Lead',
      entityId: lead._id,
      type: 'created',
      description: `Lead "${lead.name}" created (${lead.status})`,
      actorId,
    });

    await recordAuditLog({
      tenantId,
      actorId,
      action: 'lead.create',
      resourceType: 'Lead',
      resourceId: lead._id.toString(),
      metadata: { name: lead.name, status: lead.status },
      ipAddress: req.ip,
    });

    await dispatchAutomationTrigger({
      tenantId,
      triggerType: 'lead.created',
      lead,
      actorId,
    });

    const populated = await Lead.findById(lead._id)
      .populate('assignedTo', 'name email')
      .populate('companyId', 'name');

    sendSuccess(res, populated, 'Lead created successfully', 201);
  } catch (error) {
    next(error);
  }
}

export async function getLead(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid lead ID', 400, 'INVALID_ID'));
    }

    const lead = await Lead.findOne({ _id: id, tenantId, deletedAt: null })
      .populate('assignedTo', 'name email')
      .populate('companyId', 'name industry website')
      .populate('contactId', 'firstName lastName email phone');

    if (!lead) {
      return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));
    }

    const activities = await Activity.find({
      tenantId,
      entityType: 'Lead',
      entityId: lead._id,
    })
      .populate('actorId', 'name email')
      .sort({ createdAt: -1 })
      .limit(50);

    sendSuccess(res, { lead, activities }, 'Lead details retrieved');
  } catch (error) {
    next(error);
  }
}

export async function updateLead(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const actorId = req.user!.userId;
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid lead ID', 400, 'INVALID_ID'));
    }

    const existing = await Lead.findOne({ _id: id, tenantId, deletedAt: null });
    if (!existing) {
      return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));
    }

    const prevStatus = existing.status;
    Object.assign(existing, req.body, { lastActivityAt: new Date() });
    await existing.save();

    const activityType =
      req.body.status && req.body.status !== prevStatus ? 'status_change' : 'updated';
    const description =
      activityType === 'status_change'
        ? `Status changed from ${prevStatus} to ${existing.status}`
        : `Lead details updated`;

    await Activity.create({
      tenantId,
      entityType: 'Lead',
      entityId: existing._id,
      type: activityType,
      description,
      actorId,
    });

    if (req.body.status && req.body.status !== prevStatus) {
      await dispatchAutomationTrigger({
        tenantId,
        triggerType: 'lead.stage_changed',
        lead: existing,
        actorId,
      });
    }

    const populated = await Lead.findById(existing._id)
      .populate('assignedTo', 'name email')
      .populate('companyId', 'name');

    sendSuccess(res, populated, 'Lead updated successfully');
  } catch (error) {
    next(error);
  }
}

export async function deleteLead(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const actorId = req.user!.userId;
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid lead ID', 400, 'INVALID_ID'));
    }

    const lead = await Lead.findOneAndUpdate(
      { _id: id, tenantId, deletedAt: null },
      { deletedAt: new Date() },
      { new: true }
    );

    if (!lead) {
      return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));
    }

    await recordAuditLog({
      tenantId,
      actorId,
      action: 'lead.delete',
      resourceType: 'Lead',
      resourceId: lead._id.toString(),
      metadata: { name: lead.name },
      ipAddress: req.ip,
    });

    sendSuccess(res, { id: lead._id.toString() }, 'Lead deleted successfully');
  } catch (error) {
    next(error);
  }
}

export async function assignLead(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const actorId = req.user!.userId;
    const id = String(req.params.id || '');
    const { assignedTo } = req.body as { assignedTo: string | null };

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid lead ID', 400, 'INVALID_ID'));
    }

    if (assignedTo) {
      if (!mongoose.Types.ObjectId.isValid(assignedTo)) {
        return next(new AppError('Invalid assignee ID', 400, 'INVALID_ID'));
      }
      const member = await Membership.findOne({
        tenantId,
        userId: assignedTo,
        status: 'active',
      });
      if (!member) {
        return next(
          new AppError('Assignee is not an active member of this workspace', 400, 'INVALID_ASSIGNEE')
        );
      }
    }

    const lead = await Lead.findOneAndUpdate(
      { _id: id, tenantId, deletedAt: null },
      { assignedTo: assignedTo || null, lastActivityAt: new Date() },
      { new: true }
    ).populate('assignedTo', 'name email');

    if (!lead) {
      return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));
    }

    await Activity.create({
      tenantId,
      entityType: 'Lead',
      entityId: lead._id,
      type: 'assigned',
      description: assignedTo ? 'Lead assigned to team member' : 'Lead unassigned',
      actorId,
    });

    if (assignedTo && assignedTo !== actorId) {
      await createNotification({
        tenantId,
        userId: assignedTo,
        type: 'lead',
        title: 'New Lead Assigned',
        message: `You were assigned lead "${lead.name}"`,
        link: '/leads',
        metadata: { leadId: lead._id.toString() },
      });
    }

    if (assignedTo) {
      await dispatchAutomationTrigger({
        tenantId,
        triggerType: 'lead.assigned',
        lead,
        actorId,
      });
    }

    sendSuccess(res, lead, 'Lead assignment updated');
  } catch (error) {
    next(error);
  }
}

export async function updateLeadStage(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const actorId = req.user!.userId;
    const id = String(req.params.id || '');
    const { status } = req.body as { status: LeadStatus };

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid lead ID', 400, 'INVALID_ID'));
    }

    const lead = await Lead.findOne({ _id: id, tenantId, deletedAt: null });
    if (!lead) {
      return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));
    }

    const prevStatus = lead.status;
    lead.status = status;
    lead.lastActivityAt = new Date();
    await lead.save();

    await Activity.create({
      tenantId,
      entityType: 'Lead',
      entityId: lead._id,
      type: 'status_change',
      description: `Stage moved from ${prevStatus} to ${status}`,
      actorId,
    });

    if (prevStatus !== status) {
      await dispatchAutomationTrigger({
        tenantId,
        triggerType: 'lead.stage_changed',
        lead,
        actorId,
      });
    }

    sendSuccess(res, lead, 'Lead stage updated');
  } catch (error) {
    next(error);
  }
}

export async function bulkLeadsAction(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const actorId = req.user!.userId;
    const { ids, action, status } = req.body as {
      ids: string[];
      action: 'status' | 'delete';
      status?: LeadStatus;
    };

    const validIds = ids.filter((id) => mongoose.Types.ObjectId.isValid(id));
    if (validIds.length === 0) {
      return next(new AppError('No valid lead IDs provided', 400, 'INVALID_ID'));
    }

    if (action === 'status') {
      if (!status || !LEAD_STATUSES.includes(status)) {
        return next(new AppError('Valid status is required for bulk status update', 400, 'VALIDATION_ERROR'));
      }
      const result = await Lead.updateMany(
        { _id: { $in: validIds }, tenantId, deletedAt: null },
        { status, lastActivityAt: new Date() }
      );
      sendSuccess(res, { modifiedCount: result.modifiedCount }, 'Bulk status update applied');
      return;
    }

    const result = await Lead.updateMany(
      { _id: { $in: validIds }, tenantId, deletedAt: null },
      { deletedAt: new Date() }
    );

    await recordAuditLog({
      tenantId,
      actorId,
      action: 'lead.bulk_delete',
      resourceType: 'Lead',
      metadata: { count: result.modifiedCount },
      ipAddress: req.ip,
    });

    sendSuccess(res, { deletedCount: result.modifiedCount }, 'Selected leads deleted');
  } catch (error) {
    next(error);
  }
}

export async function exportLeadsCsv(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const filter = buildLeadFilter(req);
    const leads = await Lead.find(filter).sort({ createdAt: -1 }).limit(2000);

    const headers = [
      'Name',
      'Email',
      'Phone',
      'Company',
      'Source',
      'Status',
      'Priority',
      'Estimated Value',
      'Created At',
    ];

    const rows = leads.map((l) =>
      [
        escapeCsvCell(l.name),
        escapeCsvCell(l.email),
        escapeCsvCell(l.phone),
        escapeCsvCell(l.companyName),
        escapeCsvCell(l.source),
        escapeCsvCell(l.status),
        escapeCsvCell(l.priority),
        escapeCsvCell(l.estimatedValue),
        escapeCsvCell(l.createdAt.toISOString()),
      ].join(',')
    );

    const csv = [headers.join(','), ...rows].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="leadgenius-leads.csv"');
    res.status(200).send(csv);
  } catch (error) {
    next(error);
  }
}

export async function listLeadActivities(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid lead ID', 400, 'INVALID_ID'));
    }

    const lead = await Lead.findOne({ _id: id, tenantId, deletedAt: null });
    if (!lead) {
      return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));
    }

    const activities = await Activity.find({
      tenantId,
      entityType: 'Lead',
      entityId: lead._id,
    })
      .populate('actorId', 'name email')
      .sort({ createdAt: -1 });

    sendSuccess(res, activities, 'Lead activities retrieved');
  } catch (error) {
    next(error);
  }
}

export async function addLeadActivity(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const actorId = req.user!.userId;
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid lead ID', 400, 'INVALID_ID'));
    }

    const lead = await Lead.findOne({ _id: id, tenantId, deletedAt: null });
    if (!lead) {
      return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));
    }

    const activity = await Activity.create({
      tenantId,
      entityType: 'Lead',
      entityId: lead._id,
      type: req.body.type,
      description: req.body.description,
      actorId,
    });

    lead.lastActivityAt = new Date();
    await lead.save();

    const populated = await Activity.findById(activity._id).populate('actorId', 'name email');
    sendSuccess(res, populated, 'Activity logged', 201);
  } catch (error) {
    next(error);
  }
}

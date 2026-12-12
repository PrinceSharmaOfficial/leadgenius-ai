import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Automation } from '../models/Automation';
import { AutomationExecution } from '../models/AutomationExecution';
import { Lead } from '../models/Lead';
import { recordAuditLog } from '../services/audit.service';
import { executeAutomationRule } from '../services/automation.service';
import { AppError, sendSuccess } from '../utils/apiResponse';

export async function listAutomations(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const automations = await Automation.find({ tenantId, deletedAt: null })
      .populate('createdBy', 'name email')
      .populate('approvedBy', 'name email')
      .sort({ createdAt: -1 });

    sendSuccess(res, automations, 'Automations retrieved');
  } catch (error) {
    next(error);
  }
}

export async function createAutomation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const actorId = req.user!.userId;
    const isActive = Boolean(req.body.isActive);

    const automation = await Automation.create({
      ...req.body,
      tenantId,
      createdBy: actorId,
      isActive,
      approvedBy: isActive ? actorId : null,
      approvedAt: isActive ? new Date() : null,
    });

    await recordAuditLog({
      tenantId,
      actorId,
      action: 'automation.create',
      resourceType: 'Automation',
      resourceId: automation._id.toString(),
      metadata: { name: automation.name, trigger: automation.trigger.type, isActive },
      ipAddress: req.ip,
    });

    sendSuccess(res, automation, 'Automation created', 201);
  } catch (error) {
    next(error);
  }
}

export async function updateAutomation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid automation ID', 400, 'INVALID_ID'));
    }

    const automation = await Automation.findOneAndUpdate(
      { _id: id, tenantId, deletedAt: null },
      req.body,
      { new: true, runValidators: true }
    );

    if (!automation) {
      return next(new AppError('Automation not found', 404, 'AUTOMATION_NOT_FOUND'));
    }

    sendSuccess(res, automation, 'Automation updated');
  } catch (error) {
    next(error);
  }
}

export async function activateAutomation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const actorId = req.user!.userId;
    const id = String(req.params.id || '');
    const { isActive } = req.body as { isActive: boolean };

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid automation ID', 400, 'INVALID_ID'));
    }

    const update: Record<string, unknown> = { isActive };
    if (isActive) {
      update.approvedBy = actorId;
      update.approvedAt = new Date();
    }

    const automation = await Automation.findOneAndUpdate(
      { _id: id, tenantId, deletedAt: null },
      update,
      { new: true }
    );

    if (!automation) {
      return next(new AppError('Automation not found', 404, 'AUTOMATION_NOT_FOUND'));
    }

    await recordAuditLog({
      tenantId,
      actorId,
      action: isActive ? 'automation.activate' : 'automation.pause',
      resourceType: 'Automation',
      resourceId: automation._id.toString(),
      metadata: { name: automation.name },
      ipAddress: req.ip,
    });

    sendSuccess(
      res,
      automation,
      isActive ? 'Automation activated' : 'Automation paused'
    );
  } catch (error) {
    next(error);
  }
}

export async function runAutomationNow(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const actorId = req.user!.userId;
    const id = String(req.params.id || '');
    const leadId = typeof req.body?.leadId === 'string' ? req.body.leadId : undefined;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid automation ID', 400, 'INVALID_ID'));
    }

    const automation = await Automation.findOne({ _id: id, tenantId, deletedAt: null });
    if (!automation) {
      return next(new AppError('Automation not found', 404, 'AUTOMATION_NOT_FOUND'));
    }

    let lead = null;
    if (leadId && mongoose.Types.ObjectId.isValid(leadId)) {
      lead = await Lead.findOne({ _id: leadId, tenantId, deletedAt: null });
    } else {
      lead = await Lead.findOne({ tenantId, deletedAt: null }).sort({ createdAt: -1 });
    }

    const execution = await executeAutomationRule({
      automation,
      tenantId,
      lead,
      actorId,
    });

    sendSuccess(res, execution, 'Automation execution completed');
  } catch (error) {
    next(error);
  }
}

export async function getAutomationExecutions(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid automation ID', 400, 'INVALID_ID'));
    }

    const executions = await AutomationExecution.find({
      tenantId,
      automationId: id,
    })
      .sort({ executedAt: -1 })
      .limit(50);

    sendSuccess(res, executions, 'Automation execution history retrieved');
  } catch (error) {
    next(error);
  }
}

export async function deleteAutomation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const actorId = req.user!.userId;
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid automation ID', 400, 'INVALID_ID'));
    }

    const automation = await Automation.findOneAndUpdate(
      { _id: id, tenantId, deletedAt: null },
      { deletedAt: new Date(), isActive: false },
      { new: true }
    );

    if (!automation) {
      return next(new AppError('Automation not found', 404, 'AUTOMATION_NOT_FOUND'));
    }

    await recordAuditLog({
      tenantId,
      actorId,
      action: 'automation.delete',
      resourceType: 'Automation',
      resourceId: automation._id.toString(),
      metadata: { name: automation.name },
      ipAddress: req.ip,
    });

    sendSuccess(res, { id: automation._id.toString() }, 'Automation deleted');
  } catch (error) {
    next(error);
  }
}

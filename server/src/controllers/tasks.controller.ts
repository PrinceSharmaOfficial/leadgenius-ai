import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Task, TaskRecurrence } from '../models/Task';
import { AppError, sendSuccess } from '../utils/apiResponse';

function computeNextDueDate(base: Date | null | undefined, recurrence: TaskRecurrence): Date | null {
  if (recurrence === 'none') return null;
  const next = new Date(base ? base.getTime() : Date.now());
  if (recurrence === 'daily') next.setDate(next.getDate() + 1);
  if (recurrence === 'weekly') next.setDate(next.getDate() + 7);
  if (recurrence === 'monthly') next.setMonth(next.getMonth() + 1);
  return next;
}

export async function listTasks(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const filter: Record<string, unknown> = { tenantId, deletedAt: null };

    const status = String(req.query.status || '').trim();
    if (status && status !== 'all') {
      filter.status = status;
    }

    const priority = String(req.query.priority || '').trim();
    if (priority && priority !== 'all') {
      filter.priority = priority;
    }

    const overdue = String(req.query.overdue || '').trim();
    if (overdue === 'true') {
      filter.status = { $ne: 'Completed' };
      filter.dueDate = { $lt: new Date(), $ne: null };
    }

    const tasks = await Task.find(filter)
      .populate('leadId', 'name status companyName')
      .populate('assignedTo', 'name email')
      .sort({ status: 1, dueDate: 1, createdAt: -1 })
      .limit(200);

    sendSuccess(res, tasks, 'Tasks retrieved');
  } catch (error) {
    next(error);
  }
}

export async function createTask(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const actorId = req.user!.userId;

    const payload = {
      ...req.body,
      dueDate: req.body.dueDate ? new Date(req.body.dueDate) : null,
      tenantId,
      createdBy: actorId,
    };

    const task = await Task.create(payload);
    const populated = await Task.findById(task._id)
      .populate('leadId', 'name status companyName')
      .populate('assignedTo', 'name email');

    sendSuccess(res, populated, 'Task created successfully', 201);
  } catch (error) {
    next(error);
  }
}

export async function updateTask(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid task ID', 400, 'INVALID_ID'));
    }

    const existing = await Task.findOne({ _id: id, tenantId, deletedAt: null });
    if (!existing) {
      return next(new AppError('Task not found', 404, 'TASK_NOT_FOUND'));
    }

    const updates = { ...req.body };
    if (updates.dueDate !== undefined) {
      updates.dueDate = updates.dueDate ? new Date(updates.dueDate) : null;
    }
    if (updates.status === 'Completed' && existing.status !== 'Completed') {
      updates.completedAt = new Date();
    } else if (updates.status && updates.status !== 'Completed') {
      updates.completedAt = null;
    }

    Object.assign(existing, updates);
    await existing.save();

    const populated = await Task.findById(existing._id)
      .populate('leadId', 'name status companyName')
      .populate('assignedTo', 'name email');

    sendSuccess(res, populated, 'Task updated successfully');
  } catch (error) {
    next(error);
  }
}

export async function toggleTaskCompletion(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const actorId = req.user!.userId;
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid task ID', 400, 'INVALID_ID'));
    }

    const task = await Task.findOne({ _id: id, tenantId, deletedAt: null });
    if (!task) {
      return next(new AppError('Task not found', 404, 'TASK_NOT_FOUND'));
    }

    const completing = task.status !== 'Completed';
    task.status = completing ? 'Completed' : 'Pending';
    task.completedAt = completing ? new Date() : null;
    await task.save();

    let nextRecurringTask = null;
    if (completing && task.recurring !== 'none') {
      const nextDueDate = computeNextDueDate(task.dueDate, task.recurring);
      nextRecurringTask = await Task.create({
        tenantId,
        title: task.title,
        description: task.description,
        dueDate: nextDueDate,
        priority: task.priority,
        status: 'Pending',
        recurring: task.recurring,
        leadId: task.leadId,
        assignedTo: task.assignedTo,
        createdBy: actorId,
      });
    }

    const populated = await Task.findById(task._id)
      .populate('leadId', 'name status companyName')
      .populate('assignedTo', 'name email');

    sendSuccess(
      res,
      { task: populated, nextRecurringTask },
      completing ? 'Task completed' : 'Task reopened'
    );
  } catch (error) {
    next(error);
  }
}

export async function deleteTask(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const id = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid task ID', 400, 'INVALID_ID'));
    }

    const task = await Task.findOneAndUpdate(
      { _id: id, tenantId, deletedAt: null },
      { deletedAt: new Date() },
      { new: true }
    );

    if (!task) {
      return next(new AppError('Task not found', 404, 'TASK_NOT_FOUND'));
    }

    sendSuccess(res, { id: task._id.toString() }, 'Task deleted successfully');
  } catch (error) {
    next(error);
  }
}

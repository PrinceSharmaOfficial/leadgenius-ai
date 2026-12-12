import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Membership } from '../models/Membership';
import { IWorkspace, Workspace } from '../models/Workspace';
import { recordAuditLog } from '../services/audit.service';
import { AppError, sendSuccess } from '../utils/apiResponse';
import { setWorkspaceCookie } from '../utils/jwt';

function slugifyWorkspace(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'workspace'}-${suffix}`;
}

export async function listWorkspaces(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }

    const memberships = await Membership.find({
      userId: req.user.userId,
      status: 'active',
    })
      .populate<{ tenantId: IWorkspace }>('tenantId')
      .sort({ createdAt: 1 });

    const workspaces = memberships
      .filter((m) => m.tenantId)
      .map((m) => ({
        id: m.tenantId._id.toString(),
        name: m.tenantId.name,
        slug: m.tenantId.slug,
        plan: m.tenantId.plan,
        role: m.role,
        settings: m.tenantId.settings,
      }));

    sendSuccess(res, workspaces, 'Workspaces retrieved');
  } catch (error) {
    next(error);
  }
}

export async function createWorkspace(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }

    const { name, currency, timezone } = req.body as {
      name: string;
      currency?: string;
      timezone?: string;
    };

    const workspace = await Workspace.create({
      name,
      slug: slugifyWorkspace(name),
      ownerId: req.user.userId,
      plan: 'free',
      settings: {
        currency: currency || 'INR',
        timezone: timezone || 'Asia/Kolkata',
      },
    });

    await Membership.create({
      userId: req.user.userId,
      tenantId: workspace._id,
      role: 'Owner',
      status: 'active',
      joinedAt: new Date(),
    });

    await recordAuditLog({
      tenantId: workspace._id,
      actorId: req.user.userId,
      action: 'workspace.create',
      resourceType: 'Workspace',
      resourceId: workspace._id.toString(),
      metadata: { name: workspace.name },
      ipAddress: req.ip,
    });

    setWorkspaceCookie(res, workspace._id.toString());

    sendSuccess(
      res,
      {
        id: workspace._id.toString(),
        name: workspace.name,
        slug: workspace.slug,
        plan: workspace.plan,
        role: 'Owner',
        settings: workspace.settings,
      },
      'Workspace created successfully',
      201
    );
  } catch (error) {
    next(error);
  }
}

export async function switchWorkspace(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }

    const workspaceId = String(req.params.id || '');
    if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
      return next(new AppError('Invalid workspace identifier', 400, 'INVALID_WORKSPACE'));
    }

    const membership = await Membership.findOne({
      userId: req.user.userId,
      tenantId: workspaceId,
      status: 'active',
    }).populate<{ tenantId: IWorkspace }>('tenantId');

    if (!membership || !membership.tenantId) {
      return next(
        new AppError(
          'You do not have access to this workspace',
          403,
          'WORKSPACE_FORBIDDEN'
        )
      );
    }

    setWorkspaceCookie(res, membership.tenantId._id.toString());

    sendSuccess(
      res,
      {
        id: membership.tenantId._id.toString(),
        name: membership.tenantId.name,
        slug: membership.tenantId.slug,
        plan: membership.tenantId.plan,
        role: membership.role,
        settings: membership.tenantId.settings,
      },
      'Switched active workspace'
    );
  } catch (error) {
    next(error);
  }
}

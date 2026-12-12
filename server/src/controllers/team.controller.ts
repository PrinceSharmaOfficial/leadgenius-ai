import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { AuditLog } from '../models/AuditLog';
import { Lead } from '../models/Lead';
import { Membership, WorkspaceRole } from '../models/Membership';
import { Task } from '../models/Task';
import { User } from '../models/User';
import { recordAuditLog } from '../services/audit.service';
import { createNotification } from '../services/automation.service';
import { AppError, sendSuccess } from '../utils/apiResponse';

export async function listTeamMembers(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;

    const [memberships, leadStats, taskStats] = await Promise.all([
      Membership.find({ tenantId })
        .populate('userId', 'name email isEmailVerified lastLoginAt')
        .populate('invitedBy', 'name email')
        .sort({ createdAt: 1 }),
      Lead.aggregate([
        { $match: { tenantId, deletedAt: null, assignedTo: { $ne: null } } },
        {
          $group: {
            _id: '$assignedTo',
            assignedLeads: { $sum: 1 },
            convertedLeads: {
              $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] },
            },
          },
        },
      ]),
      Task.aggregate([
        {
          $match: {
            tenantId,
            deletedAt: null,
            status: { $ne: 'Completed' },
            assignedTo: { $ne: null },
          },
        },
        {
          $group: {
            _id: '$assignedTo',
            openTasks: { $sum: 1 },
          },
        },
      ]),
    ]);

    const leadMap = new Map<string, { assignedLeads: number; convertedLeads: number }>();
    for (const row of leadStats) {
      leadMap.set(String(row._id), {
        assignedLeads: row.assignedLeads,
        convertedLeads: row.convertedLeads,
      });
    }

    const taskMap = new Map<string, number>();
    for (const row of taskStats) {
      taskMap.set(String(row._id), row.openTasks);
    }

    const members = memberships
      .filter((m) => m.userId)
      .map((m) => {
        const userObj = m.userId as unknown as {
          _id: mongoose.Types.ObjectId;
          name: string;
          email: string;
          isEmailVerified: boolean;
          lastLoginAt?: Date;
        };
        const uid = userObj._id.toString();
        const leads = leadMap.get(uid) ?? { assignedLeads: 0, convertedLeads: 0 };
        const openTasks = taskMap.get(uid) ?? 0;

        return {
          membershipId: m._id.toString(),
          userId: uid,
          name: userObj.name,
          email: userObj.email,
          role: m.role,
          status: m.status,
          joinedAt: m.joinedAt,
          lastLoginAt: userObj.lastLoginAt ?? null,
          stats: {
            assignedLeads: leads.assignedLeads,
            convertedLeads: leads.convertedLeads,
            openTasks,
          },
        };
      });

    sendSuccess(res, members, 'Team members retrieved');
  } catch (error) {
    next(error);
  }
}

export async function inviteTeamMember(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const actorId = req.user!.userId;
    const { email, name, role } = req.body as {
      email: string;
      name?: string;
      role: 'Admin' | 'Employee';
    };

    let user = await User.findOne({ email });
    let isNewUser = false;

    if (!user) {
      isNewUser = true;
      const tempPassword = crypto.randomBytes(16).toString('hex');
      user = await User.create({
        name: name?.trim() || email.split('@')[0],
        email,
        passwordHash: tempPassword,
        isEmailVerified: false,
      });
    }

    const existingMembership = await Membership.findOne({
      tenantId,
      userId: user._id,
    });

    if (existingMembership && existingMembership.status === 'active') {
      return next(
        new AppError('User is already an active member of this workspace', 409, 'ALREADY_MEMBER')
      );
    }

    const membershipStatus = isNewUser ? 'invited' : 'active';
    const membership = existingMembership
      ? await Membership.findOneAndUpdate(
          { _id: existingMembership._id },
          {
            role,
            status: membershipStatus,
            invitedBy: actorId,
            joinedAt: new Date(),
          },
          { new: true }
        )
      : await Membership.create({
          userId: user._id,
          tenantId,
          role,
          status: membershipStatus,
          invitedBy: actorId,
          joinedAt: new Date(),
        });

    if (!isNewUser) {
      await createNotification({
        tenantId,
        userId: user._id,
        type: 'system',
        title: 'Added to Workspace',
        message: `You were added to this workspace with role ${role}.`,
        link: '/team',
      });
    }

    await recordAuditLog({
      tenantId,
      actorId,
      action: 'team.invite',
      resourceType: 'Membership',
      resourceId: membership?._id.toString(),
      metadata: { email, role, status: membershipStatus },
      ipAddress: req.ip,
    });

    sendSuccess(
      res,
      {
        membershipId: membership?._id.toString(),
        userId: user._id.toString(),
        name: user.name,
        email: user.email,
        role,
        status: membershipStatus,
      },
      isNewUser ? 'Invitation created for new user' : 'Member added to workspace',
      201
    );
  } catch (error) {
    next(error);
  }
}

export async function updateMemberRole(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const actorId = req.user!.userId;
    const actorRole = req.workspace!.role;
    const membershipId = String(req.params.membershipId || '');
    const { role } = req.body as { role: WorkspaceRole };

    if (!mongoose.Types.ObjectId.isValid(membershipId)) {
      return next(new AppError('Invalid membership ID', 400, 'INVALID_ID'));
    }

    const target = await Membership.findOne({ _id: membershipId, tenantId });
    if (!target) {
      return next(new AppError('Team member not found', 404, 'MEMBER_NOT_FOUND'));
    }

    if (role === 'Owner' && actorRole !== 'Owner') {
      return next(new AppError('Only a workspace Owner can assign Owner role', 403, 'FORBIDDEN_ROLE'));
    }

    if (target.role === 'Owner' && role !== 'Owner') {
      const ownerCount = await Membership.countDocuments({
        tenantId,
        role: 'Owner',
        status: 'active',
      });
      if (ownerCount <= 1) {
        return next(
          new AppError('Workspace must have at least one active Owner', 400, 'LAST_OWNER')
        );
      }
    }

    const prevRole = target.role;
    target.role = role;
    await target.save();

    await recordAuditLog({
      tenantId,
      actorId,
      action: 'team.role_change',
      resourceType: 'Membership',
      resourceId: target._id.toString(),
      metadata: { targetUserId: target.userId.toString(), prevRole, newRole: role },
      ipAddress: req.ip,
    });

    sendSuccess(res, { membershipId: target._id.toString(), role: target.role }, 'Member role updated');
  } catch (error) {
    next(error);
  }
}

export async function updateMemberStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const actorId = req.user!.userId;
    const membershipId = String(req.params.membershipId || '');
    const { status } = req.body as { status: 'active' | 'suspended' };

    if (!mongoose.Types.ObjectId.isValid(membershipId)) {
      return next(new AppError('Invalid membership ID', 400, 'INVALID_ID'));
    }

    const target = await Membership.findOne({ _id: membershipId, tenantId });
    if (!target) {
      return next(new AppError('Team member not found', 404, 'MEMBER_NOT_FOUND'));
    }

    if (target.userId.toString() === actorId && status === 'suspended') {
      return next(new AppError('You cannot suspend your own membership', 400, 'SELF_ACTION'));
    }

    if (target.role === 'Owner' && status === 'suspended') {
      return next(new AppError('Cannot suspend a workspace Owner', 400, 'OWNER_PROTECTED'));
    }

    target.status = status;
    await target.save();

    await recordAuditLog({
      tenantId,
      actorId,
      action: 'team.status_change',
      resourceType: 'Membership',
      resourceId: target._id.toString(),
      metadata: { targetUserId: target.userId.toString(), status },
      ipAddress: req.ip,
    });

    sendSuccess(res, { membershipId: target._id.toString(), status: target.status }, 'Member status updated');
  } catch (error) {
    next(error);
  }
}

export async function removeTeamMember(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const actorId = req.user!.userId;
    const membershipId = String(req.params.membershipId || '');

    if (!mongoose.Types.ObjectId.isValid(membershipId)) {
      return next(new AppError('Invalid membership ID', 400, 'INVALID_ID'));
    }

    const target = await Membership.findOne({ _id: membershipId, tenantId });
    if (!target) {
      return next(new AppError('Team member not found', 404, 'MEMBER_NOT_FOUND'));
    }

    if (target.userId.toString() === actorId) {
      return next(new AppError('You cannot remove yourself from the workspace', 400, 'SELF_ACTION'));
    }

    if (target.role === 'Owner') {
      return next(new AppError('Cannot remove a workspace Owner', 400, 'OWNER_PROTECTED'));
    }

    await Membership.deleteOne({ _id: target._id, tenantId });

    await recordAuditLog({
      tenantId,
      actorId,
      action: 'team.remove',
      resourceType: 'Membership',
      resourceId: target._id.toString(),
      metadata: { removedUserId: target.userId.toString(), role: target.role },
      ipAddress: req.ip,
    });

    sendSuccess(res, { membershipId: target._id.toString() }, 'Team member removed');
  } catch (error) {
    next(error);
  }
}

export async function listAuditLogs(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));

    const filter: Record<string, unknown> = { tenantId };
    const resourceType = String(req.query.resourceType || '').trim();
    if (resourceType && resourceType !== 'all') {
      filter.resourceType = resourceType;
    }

    const [items, total] = await Promise.all([
      AuditLog.find(filter)
        .populate('actorId', 'name email')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      AuditLog.countDocuments(filter),
    ]);

    sendSuccess(res, items, 'Audit logs retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  } catch (error) {
    next(error);
  }
}

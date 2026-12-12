import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Membership, WorkspaceRole } from '../models/Membership';
import { User } from '../models/User';
import { AppError } from '../utils/apiResponse';
import {
  COOKIE_ACCESS_TOKEN,
  COOKIE_WORKSPACE_ID,
  verifyAccessToken,
} from '../utils/jwt';

export interface AuthenticatedUser {
  userId: string;
  email: string;
  name: string;
}

export interface WorkspaceContext {
  tenantId: mongoose.Types.ObjectId;
  role: WorkspaceRole;
  membershipId: mongoose.Types.ObjectId;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      workspace?: WorkspaceContext;
    }
  }
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const bearer = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7).trim()
      : undefined;
    const token = req.cookies?.[COOKIE_ACCESS_TOKEN] || bearer;

    if (!token) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      return next(new AppError('Invalid or expired session', 401, 'INVALID_TOKEN'));
    }

    const user = await User.findById(payload.sub).select('name email');
    if (!user) {
      return next(new AppError('User account not found', 401, 'UNAUTHORIZED'));
    }

    req.user = {
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
    };

    next();
  } catch (error) {
    next(error);
  }
}

export async function requireWorkspace(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }

    const requestedWorkspaceId =
      (req.headers['x-workspace-id'] as string | undefined)?.trim() ||
      (req.cookies?.[COOKIE_WORKSPACE_ID] as string | undefined)?.trim();

    let membership;

    if (requestedWorkspaceId) {
      if (!mongoose.Types.ObjectId.isValid(requestedWorkspaceId)) {
        return next(new AppError('Invalid workspace identifier', 400, 'INVALID_WORKSPACE'));
      }

      membership = await Membership.findOne({
        userId: req.user.userId,
        tenantId: requestedWorkspaceId,
        status: 'active',
      });

      if (!membership) {
        return next(
          new AppError(
            'You do not have access to the requested workspace',
            403,
            'WORKSPACE_FORBIDDEN'
          )
        );
      }
    } else {
      membership = await Membership.findOne({
        userId: req.user.userId,
        status: 'active',
      }).sort({ createdAt: 1 });

      if (!membership) {
        return next(
          new AppError('No active workspace membership found', 403, 'NO_WORKSPACE')
        );
      }
    }

    req.workspace = {
      tenantId: membership.tenantId,
      role: membership.role,
      membershipId: membership._id,
    };

    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...allowedRoles: WorkspaceRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.workspace) {
      return next(new AppError('Workspace context missing', 403, 'NO_WORKSPACE'));
    }

    if (!allowedRoles.includes(req.workspace.role)) {
      return next(
        new AppError(
          `Insufficient permissions. Required role: ${allowedRoles.join(' or ')}`,
          403,
          'FORBIDDEN_ROLE'
        )
      );
    }

    next();
  };
}

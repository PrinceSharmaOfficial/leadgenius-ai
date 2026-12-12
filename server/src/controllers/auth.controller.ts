import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { Membership } from '../models/Membership';
import { User } from '../models/User';
import { IWorkspace, Workspace } from '../models/Workspace';
import { recordAuditLog } from '../services/audit.service';
import { AppError, sendSuccess } from '../utils/apiResponse';
import {
  clearAuthCookies,
  COOKIE_REFRESH_TOKEN,
  COOKIE_WORKSPACE_ID,
  setAuthCookies,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt';

function slugifyWorkspace(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'workspace'}-${suffix}`;
}

async function buildSessionPayload(userId: string, preferredWorkspaceId?: string) {
  const user = await User.findById(userId).select('name email isEmailVerified lastLoginAt createdAt');
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  const memberships = await Membership.find({ userId, status: 'active' })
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

  const activeWorkspace =
    workspaces.find((w) => w.id === preferredWorkspaceId) ?? workspaces[0] ?? null;

  return {
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      isEmailVerified: user.isEmailVerified,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
    },
    workspaces,
    activeWorkspace,
  };
}

export async function register(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { name, email, password, workspaceName } = req.body as {
      name: string;
      email: string;
      password: string;
      workspaceName?: string;
    };

    const existing = await User.findOne({ email });
    if (existing) {
      return next(new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS'));
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const emailVerificationToken = crypto.randomBytes(24).toString('hex');

    const user = await User.create({
      name,
      email,
      passwordHash,
      isEmailVerified: false,
      emailVerificationToken,
      lastLoginAt: new Date(),
    });

    const resolvedWorkspaceName = workspaceName || `${name.split(' ')[0]}'s Workspace`;
    const workspace = await Workspace.create({
      name: resolvedWorkspaceName,
      slug: slugifyWorkspace(resolvedWorkspaceName),
      ownerId: user._id,
      plan: 'free',
    });

    await Membership.create({
      userId: user._id,
      tenantId: workspace._id,
      role: 'Owner',
      status: 'active',
      joinedAt: new Date(),
    });

    await recordAuditLog({
      tenantId: workspace._id,
      actorId: user._id,
      action: 'auth.register',
      resourceType: 'User',
      resourceId: user._id.toString(),
      metadata: { workspaceName: workspace.name },
      ipAddress: req.ip,
    });

    const accessToken = signAccessToken(user._id.toString(), user.email);
    const refreshToken = signRefreshToken(user._id.toString());
    setAuthCookies(res, accessToken, refreshToken, workspace._id.toString());

    const payload = await buildSessionPayload(user._id.toString(), workspace._id.toString());
    sendSuccess(res, payload, 'Account and workspace created successfully', 201);
  } catch (error) {
    next(error);
  }
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { email, password } = req.body as { email: string; password: string };

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return next(new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS'));
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return next(new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS'));
    }

    user.lastLoginAt = new Date();
    await user.save();

    const preferredWorkspaceId = req.cookies?.[COOKIE_WORKSPACE_ID] as string | undefined;
    const payload = await buildSessionPayload(user._id.toString(), preferredWorkspaceId);

    const accessToken = signAccessToken(user._id.toString(), user.email);
    const refreshToken = signRefreshToken(user._id.toString());
    setAuthCookies(res, accessToken, refreshToken, payload.activeWorkspace?.id);

    if (payload.activeWorkspace) {
      await recordAuditLog({
        tenantId: payload.activeWorkspace.id,
        actorId: user._id,
        action: 'auth.login',
        resourceType: 'User',
        resourceId: user._id.toString(),
        ipAddress: req.ip,
      });
    }

    sendSuccess(res, payload, 'Signed in successfully');
  } catch (error) {
    next(error);
  }
}

export async function logout(_req: Request, res: Response): Promise<void> {
  clearAuthCookies(res);
  sendSuccess(res, null, 'Signed out successfully');
}

export async function me(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }
    const preferredWorkspaceId =
      (req.headers['x-workspace-id'] as string | undefined)?.trim() ||
      (req.cookies?.[COOKIE_WORKSPACE_ID] as string | undefined);

    const payload = await buildSessionPayload(req.user.userId, preferredWorkspaceId);
    sendSuccess(res, payload, 'Session retrieved');
  } catch (error) {
    next(error);
  }
}

export async function refresh(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const refreshToken = req.cookies?.[COOKIE_REFRESH_TOKEN] as string | undefined;
    if (!refreshToken) {
      return next(new AppError('Refresh token missing', 401, 'UNAUTHORIZED'));
    }

    let decoded;
    try {
      decoded = verifyRefreshToken(refreshToken);
    } catch {
      clearAuthCookies(res);
      return next(new AppError('Invalid or expired refresh token', 401, 'INVALID_TOKEN'));
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      clearAuthCookies(res);
      return next(new AppError('User account not found', 401, 'UNAUTHORIZED'));
    }

    const newAccessToken = signAccessToken(user._id.toString(), user.email);
    const newRefreshToken = signRefreshToken(user._id.toString());
    const preferredWorkspaceId = req.cookies?.[COOKIE_WORKSPACE_ID] as string | undefined;

    setAuthCookies(res, newAccessToken, newRefreshToken, preferredWorkspaceId);
    sendSuccess(res, { refreshed: true }, 'Session refreshed');
  } catch (error) {
    next(error);
  }
}

export async function forgotPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { email } = req.body as { email: string };
    const user = await User.findOne({ email });

    let devResetToken: string | undefined;

    if (user) {
      const rawToken = crypto.randomBytes(24).toString('hex');
      const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

      user.resetPasswordToken = hashedToken;
      user.resetPasswordExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();

      if (env.NODE_ENV !== 'production') {
        devResetToken = rawToken;
      }
    }

    sendSuccess(
      res,
      devResetToken ? { resetTokenPreview: devResetToken } : null,
      'If an account exists for that email, a password reset link has been generated.'
    );
  } catch (error) {
    next(error);
  }
}

export async function resetPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { token, password } = req.body as { token: string; password: string };
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpiresAt: { $gt: new Date() },
    }).select('+resetPasswordToken +resetPasswordExpiresAt');

    if (!user) {
      return next(
        new AppError('Reset token is invalid or has expired', 400, 'INVALID_RESET_TOKEN')
      );
    }

    user.passwordHash = await bcrypt.hash(password, 12);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpiresAt = undefined;
    await user.save();

    sendSuccess(res, { reset: true }, 'Password has been reset successfully');
  } catch (error) {
    next(error);
  }
}

export async function updateProfile(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }

    const { name } = req.body as { name: string };
    const user = await User.findByIdAndUpdate(
      req.user.userId,
      { name },
      { new: true, runValidators: true }
    ).select('name email isEmailVerified');

    if (!user) {
      return next(new AppError('User not found', 404, 'USER_NOT_FOUND'));
    }

    sendSuccess(
      res,
      {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        isEmailVerified: user.isEmailVerified,
      },
      'Profile updated successfully'
    );
  } catch (error) {
    next(error);
  }
}

import { Response } from 'express';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

export const COOKIE_ACCESS_TOKEN = 'lg_access_token';
export const COOKIE_REFRESH_TOKEN = 'lg_refresh_token';
export const COOKIE_WORKSPACE_ID = 'lg_workspace_id';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  type: 'refresh';
}

export function signAccessToken(userId: string, email: string): string {
  const options: SignOptions = {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign({ sub: userId, email, type: 'access' }, env.JWT_ACCESS_SECRET, options);
}

export function signRefreshToken(userId: string): string {
  const options: SignOptions = {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign({ sub: userId, type: 'refresh' }, env.JWT_REFRESH_SECRET, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
  if (decoded.type !== 'access') {
    throw new Error('Invalid access token type');
  }
  return decoded;
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET) as RefreshTokenPayload;
  if (decoded.type !== 'refresh') {
    throw new Error('Invalid refresh token type');
  }
  return decoded;
}

export function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string,
  workspaceId?: string
): void {
  const isProd = env.NODE_ENV === 'production';
  const baseCookie = {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax' as const,
    path: '/',
  };

  res.cookie(COOKIE_ACCESS_TOKEN, accessToken, {
    ...baseCookie,
    maxAge: 15 * 60 * 1000,
  });

  res.cookie(COOKIE_REFRESH_TOKEN, refreshToken, {
    ...baseCookie,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  if (workspaceId) {
    res.cookie(COOKIE_WORKSPACE_ID, workspaceId, {
      ...baseCookie,
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });
  }
}

export function setWorkspaceCookie(res: Response, workspaceId: string): void {
  const isProd = env.NODE_ENV === 'production';
  res.cookie(COOKIE_WORKSPACE_ID, workspaceId, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookies(res: Response): void {
  const isProd = env.NODE_ENV === 'production';
  const baseCookie = {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax' as const,
    path: '/',
  };

  res.clearCookie(COOKIE_ACCESS_TOKEN, baseCookie);
  res.clearCookie(COOKIE_REFRESH_TOKEN, baseCookie);
  res.clearCookie(COOKIE_WORKSPACE_ID, baseCookie);
}

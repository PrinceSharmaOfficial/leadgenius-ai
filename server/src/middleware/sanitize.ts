import { NextFunction, Request, Response } from 'express';

function sanitizeValue(value: unknown): unknown {
  if (typeof value === 'string') {
    return value.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  }

  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }

  if (value !== null && typeof value === 'object') {
    const cleanObj: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      cleanObj[key] = sanitizeValue(val);
    }
    return cleanObj;
  }

  return value;
}

function sanitizeObjectInPlace(target: Record<string, unknown>): void {
  for (const key of Object.keys(target)) {
    if (key.startsWith('$') || key.includes('.')) {
      delete target[key];
    } else {
      target[key] = sanitizeValue(target[key]);
    }
  }
}

export function sanitizeRequest(req: Request, _res: Response, next: NextFunction): void {
  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    sanitizeObjectInPlace(req.body as Record<string, unknown>);
  } else if (Array.isArray(req.body)) {
    req.body = sanitizeValue(req.body);
  }

  if (req.query && typeof req.query === 'object') {
    try {
      sanitizeObjectInPlace(req.query as Record<string, unknown>);
    } catch {
      // Serverless runtimes can expose req.query as a read-only getter
    }
  }

  if (req.params && typeof req.params === 'object') {
    try {
      sanitizeObjectInPlace(req.params as Record<string, unknown>);
    } catch {
      // Ignore if params is non-configurable
    }
  }

  next();
}
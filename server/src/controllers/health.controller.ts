import { Request, Response } from 'express';
import { getDatabaseStatus } from '../config/db';
import { env } from '../config/env';
import { sendSuccess } from '../utils/apiResponse';

export function getHealth(_req: Request, res: Response): void {
  const dbStatus = getDatabaseStatus();

  sendSuccess(
    res,
    {
      service: 'leadgenius-ai-api',
      version: '1.0.0',
      status: 'ok',
      environment: env.NODE_ENV,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      database: {
        status: dbStatus,
      },
    },
    'LeadGenius AI API is healthy'
  );
}

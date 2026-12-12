import mongoose from 'mongoose';
import { AuditLog } from '../models/AuditLog';

interface RecordAuditInput {
  tenantId: mongoose.Types.ObjectId | string;
  actorId: mongoose.Types.ObjectId | string;
  action: string;
  resourceType: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}

export async function recordAuditLog(input: RecordAuditInput): Promise<void> {
  try {
    await AuditLog.create({
      tenantId: input.tenantId,
      actorId: input.actorId,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      metadata: input.metadata,
      ipAddress: input.ipAddress,
    });
  } catch (error) {
    console.warn('[audit] Failed to persist audit log:', error);
  }
}

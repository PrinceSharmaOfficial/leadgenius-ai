import { z } from 'zod';
import { TASK_PRIORITIES, TASK_RECURRENCE, TASK_STATUSES } from '../models/Task';

const optionalObjectId = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => (v === '' ? null : v));

const optionalDateString = z
  .string()
  .trim()
  .optional()
  .nullable()
  .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid date format')
  .transform((v) => (v === '' ? null : v));

export const updatePipelineStagesSchema = z.object({
  stages: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        color: z.string().trim().min(3).max(20).default('#3b82f6'),
      })
    )
    .min(2, 'Pipeline must have at least 2 stages')
    .max(12),
});

export const createTaskSchema = z.object({
  title: z.string().trim().min(1, 'Task title is required').max(200),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  dueDate: optionalDateString,
  priority: z.enum(TASK_PRIORITIES).default('Medium'),
  status: z.enum(TASK_STATUSES).default('Pending'),
  recurring: z.enum(TASK_RECURRENCE).default('none'),
  leadId: optionalObjectId,
  assignedTo: optionalObjectId,
});

export const updateTaskSchema = createTaskSchema.partial();

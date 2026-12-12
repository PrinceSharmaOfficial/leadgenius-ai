import { z } from 'zod';
import {
  ACTION_TYPES,
  AUTOMATION_TRIGGERS,
  CONDITION_FIELDS,
  CONDITION_OPERATORS,
} from '../models/Automation';

export const automationConditionSchema = z.object({
  field: z.enum(CONDITION_FIELDS),
  operator: z.enum(CONDITION_OPERATORS),
  value: z.union([z.string().trim().min(1), z.number()]),
});

export const automationActionSchema = z.object({
  type: z.enum(ACTION_TYPES),
  config: z
    .object({
      title: z.string().trim().max(180).optional(),
      priority: z.enum(['Low', 'Medium', 'High']).optional(),
      dueInDays: z.number().int().min(0).max(90).optional(),
      message: z.string().trim().max(400).optional(),
      assigneeId: z.string().trim().optional(),
    })
    .optional()
    .default({}),
});

export const createAutomationSchema = z.object({
  name: z.string().trim().min(2, 'Automation name is required').max(140),
  description: z.string().trim().max(500).optional(),
  trigger: z.object({
    type: z.enum(AUTOMATION_TRIGGERS),
  }),
  conditions: z.array(automationConditionSchema).optional().default([]),
  actions: z.array(automationActionSchema).min(1, 'At least one action is required'),
  isActive: z.boolean().optional().default(false),
  maxRetries: z.number().int().min(0).max(5).optional().default(2),
});

export const updateAutomationSchema = createAutomationSchema.partial();

export const activateAutomationSchema = z.object({
  isActive: z.boolean(),
});

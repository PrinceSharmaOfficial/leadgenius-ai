import { z } from 'zod';
import { LEAD_PRIORITIES, LEAD_SOURCES, LEAD_STATUSES } from '../models/Lead';

const optionalObjectId = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => (v === '' ? null : v));

export const createLeadSchema = z.object({
  name: z.string().trim().min(1, 'Lead name is required').max(160),
  email: z.string().trim().email('Invalid email').optional().or(z.literal('')),
  phone: z.string().trim().max(40).optional().or(z.literal('')),
  companyName: z.string().trim().max(150).optional().or(z.literal('')),
  companyId: optionalObjectId,
  contactId: optionalObjectId,
  source: z.enum(LEAD_SOURCES).default('Website'),
  status: z.enum(LEAD_STATUSES).default('New'),
  priority: z.enum(LEAD_PRIORITIES).default('Medium'),
  estimatedValue: z.coerce.number().min(0).default(0),
  assignedTo: optionalObjectId,
  notes: z.string().trim().max(3000).optional().or(z.literal('')),
  customFields: z.record(z.string(), z.string()).optional().default({}),
});

export const updateLeadSchema = createLeadSchema.partial();

export const assignLeadSchema = z.object({
  assignedTo: z.string().trim().nullable(),
});

export const updateLeadStageSchema = z.object({
  status: z.enum(LEAD_STATUSES),
});

export const bulkLeadsSchema = z.object({
  ids: z.array(z.string().trim().min(1)).min(1, 'Select at least one lead'),
  action: z.enum(['status', 'delete']),
  status: z.enum(LEAD_STATUSES).optional(),
});

export const createActivitySchema = z.object({
  type: z.enum(['note', 'call', 'email', 'meeting']).default('note'),
  description: z.string().trim().min(1, 'Activity description is required').max(2000),
});

export const createContactSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(100),
  lastName: z.string().trim().max(100).optional().default(''),
  email: z.string().trim().email('Invalid email').optional().or(z.literal('')),
  phone: z.string().trim().max(40).optional().or(z.literal('')),
  jobTitle: z.string().trim().max(100).optional().or(z.literal('')),
  companyId: optionalObjectId,
  notes: z.string().trim().max(2000).optional().or(z.literal('')),
});

export const updateContactSchema = createContactSchema.partial();

export const createCompanySchema = z.object({
  name: z.string().trim().min(1, 'Company name is required').max(150),
  industry: z.string().trim().max(100).optional().or(z.literal('')),
  website: z.string().trim().max(255).optional().or(z.literal('')),
  size: z.string().trim().max(50).optional().or(z.literal('')),
  phone: z.string().trim().max(40).optional().or(z.literal('')),
  address: z.string().trim().max(300).optional().or(z.literal('')),
  notes: z.string().trim().max(2000).optional().or(z.literal('')),
});

export const updateCompanySchema = createCompanySchema.partial();

import { z } from 'zod';

export const inviteMemberSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  name: z.string().trim().min(2).max(120).optional(),
  role: z.enum(['Admin', 'Employee']).default('Employee'),
});

export const updateMemberRoleSchema = z.object({
  role: z.enum(['Owner', 'Admin', 'Employee']),
});

export const updateMemberStatusSchema = z.object({
  status: z.enum(['active', 'suspended']),
});

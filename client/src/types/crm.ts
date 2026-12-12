export const LEAD_STATUSES = [
  'New',
  'Contacted',
  'Qualified',
  'Proposal Sent',
  'Negotiation',
  'Converted',
  'Lost',
] as const;

export const LEAD_SOURCES = [
  'Website',
  'Referral',
  'LinkedIn',
  'Cold Outreach',
  'Paid Ads',
  'Event',
  'Other',
] as const;

export const LEAD_PRIORITIES = ['Low', 'Medium', 'High'] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];
export type LeadSource = (typeof LEAD_SOURCES)[number];
export type LeadPriority = (typeof LEAD_PRIORITIES)[number];

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Company {
  _id: string;
  name: string;
  industry?: string;
  website?: string;
  size?: string;
  phone?: string;
  address?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Contact {
  _id: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  jobTitle?: string;
  companyId?: { _id: string; name: string; industry?: string } | null;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Lead {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
  companyName?: string;
  companyId?: { _id: string; name: string } | null;
  contactId?: { _id: string; firstName: string; lastName: string; email?: string } | null;
  source: LeadSource;
  status: LeadStatus;
  priority: LeadPriority;
  estimatedValue: number;
  assignedTo?: { _id: string; name: string; email: string } | null;
  notes?: string;
  customFields?: Record<string, string>;
  lastActivityAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityItem {
  _id: string;
  entityType: 'Lead' | 'Contact' | 'Company';
  entityId: string;
  type: 'created' | 'updated' | 'status_change' | 'assigned' | 'note' | 'call' | 'email' | 'meeting';
  description: string;
  actorId?: { _id: string; name: string; email: string };
  createdAt: string;
}

export interface PipelineStageItem {
  _id: string;
  name: string;
  order: number;
  color: string;
}

export interface StageAnalyticsItem {
  stageId: string;
  name: string;
  color: string;
  order: number;
  count: number;
  totalValue: number;
  percentage: number;
}

export interface PipelinePayload {
  pipeline: {
    _id: string;
    name: string;
  };
  stages: PipelineStageItem[];
  leads: Lead[];
  analytics: {
    totalLeads: number;
    totalPipelineValue: number;
    stages: StageAnalyticsItem[];
  };
}

export const TASK_PRIORITIES = ['Low', 'Medium', 'High'] as const;
export const TASK_STATUSES = ['Pending', 'In Progress', 'Completed'] as const;
export const TASK_RECURRENCE = ['none', 'daily', 'weekly', 'monthly'] as const;

export type TaskPriority = (typeof TASK_PRIORITIES)[number];
export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskRecurrence = (typeof TASK_RECURRENCE)[number];

export interface TaskItem {
  _id: string;
  title: string;
  description?: string;
  dueDate?: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  recurring: TaskRecurrence;
  leadId?: { _id: string; name: string; status: string; companyName?: string } | null;
  assignedTo?: { _id: string; name: string; email: string } | null;
  completedAt?: string | null;
  createdAt: string;
}

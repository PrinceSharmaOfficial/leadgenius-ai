import { apiRequest } from '@/services/api';
import type {
  ActivityItem,
  Company,
  Contact,
  Lead,
  LeadPriority,
  LeadSource,
  LeadStatus,
  PaginationMeta,
  PipelinePayload,
  PipelineStageItem,
  TaskItem,
  TaskPriority,
  TaskRecurrence,
  TaskStatus,
} from '@/types/crm';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export interface LeadInput {
  name: string;
  email?: string;
  phone?: string;
  companyName?: string;
  companyId?: string | null;
  source: LeadSource;
  status: LeadStatus;
  priority: LeadPriority;
  estimatedValue: number;
  notes?: string;
  customFields?: Record<string, string>;
}

export const leadsApi = {
  list: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== 'all') {
        qs.set(k, String(v));
      }
    });
    return apiRequest<Lead[], PaginationMeta>(`/leads?${qs.toString()}`);
  },
  get: (id: string) =>
    apiRequest<{ lead: Lead; activities: ActivityItem[] }>(`/leads/${id}`),
  create: (payload: LeadInput) =>
    apiRequest<Lead>('/leads', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: Partial<LeadInput>) =>
    apiRequest<Lead>(`/leads/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  remove: (id: string) =>
    apiRequest<{ id: string }>(`/leads/${id}`, { method: 'DELETE' }),
  updateStage: (id: string, status: LeadStatus) =>
    apiRequest<Lead>(`/leads/${id}/stage`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  bulk: (payload: { ids: string[]; action: 'status' | 'delete'; status?: LeadStatus }) =>
    apiRequest<{ modifiedCount?: number; deletedCount?: number }>('/leads/bulk', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  addActivity: (
    id: string,
    payload: { type: 'note' | 'call' | 'email' | 'meeting'; description: string }
  ) =>
    apiRequest<ActivityItem>(`/leads/${id}/activities`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  exportCsvUrl: (params: Record<string, string | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v && v !== 'all') qs.set(k, v);
    });
    return `${API_BASE_URL}/leads/export?${qs.toString()}`;
  },
};

export interface ContactInput {
  firstName: string;
  lastName?: string;
  email?: string;
  phone?: string;
  jobTitle?: string;
  companyId?: string | null;
  notes?: string;
}

export const contactsApi = {
  list: (params: { q?: string; page?: number; limit?: number; companyId?: string }) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    return apiRequest<Contact[], PaginationMeta>(`/contacts?${qs.toString()}`);
  },
  get: (id: string) =>
    apiRequest<{ contact: Contact; associatedLeads: Lead[]; activities: ActivityItem[] }>(
      `/contacts/${id}`
    ),
  create: (payload: ContactInput) =>
    apiRequest<Contact>('/contacts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: Partial<ContactInput>) =>
    apiRequest<Contact>(`/contacts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  remove: (id: string) =>
    apiRequest<{ id: string }>(`/contacts/${id}`, { method: 'DELETE' }),
};

export interface CompanyInput {
  name: string;
  industry?: string;
  website?: string;
  size?: string;
  phone?: string;
  address?: string;
  notes?: string;
}

export const companiesApi = {
  list: (params: { q?: string; page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    return apiRequest<Company[], PaginationMeta>(`/companies?${qs.toString()}`);
  },
  get: (id: string) =>
    apiRequest<{ company: Company; contacts: Contact[]; leads: Lead[] }>(
      `/companies/${id}`
    ),
  create: (payload: CompanyInput) =>
    apiRequest<Company>('/companies', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: Partial<CompanyInput>) =>
    apiRequest<Company>(`/companies/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  remove: (id: string) =>
    apiRequest<{ id: string }>(`/companies/${id}`, { method: 'DELETE' }),
};

export const pipelinesApi = {
  getDefault: (params: { q?: string; priority?: string }) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.priority && params.priority !== 'all') qs.set('priority', params.priority);
    return apiRequest<PipelinePayload>(`/pipelines?${qs.toString()}`);
  },
  updateStages: (pipelineId: string, stages: Array<{ name: string; color: string }>) =>
    apiRequest<PipelineStageItem[]>(`/pipelines/${pipelineId}/stages`, {
      method: 'PUT',
      body: JSON.stringify({ stages }),
    }),
};

export interface TaskInput {
  title: string;
  description?: string;
  dueDate?: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  recurring: TaskRecurrence;
  leadId?: string | null;
}

export const tasksApi = {
  list: (params: { status?: string; priority?: string; overdue?: boolean }) => {
    const qs = new URLSearchParams();
    if (params.status && params.status !== 'all') qs.set('status', params.status);
    if (params.priority && params.priority !== 'all') qs.set('priority', params.priority);
    if (params.overdue) qs.set('overdue', 'true');
    return apiRequest<TaskItem[]>(`/tasks?${qs.toString()}`);
  },
  create: (payload: TaskInput) =>
    apiRequest<TaskItem>('/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: Partial<TaskInput>) =>
    apiRequest<TaskItem>(`/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  toggle: (id: string) =>
    apiRequest<{ task: TaskItem; nextRecurringTask: TaskItem | null }>(
      `/tasks/${id}/toggle`,
      { method: 'PATCH' }
    ),
  remove: (id: string) =>
    apiRequest<{ id: string }>(`/tasks/${id}`, { method: 'DELETE' }),
};

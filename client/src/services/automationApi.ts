import { apiRequest } from './api';

export type AutomationTriggerType =
  | 'lead.created'
  | 'lead.stage_changed'
  | 'lead.assigned'
  | 'task.overdue'
  | 'scheduled.daily';

export type ConditionField =
  | 'estimatedValue'
  | 'status'
  | 'source'
  | 'priority'
  | 'serviceInterest';

export type ConditionOperator =
  | 'gt'
  | 'lt'
  | 'gte'
  | 'lte'
  | 'equals'
  | 'not_equals'
  | 'contains';

export type AutomationActionType =
  | 'mark_high_priority'
  | 'create_task'
  | 'notify_assignee'
  | 'notify_admins'
  | 'assign_lead';

export interface AutomationCondition {
  field: ConditionField;
  operator: ConditionOperator;
  value: string | number;
}

export interface AutomationAction {
  type: AutomationActionType;
  config?: {
    title?: string;
    priority?: 'Low' | 'Medium' | 'High';
    dueInDays?: number;
    message?: string;
    assigneeId?: string;
  };
}

export interface AutomationRule {
  _id: string;
  name: string;
  description?: string;
  trigger: { type: AutomationTriggerType };
  conditions: AutomationCondition[];
  actions: AutomationAction[];
  isActive: boolean;
  maxRetries: number;
  executionCount: number;
  lastExecutedAt?: string | null;
  createdAt: string;
}

export interface AutomationExecutionLog {
  _id: string;
  automationId: string;
  triggerType: string;
  entityType: 'Lead' | 'Task' | 'Workspace';
  status: 'success' | 'failed' | 'skipped';
  attempts: number;
  actionsExecuted: string[];
  errorMessage?: string;
  executedAt: string;
}

export interface NotificationItem {
  _id: string;
  type: 'automation' | 'lead' | 'task' | 'system';
  title: string;
  message: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}

export interface ProposedWorkflow {
  name: string;
  description: string;
  trigger: { type: AutomationTriggerType };
  conditions: AutomationCondition[];
  actions: AutomationAction[];
  summary: string;
}

export const automationApi = {
  listAutomations: () => apiRequest<AutomationRule[]>('/automations'),

  createAutomation: (payload: {
    name: string;
    description?: string;
    trigger: { type: AutomationTriggerType };
    conditions: AutomationCondition[];
    actions: AutomationAction[];
    isActive?: boolean;
  }) =>
    apiRequest<AutomationRule>('/automations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  activateAutomation: (id: string, isActive: boolean) =>
    apiRequest<AutomationRule>(`/automations/${id}/activate`, {
      method: 'POST',
      body: JSON.stringify({ isActive }),
    }),

  runAutomationNow: (id: string, leadId?: string) =>
    apiRequest<AutomationExecutionLog>(`/automations/${id}/run`, {
      method: 'POST',
      body: JSON.stringify({ leadId }),
    }),

  getExecutions: (id: string) =>
    apiRequest<AutomationExecutionLog[]>(`/automations/${id}/executions`),

  deleteAutomation: (id: string) =>
    apiRequest<{ id: string }>(`/automations/${id}`, {
      method: 'DELETE',
    }),

  proposeWorkflow: (instruction: string) =>
    apiRequest<{
      proposedWorkflow: ProposedWorkflow;
      requiresApproval: boolean;
    }>('/ai/workflow-assistant', {
      method: 'POST',
      body: JSON.stringify({ instruction }),
    }),

  listNotifications: () =>
    apiRequest<{ items: NotificationItem[]; unreadCount: number }>('/notifications'),

  markNotificationRead: (id: string) =>
    apiRequest<NotificationItem>(`/notifications/${id}/read`, {
      method: 'PATCH',
      body: JSON.stringify({}),
    }),

  markAllNotificationsRead: () =>
    apiRequest<{ updatedCount: number }>('/notifications/mark-all-read', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
};

import { apiRequest } from '@/services/api';
import type { ActivityItem, TaskItem } from '@/types/crm';

export interface AnalyticsOverview {
  kpis: {
    totalLeads: number;
    newLeads: number;
    qualifiedLeads: number;
    convertedLeads: number;
    lostLeads: number;
    conversionRate: number;
    estimatedPipelineValue: number;
    convertedRevenue: number;
    pendingTasksCount: number;
    overdueTasksCount: number;
  };
  sourceBreakdown: Array<{ source: string; count: number; value: number }>;
  upcomingTasks: TaskItem[];
  recentActivities: ActivityItem[];
}

export interface ConversionAnalytics {
  total: number;
  stages: Array<{
    stage: string;
    count: number;
    value: number;
    percentage: number;
  }>;
}

export interface RevenueAnalytics {
  series: Array<{
    key: string;
    label: string;
    pipelineValue: number;
    convertedRevenue: number;
    leadsCount: number;
  }>;
}

export interface TeamAnalytics {
  team: Array<{
    userId: string;
    name: string;
    email: string;
    role: string;
    assignedLeads: number;
    convertedLeads: number;
    pipelineValue: number;
    completedTasks: number;
  }>;
}

export const analyticsApi = {
  overview: () => apiRequest<AnalyticsOverview>('/analytics/overview'),
  conversion: () => apiRequest<ConversionAnalytics>('/analytics/conversion'),
  revenue: () => apiRequest<RevenueAnalytics>('/analytics/revenue'),
  team: () => apiRequest<TeamAnalytics>('/analytics/team'),
};

import { apiRequest } from '@/services/api';

export interface AIUsageMeta {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  promptVersion: string;
  model: string;
}

export interface EmailGenerationResult {
  subject: string;
  body: string;
  callToAction: string;
  suggestedFollowUp: string;
  requiresApproval: boolean;
  usage: AIUsageMeta;
}

export interface LeadSummaryResult {
  summary: {
    customerHistory: string;
    requirements: string[];
    budget: string;
    objections: string[];
    currentSalesStage: string;
    recommendedNextAction: string;
  };
  usage: AIUsageMeta;
}

export interface LeadScoreResult {
  score: number;
  classification: 'Hot' | 'Warm' | 'Cold';
  positiveSignals: string[];
  potentialRisks: string[];
  reasons: string[];
  recommendedNextAction: string;
  methodologyNote: string;
  usage: AIUsageMeta;
}

export interface FollowUpSuggestionResult {
  followUp: {
    whenToFollowUp: string;
    suggestedMessage: string;
    recommendedAction: string;
    urgency: 'Immediate' | 'This Week' | 'Standard';
    attentionReason: string;
  };
  usage: AIUsageMeta;
}

export interface ChatMessageItem {
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface ChatResponseResult {
  answer: string;
  referencedLeads: string[];
  suggestedNextSteps: string[];
  usage: AIUsageMeta;
}

export interface ProposalGenerationResult {
  proposal: {
    title: string;
    executiveSummary: string;
    scopeOfWork: string[];
    timeline: string;
    pricingSummary: string;
    nextSteps: string[];
  };
  usage: AIUsageMeta;
}

export interface BusinessInsightsResult {
  actualData: {
    totalLeads: number;
    convertedLeads: number;
    conversionRatePercent: number;
    pipelineValue: number;
    overdueTasks: number;
  };
  aiInterpretations: {
    topPerformingSources: string[];
    pipelineBottlenecks: string[];
    overdueObservations: string;
    revenueObservations: string;
    recommendedActions: string[];
  };
  usage: AIUsageMeta;
}

export interface TenantAIUsageSummary {
  usage: {
    plan: string;
    dailyLimit: number;
    usedToday: number;
    totalRequests: number;
    totalTokens: number;
  };
  recent: Array<{
    _id: string;
    createdAt: string;
    output: BusinessInsightsResult['aiInterpretations'];
  }>;
}

export const aiApi = {
  scoreLead: (leadId: string) =>
    apiRequest<LeadScoreResult>(`/ai/lead-score/${leadId}`, { method: 'POST' }),
  suggestFollowUp: (leadId: string) =>
    apiRequest<FollowUpSuggestionResult>(`/ai/suggest-followup/${leadId}`, {
      method: 'POST',
    }),
  getChatHistory: () => apiRequest<ChatMessageItem[]>('/ai/chat'),
  sendChat: (message: string) =>
    apiRequest<ChatResponseResult>('/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),
  generateEmail: (payload: {
    leadId?: string;
    customerName: string;
    interestedService: string;
    budget?: string;
    previousInteractions?: string;
    objective: string;
    tone: 'Professional' | 'Friendly' | 'Concise' | 'Consultative';
  }) =>
    apiRequest<EmailGenerationResult>('/ai/generate-email', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  summarizeLead: (leadId: string) =>
    apiRequest<LeadSummaryResult>(`/ai/summarize/${leadId}`, {
      method: 'POST',
    }),
  generateProposal: (payload: {
    leadId?: string;
    clientName: string;
    companyName?: string;
    projectScope: string;
    budget?: string;
    timeline?: string;
  }) =>
    apiRequest<ProposalGenerationResult>('/ai/generate-proposal', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getInsights: () => apiRequest<TenantAIUsageSummary>('/ai/insights'),
  generateInsights: () =>
    apiRequest<BusinessInsightsResult>('/ai/insights', { method: 'POST' }),
};

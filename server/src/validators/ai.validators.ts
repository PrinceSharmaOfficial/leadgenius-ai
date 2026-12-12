import { z } from 'zod';

export const generateEmailInputSchema = z.object({
  leadId: z.string().trim().optional(),
  customerName: z.string().trim().min(1, 'Customer name is required').max(120),
  interestedService: z.string().trim().min(1, 'Interested service is required').max(200),
  budget: z.string().trim().max(80).optional().default('Not specified'),
  previousInteractions: z.string().trim().max(1500).optional().default('None'),
  objective: z.string().trim().min(1, 'Communication objective is required').max(300),
  tone: z.enum(['Professional', 'Friendly', 'Concise', 'Consultative']).default('Professional'),
});

export const generateProposalInputSchema = z.object({
  leadId: z.string().trim().optional(),
  clientName: z.string().trim().min(1, 'Client name is required').max(150),
  companyName: z.string().trim().max(150).optional().default(''),
  projectScope: z.string().trim().min(1, 'Project scope is required').max(1500),
  budget: z.string().trim().max(80).optional().default('To be finalized'),
  timeline: z.string().trim().max(120).optional().default('4-6 weeks'),
});

export const aiChatInputSchema = z.object({
  message: z.string().trim().min(1, 'Message is required').max(1000),
});

// Structured AI output schemas
export const emailOutputSchema = z.object({
  subject: z.string().min(1),
  body: z.string().min(1),
  callToAction: z.string().min(1),
  suggestedFollowUp: z.string().min(1),
});

export const summaryOutputSchema = z.object({
  customerHistory: z.string().min(1),
  requirements: z.array(z.string()).default([]),
  budget: z.string().default('Not specified'),
  objections: z.array(z.string()).default([]),
  currentSalesStage: z.string().min(1),
  recommendedNextAction: z.string().min(1),
});

export const proposalOutputSchema = z.object({
  title: z.string().min(1),
  executiveSummary: z.string().min(1),
  scopeOfWork: z.array(z.string()).min(1),
  timeline: z.string().min(1),
  pricingSummary: z.string().min(1),
  nextSteps: z.array(z.string()).min(1),
});

export const insightsOutputSchema = z.object({
  topPerformingSources: z.array(z.string()).default([]),
  pipelineBottlenecks: z.array(z.string()).default([]),
  overdueObservations: z.string().min(1),
  revenueObservations: z.string().min(1),
  recommendedActions: z.array(z.string()).min(1),
});

export const leadScoreOutputSchema = z.object({
  score: z.number().min(0).max(100),
  classification: z.enum(['Hot', 'Warm', 'Cold']),
  positiveSignals: z.array(z.string()).default([]),
  potentialRisks: z.array(z.string()).default([]),
  reasons: z.array(z.string()).min(1),
  recommendedNextAction: z.string().min(1),
});

export const followUpOutputSchema = z.object({
  whenToFollowUp: z.string().min(1),
  suggestedMessage: z.string().min(1),
  recommendedAction: z.string().min(1),
  urgency: z.enum(['Immediate', 'This Week', 'Standard']),
  attentionReason: z.string().min(1),
});

export const aiChatOutputSchema = z.object({
  answer: z.string().min(1),
  referencedLeads: z.array(z.string()).default([]),
  suggestedNextSteps: z.array(z.string()).default([]),
});

export const workflowAssistantInputSchema = z.object({
  instruction: z.string().trim().min(5, 'Describe the workflow you want to build').max(800),
});

export const workflowAssistantOutputSchema = z.object({
  name: z.string().min(2).max(140),
  description: z.string().min(2).max(500),
  trigger: z.object({
    type: z.enum([
      'lead.created',
      'lead.stage_changed',
      'lead.assigned',
      'task.overdue',
      'scheduled.daily',
    ]),
  }),
  conditions: z
    .array(
      z.object({
        field: z.enum(['estimatedValue', 'status', 'source', 'priority', 'serviceInterest']),
        operator: z.enum(['gt', 'lt', 'gte', 'lte', 'equals', 'not_equals', 'contains']),
        value: z.union([z.string().min(1), z.number()]),
      })
    )
    .default([]),
  actions: z
    .array(
      z.object({
        type: z.enum([
          'mark_high_priority',
          'create_task',
          'notify_assignee',
          'notify_admins',
        ]),
        config: z
          .object({
            title: z.string().optional(),
            priority: z.enum(['Low', 'Medium', 'High']).optional(),
            dueInDays: z.number().int().min(0).max(90).optional(),
            message: z.string().optional(),
          })
          .optional()
          .default({}),
      })
    )
    .min(1),
  summary: z.string().min(1),
});

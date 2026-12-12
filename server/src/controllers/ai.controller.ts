import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Activity } from '../models/Activity';
import { AIInsight } from '../models/AIInsight';
import { Conversation } from '../models/Conversation';
import { Lead } from '../models/Lead';
import { Task } from '../models/Task';
import { Workspace } from '../models/Workspace';
import {
  getTenantAIUsage,
  runStructuredAI,
  sanitizeForPrompt,
} from '../services/ai.service';
import { AppError, sendSuccess } from '../utils/apiResponse';
import {
  aiChatOutputSchema,
  emailOutputSchema,
  followUpOutputSchema,
  insightsOutputSchema,
  leadScoreOutputSchema,
  proposalOutputSchema,
  summaryOutputSchema,
  workflowAssistantOutputSchema,
} from '../validators/ai.validators';

export async function generateEmail(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const userId = req.user!.userId;
    const {
      leadId,
      customerName,
      interestedService,
      budget,
      previousInteractions,
      objective,
      tone,
    } = req.body;

    let validLeadObjectId: mongoose.Types.ObjectId | undefined;
    if (leadId) {
      if (!mongoose.Types.ObjectId.isValid(leadId)) {
        return next(new AppError('Invalid lead ID', 400, 'INVALID_ID'));
      }
      const lead = await Lead.findOne({ _id: leadId, tenantId, deletedAt: null });
      if (!lead) {
        return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));
      }
      validLeadObjectId = lead._id;
    }

    const prompt = `Generate a personalized sales email based on this CRM context:
<crm_data>
Customer Name: ${sanitizeForPrompt(customerName, 120)}
Interested Service: ${sanitizeForPrompt(interestedService, 200)}
Budget: ${sanitizeForPrompt(budget, 80)}
Previous Interactions: ${sanitizeForPrompt(previousInteractions, 1000)}
Communication Objective: ${sanitizeForPrompt(objective, 300)}
Selected Tone: ${sanitizeForPrompt(tone, 40)}
</crm_data>

Return JSON with exact keys:
{
  "subject": "string",
  "body": "string",
  "callToAction": "string",
  "suggestedFollowUp": "string"
}`;

    const { result, usage } = await runStructuredAI({
      tenantId,
      userId,
      feature: 'email',
      systemInstruction:
        'You are an expert B2B sales copywriter. Write clear, high-converting, honest sales emails.',
      prompt,
      schema: emailOutputSchema,
      entityType: validLeadObjectId ? 'Lead' : 'Workspace',
      entityId: validLeadObjectId ?? tenantId,
    });

    sendSuccess(
      res,
      {
        ...result,
        requiresApproval: true,
        usage,
      },
      'Email draft generated (awaiting user approval)'
    );
  } catch (error) {
    next(error);
  }
}

export async function summarizeLead(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const userId = req.user!.userId;
    const id = String(req.params.id || '');

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid lead ID', 400, 'INVALID_ID'));
    }

    const lead = await Lead.findOne({ _id: id, tenantId, deletedAt: null });
    if (!lead) {
      return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));
    }

    const activities = await Activity.find({
      tenantId,
      entityType: 'Lead',
      entityId: lead._id,
    })
      .sort({ createdAt: -1 })
      .limit(20);

    const activityLines = activities
      .map((a) => `[${a.type}] ${a.description} (${a.createdAt.toISOString()})`)
      .join('\n');

    const prompt = `Summarize this CRM customer/lead record and interaction history:
<crm_data>
Lead Name: ${sanitizeForPrompt(lead.name, 160)}
Company: ${sanitizeForPrompt(lead.companyName || 'Not specified', 150)}
Source: ${sanitizeForPrompt(lead.source, 50)}
Current Status: ${sanitizeForPrompt(lead.status, 50)}
Priority: ${sanitizeForPrompt(lead.priority, 20)}
Estimated Value: INR ${lead.estimatedValue || 0}
Notes: ${sanitizeForPrompt(lead.notes || 'None', 1200)}
Activities:
${sanitizeForPrompt(activityLines || 'No activities logged yet', 1500)}
</crm_data>

Return JSON with exact keys:
{
  "customerHistory": "string",
  "requirements": ["string"],
  "budget": "string",
  "objections": ["string"],
  "currentSalesStage": "string",
  "recommendedNextAction": "string"
}`;

    const { result, usage } = await runStructuredAI({
      tenantId,
      userId,
      feature: 'summary',
      systemInstruction:
        'You are a CRM customer intelligence analyst. Summarize only facts present in the CRM data.',
      prompt,
      schema: summaryOutputSchema,
      entityType: 'Lead',
      entityId: lead._id,
    });

    sendSuccess(res, { summary: result, usage }, 'Customer summary generated');
  } catch (error) {
    next(error);
  }
}

export async function scoreLead(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const userId = req.user!.userId;
    const id = String(req.params.id || '');

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid lead ID', 400, 'INVALID_ID'));
    }

    const lead = await Lead.findOne({ _id: id, tenantId, deletedAt: null });
    if (!lead) {
      return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));
    }

    const [activities, openTasks] = await Promise.all([
      Activity.find({ tenantId, entityType: 'Lead', entityId: lead._id })
        .sort({ createdAt: -1 })
        .limit(15),
      Task.countDocuments({
        tenantId,
        leadId: lead._id,
        deletedAt: null,
        status: { $ne: 'Completed' },
      }),
    ]);

    const observableSignals = {
      hasEmail: Boolean(lead.email),
      hasPhone: Boolean(lead.phone),
      hasCompany: Boolean(lead.companyName || lead.companyId),
      estimatedValue: lead.estimatedValue || 0,
      source: lead.source,
      status: lead.status,
      priority: lead.priority,
      activityCount: activities.length,
      openTasks,
      daysSinceLastActivity: Math.max(
        0,
        Math.floor(
          (Date.now() - new Date(lead.lastActivityAt).getTime()) / (1000 * 60 * 60 * 24)
        )
      ),
    };

    const prompt = `Evaluate this lead using a transparent heuristic CRM signal framework (0-100 score; Hot >= 70, Warm 40-69, Cold < 40). Do NOT claim this score is a statistically validated conversion probability.
<crm_data>
Lead Name: ${sanitizeForPrompt(lead.name, 160)}
Observable Signals: ${sanitizeForPrompt(observableSignals, 1000)}
Notes: ${sanitizeForPrompt(lead.notes || 'None', 1000)}
Recent Activities: ${sanitizeForPrompt(
      activities.map((a) => `${a.type}: ${a.description}`).join(' | '),
      1000
    )}
</crm_data>

Return JSON with exact keys:
{
  "score": 0,
  "classification": "Hot" | "Warm" | "Cold",
  "positiveSignals": ["string"],
  "potentialRisks": ["string"],
  "reasons": ["string"],
  "recommendedNextAction": "string"
}`;

    const { result, usage } = await runStructuredAI({
      tenantId,
      userId,
      feature: 'lead_score',
      systemInstruction:
        'You are a CRM lead qualification analyst. Score leads transparently from observable CRM signals.',
      prompt,
      schema: leadScoreOutputSchema,
      entityType: 'Lead',
      entityId: lead._id,
    });

    sendSuccess(
      res,
      {
        ...result,
        observableSignals,
        methodologyNote:
          'Heuristic qualification score based on observable CRM signals (not a statistical probability).',
        usage,
      },
      'Lead qualification score generated'
    );
  } catch (error) {
    next(error);
  }
}

export async function suggestFollowUp(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const userId = req.user!.userId;
    const id = String(req.params.id || '');

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid lead ID', 400, 'INVALID_ID'));
    }

    const lead = await Lead.findOne({ _id: id, tenantId, deletedAt: null });
    if (!lead) {
      return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));
    }

    const activities = await Activity.find({
      tenantId,
      entityType: 'Lead',
      entityId: lead._id,
    })
      .sort({ createdAt: -1 })
      .limit(10);

    const prompt = `Suggest the best next follow-up for this lead based on their status and activity history:
<crm_data>
Lead Name: ${sanitizeForPrompt(lead.name, 160)}
Status: ${sanitizeForPrompt(lead.status, 50)}
Priority: ${sanitizeForPrompt(lead.priority, 20)}
Estimated Value: INR ${lead.estimatedValue || 0}
Last Activity At: ${lead.lastActivityAt.toISOString()}
Notes: ${sanitizeForPrompt(lead.notes || 'None', 800)}
Activities: ${sanitizeForPrompt(
      activities.map((a) => `[${a.type}] ${a.description}`).join('\n') || 'None',
      1000
    )}
</crm_data>

Return JSON with exact keys:
{
  "whenToFollowUp": "string",
  "suggestedMessage": "string",
  "recommendedAction": "string",
  "urgency": "Immediate" | "This Week" | "Standard",
  "attentionReason": "string"
}`;

    const { result, usage } = await runStructuredAI({
      tenantId,
      userId,
      feature: 'followup',
      systemInstruction:
        'You are a proactive sales coach. Recommend concrete, timely follow-up actions.',
      prompt,
      schema: followUpOutputSchema,
      entityType: 'Lead',
      entityId: lead._id,
    });

    sendSuccess(res, { followUp: result, usage }, 'Follow-up suggestion generated');
  } catch (error) {
    next(error);
  }
}

export async function getChatHistory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const userId = req.user!.userId;

    const convo = await Conversation.findOne({ tenantId, userId });
    sendSuccess(res, convo?.messages ?? [], 'Chat history retrieved');
  } catch (error) {
    next(error);
  }
}

export async function salesAssistantChat(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const userId = req.user!.userId;
    const { message } = req.body as { message: string };

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [leads, staleLeads, pendingTasks, recentActivities] = await Promise.all([
      Lead.find({ tenantId, deletedAt: null })
        .sort({ priority: 1, estimatedValue: -1 })
        .limit(20)
        .select('name companyName status priority estimatedValue source lastActivityAt'),
      Lead.find({
        tenantId,
        deletedAt: null,
        status: { $nin: ['Converted', 'Lost'] },
        lastActivityAt: { $lt: sevenDaysAgo },
      })
        .limit(10)
        .select('name status estimatedValue lastActivityAt'),
      Task.find({ tenantId, deletedAt: null, status: { $ne: 'Completed' } })
        .sort({ dueDate: 1 })
        .limit(10)
        .select('title priority dueDate status'),
      Activity.find({ tenantId })
        .sort({ createdAt: -1 })
        .limit(10)
        .select('type description createdAt'),
    ]);

    const workspaceContext = {
      totalActiveLeadsSampled: leads.length,
      leads: leads.map((l) => ({
        name: l.name,
        company: l.companyName,
        status: l.status,
        priority: l.priority,
        value: l.estimatedValue,
        lastActivityAt: l.lastActivityAt,
      })),
      staleLeadsCount: staleLeads.length,
      staleLeads: staleLeads.map((l) => ({
        name: l.name,
        status: l.status,
        value: l.estimatedValue,
      })),
      pendingTasks: pendingTasks.map((t) => ({
        title: t.title,
        priority: t.priority,
        dueDate: t.dueDate,
      })),
      recentActivities: recentActivities.map((a) => ({
        type: a.type,
        description: a.description,
      })),
    };

    const prompt = `Answer the user's CRM question using ONLY the verified workspace data below.
User Question: ${sanitizeForPrompt(message, 1000)}

<crm_data>
${sanitizeForPrompt(workspaceContext, 3500)}
</crm_data>

Return JSON with exact keys:
{
  "answer": "string",
  "referencedLeads": ["string"],
  "suggestedNextSteps": ["string"]
}`;

    const { result, usage } = await runStructuredAI({
      tenantId,
      userId,
      feature: 'chat',
      systemInstruction:
        'You are LeadGenius AI Sales Assistant. Answer concisely using only the workspace records provided.',
      prompt,
      schema: aiChatOutputSchema,
      entityType: 'Workspace',
      entityId: tenantId,
    });

    await Conversation.findOneAndUpdate(
      { tenantId, userId },
      {
        $push: {
          messages: {
            $each: [
              { role: 'user', content: message, createdAt: new Date() },
              { role: 'assistant', content: result.answer, createdAt: new Date() },
            ],
            $slice: -40,
          },
        },
      },
      { upsert: true, new: true }
    );

    sendSuccess(res, { ...result, usage }, 'Assistant response generated');
  } catch (error) {
    next(error);
  }
}

export async function generateProposal(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const userId = req.user!.userId;
    const { leadId, clientName, companyName, projectScope, budget, timeline } = req.body;

    let validLeadObjectId: mongoose.Types.ObjectId | undefined;
    if (leadId) {
      if (!mongoose.Types.ObjectId.isValid(leadId)) {
        return next(new AppError('Invalid lead ID', 400, 'INVALID_ID'));
      }
      const lead = await Lead.findOne({ _id: leadId, tenantId, deletedAt: null });
      if (!lead) {
        return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));
      }
      validLeadObjectId = lead._id;
    }

    const workspace = await Workspace.findById(tenantId).select('name');

    const prompt = `Create a structured client proposal from this business context:
<crm_data>
Agency / Sender: ${sanitizeForPrompt(workspace?.name || 'LeadGenius Partner', 120)}
Client Name: ${sanitizeForPrompt(clientName, 150)}
Client Company: ${sanitizeForPrompt(companyName || 'Not specified', 150)}
Project Scope: ${sanitizeForPrompt(projectScope, 1500)}
Budget: ${sanitizeForPrompt(budget, 80)}
Timeline: ${sanitizeForPrompt(timeline, 120)}
</crm_data>

Return JSON with exact keys:
{
  "title": "string",
  "executiveSummary": "string",
  "scopeOfWork": ["string"],
  "timeline": "string",
  "pricingSummary": "string",
  "nextSteps": ["string"]
}`;

    const { result, usage } = await runStructuredAI({
      tenantId,
      userId,
      feature: 'proposal',
      systemInstruction:
        'You are a senior solutions consultant drafting clear, practical commercial proposals.',
      prompt,
      schema: proposalOutputSchema,
      entityType: validLeadObjectId ? 'Lead' : 'Workspace',
      entityId: validLeadObjectId ?? tenantId,
    });

    sendSuccess(res, { proposal: result, usage }, 'Proposal generated');
  } catch (error) {
    next(error);
  }
}

export async function getInsights(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const [usage, recent] = await Promise.all([
      getTenantAIUsage(tenantId),
      AIInsight.find({ tenantId, feature: 'insights' })
        .sort({ createdAt: -1 })
        .limit(5),
    ]);

    sendSuccess(res, { usage, recent }, 'AI insights & usage retrieved');
  } catch (error) {
    next(error);
  }
}

export async function generateBusinessInsights(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const userId = req.user!.userId;
    const now = new Date();

    const [leads, overdueTasks] = await Promise.all([
      Lead.find({ tenantId, deletedAt: null }).select('status source estimatedValue'),
      Task.countDocuments({
        tenantId,
        deletedAt: null,
        status: { $ne: 'Completed' },
        dueDate: { $lt: now, $ne: null },
      }),
    ]);

    const totalLeads = leads.length;
    const convertedLeads = leads.filter((l) => l.status === 'Converted').length;
    const pipelineValue = leads
      .filter((l) => l.status !== 'Lost')
      .reduce((sum, l) => sum + (l.estimatedValue || 0), 0);

    const bySource: Record<string, { total: number; converted: number; value: number }> = {};
    const byStage: Record<string, number> = {};

    for (const l of leads) {
      byStage[l.status] = (byStage[l.status] || 0) + 1;
      const src = bySource[l.source] || { total: 0, converted: 0, value: 0 };
      src.total += 1;
      if (l.status === 'Converted') src.converted += 1;
      src.value += l.estimatedValue || 0;
      bySource[l.source] = src;
    }

    const actualData = {
      totalLeads,
      convertedLeads,
      conversionRatePercent:
        totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 1000) / 10 : 0,
      pipelineValue,
      overdueTasks,
      bySource,
      byStage,
    };

    const prompt = `Analyze these real CRM workspace analytics and provide actionable business insights:
<crm_data>
${sanitizeForPrompt(actualData, 2000)}
</crm_data>

Return JSON with exact keys:
{
  "topPerformingSources": ["string"],
  "pipelineBottlenecks": ["string"],
  "overdueObservations": "string",
  "revenueObservations": "string",
  "recommendedActions": ["string"]
}`;

    const { result, usage } = await runStructuredAI({
      tenantId,
      userId,
      feature: 'insights',
      systemInstruction:
        'You are a revenue operations analyst. Ground every observation strictly in the provided metrics.',
      prompt,
      schema: insightsOutputSchema,
      entityType: 'Workspace',
      entityId: tenantId,
    });

    sendSuccess(
      res,
      {
        actualData,
        aiInterpretations: result,
        usage,
      },
      'Business insights generated'
    );
  } catch (error) {
    next(error);
  }
}

export async function workflowAssistant(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = req.workspace!.tenantId;
    const userId = req.user!.userId;
    const { instruction } = req.body as { instruction: string };

    const prompt = `Convert this natural-language CRM automation instruction into a validated workflow configuration:
<crm_data>
Instruction: ${sanitizeForPrompt(instruction, 800)}
</crm_data>

Allowed trigger.type values: "lead.created", "lead.stage_changed", "lead.assigned", "task.overdue", "scheduled.daily"
Allowed condition fields: "estimatedValue", "status", "source", "priority", "serviceInterest"
Allowed condition operators: "gt", "lt", "gte", "lte", "equals", "not_equals", "contains"
Allowed action types: "mark_high_priority", "create_task", "notify_assignee", "notify_admins"

Return JSON with exact keys:
{
  "name": "string",
  "description": "string",
  "trigger": { "type": "lead.created" },
  "conditions": [{ "field": "estimatedValue", "operator": "gt", "value": 25000 }],
  "actions": [{ "type": "mark_high_priority", "config": { "title": "optional", "priority": "High", "dueInDays": 1, "message": "optional" } }],
  "summary": "string"
}`;

    const { result, usage } = await runStructuredAI({
      tenantId,
      userId,
      feature: 'workflow',
      systemInstruction:
        'You are a CRM workflow architect. Convert user automation requests into strict, minimal, validated workflow rules.',
      prompt,
      schema: workflowAssistantOutputSchema,
      entityType: 'Workspace',
      entityId: tenantId,
    });

    sendSuccess(
      res,
      {
        proposedWorkflow: result,
        requiresApproval: true,
        usage,
      },
      'Proposed workflow generated. Review and approve before activation.'
    );
  } catch (error) {
    next(error);
  }
}

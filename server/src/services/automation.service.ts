import mongoose from 'mongoose';
import { Activity } from '../models/Activity';
import {
  Automation,
  AutomationTriggerType,
  IAutomation,
  IAutomationAction,
  IAutomationCondition,
} from '../models/Automation';
import { AutomationExecution } from '../models/AutomationExecution';
import { ILead, Lead } from '../models/Lead';
import { Membership } from '../models/Membership';
import { Notification, NotificationType } from '../models/Notification';
import { Task } from '../models/Task';

export async function createNotification(params: {
  tenantId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId | string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  metadata?: Record<string, unknown>;
}) {
  return Notification.create({
    tenantId: params.tenantId,
    userId: params.userId,
    type: params.type,
    title: params.title,
    message: params.message,
    link: params.link,
    metadata: params.metadata ?? {},
  });
}

export function evaluateCondition(lead: Partial<ILead>, condition: IAutomationCondition): boolean {
  const rawField = (lead as Record<string, unknown>)[condition.field];
  if (rawField === undefined || rawField === null) {
    return false;
  }

  if (condition.field === 'estimatedValue') {
    const left = Number(rawField);
    const right = Number(condition.value);
    if (Number.isNaN(left) || Number.isNaN(right)) return false;

    switch (condition.operator) {
      case 'gt':
        return left > right;
      case 'lt':
        return left < right;
      case 'gte':
        return left >= right;
      case 'lte':
        return left <= right;
      case 'equals':
        return left === right;
      case 'not_equals':
        return left !== right;
      default:
        return false;
    }
  }

  const leftStr = String(rawField).toLowerCase();
  const rightStr = String(condition.value).toLowerCase();

  switch (condition.operator) {
    case 'equals':
      return leftStr === rightStr;
    case 'not_equals':
      return leftStr !== rightStr;
    case 'contains':
      return leftStr.includes(rightStr);
    default:
      return false;
  }
}

export function evaluateAllConditions(
  lead: Partial<ILead> | null,
  conditions: IAutomationCondition[]
): boolean {
  if (!conditions || conditions.length === 0) return true;
  if (!lead) return false;
  return conditions.every((cond) => evaluateCondition(lead, cond));
}

async function runSingleAction(params: {
  action: IAutomationAction;
  automation: IAutomation;
  tenantId: mongoose.Types.ObjectId;
  lead: ILead | null;
  actorId: string;
}): Promise<string> {
  const { action, automation, tenantId, lead, actorId } = params;

  switch (action.type) {
    case 'mark_high_priority': {
      if (!lead) return 'mark_high_priority:skipped(no_lead)';
      if (lead.priority !== 'High') {
        lead.priority = 'High';
        lead.lastActivityAt = new Date();
        await lead.save();
        await Activity.create({
          tenantId,
          entityType: 'Lead',
          entityId: lead._id,
          type: 'updated',
          description: `Automation "${automation.name}" marked lead as High priority`,
          actorId,
        });
      }
      return 'mark_high_priority';
    }

    case 'create_task': {
      const dueInDays = action.config?.dueInDays ?? 1;
      const dueDate = new Date(Date.now() + dueInDays * 24 * 60 * 60 * 1000);
      const taskTitle =
        action.config?.title ||
        (lead ? `Follow up with ${lead.name}` : `Automation task: ${automation.name}`);
      const assignee =
        (action.config?.assigneeId && mongoose.Types.ObjectId.isValid(action.config.assigneeId)
          ? action.config.assigneeId
          : null) ||
        lead?.assignedTo ||
        actorId;

      await Task.create({
        tenantId,
        title: taskTitle,
        description:
          action.config?.message ||
          `Auto-created by workflow "${automation.name}"`,
        priority: action.config?.priority || 'High',
        status: 'Pending',
        dueDate,
        leadId: lead?._id ?? null,
        assignedTo: assignee,
        createdBy: actorId,
      });

      if (lead) {
        await Activity.create({
          tenantId,
          entityType: 'Lead',
          entityId: lead._id,
          type: 'updated',
          description: `Automation "${automation.name}" created task: ${taskTitle}`,
          actorId,
        });
      }
      return `create_task:${taskTitle}`;
    }

    case 'notify_assignee': {
      const targetUserId = lead?.assignedTo || lead?.createdBy || actorId;
      const msg =
        action.config?.message ||
        (lead
          ? `Workflow "${automation.name}" triggered for ${lead.name} (${lead.status})`
          : `Workflow "${automation.name}" executed`);

      await createNotification({
        tenantId,
        userId: targetUserId,
        type: 'automation',
        title: `Automation: ${automation.name}`,
        message: msg,
        link: lead ? '/leads' : '/automations',
        metadata: { automationId: automation._id.toString(), leadId: lead?._id.toString() },
      });
      return 'notify_assignee';
    }

    case 'notify_admins': {
      const adminMembers = await Membership.find({
        tenantId,
        status: 'active',
        role: { $in: ['Owner', 'Admin'] },
      }).select('userId');

      const msg =
        action.config?.message ||
        (lead
          ? `Workflow "${automation.name}" triggered for lead ${lead.name}`
          : `Workflow "${automation.name}" executed`);

      await Promise.all(
        adminMembers.map((m) =>
          createNotification({
            tenantId,
            userId: m.userId,
            type: 'automation',
            title: `Automation: ${automation.name}`,
            message: msg,
            link: lead ? '/leads' : '/automations',
            metadata: { automationId: automation._id.toString(), leadId: lead?._id.toString() },
          })
        )
      );
      return `notify_admins(${adminMembers.length})`;
    }

    case 'assign_lead': {
      if (!lead) return 'assign_lead:skipped(no_lead)';
      const candidateId = action.config?.assigneeId;
      if (!candidateId || !mongoose.Types.ObjectId.isValid(candidateId)) {
        throw new Error('assign_lead requires a valid assigneeId');
      }
      const member = await Membership.findOne({
        tenantId,
        userId: candidateId,
        status: 'active',
      });
      if (!member) {
        throw new Error('Target assignee is not an active workspace member');
      }
      lead.assignedTo = new mongoose.Types.ObjectId(candidateId);
      lead.lastActivityAt = new Date();
      await lead.save();
      await Activity.create({
        tenantId,
        entityType: 'Lead',
        entityId: lead._id,
        type: 'assigned',
        description: `Automation "${automation.name}" assigned lead`,
        actorId,
      });
      return 'assign_lead';
    }

    default:
      return 'unknown_action';
  }
}

export async function executeAutomationRule(params: {
  automation: IAutomation;
  tenantId: mongoose.Types.ObjectId;
  lead: ILead | null;
  actorId: string;
}) {
  const { automation, tenantId, lead, actorId } = params;

  const matched = evaluateAllConditions(lead, automation.conditions);
  if (!matched) {
    return AutomationExecution.create({
      tenantId,
      automationId: automation._id,
      triggerType: automation.trigger.type,
      entityType: lead ? 'Lead' : 'Workspace',
      entityId: lead?._id ?? null,
      status: 'skipped',
      attempts: 1,
      actionsExecuted: [],
      executedAt: new Date(),
    });
  }

  const maxAttempts = Math.max(1, (automation.maxRetries ?? 2) + 1);
  let attempts = 0;
  let lastError: string | undefined;
  let actionsExecuted: string[] = [];

  while (attempts < maxAttempts) {
    attempts += 1;
    try {
      actionsExecuted = [];
      for (const action of automation.actions) {
        const res = await runSingleAction({
          action,
          automation,
          tenantId,
          lead,
          actorId,
        });
        actionsExecuted.push(res);
      }

      automation.executionCount = (automation.executionCount || 0) + 1;
      automation.lastExecutedAt = new Date();
      await automation.save();

      return AutomationExecution.create({
        tenantId,
        automationId: automation._id,
        triggerType: automation.trigger.type,
        entityType: lead ? 'Lead' : 'Workspace',
        entityId: lead?._id ?? null,
        status: 'success',
        attempts,
        actionsExecuted,
        executedAt: new Date(),
      });
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Automation execution failed';
    }
  }

  return AutomationExecution.create({
    tenantId,
    automationId: automation._id,
    triggerType: automation.trigger.type,
    entityType: lead ? 'Lead' : 'Workspace',
    entityId: lead?._id ?? null,
    status: 'failed',
    attempts,
    actionsExecuted,
    errorMessage: lastError,
    executedAt: new Date(),
  });
}

export async function dispatchAutomationTrigger(params: {
  tenantId: mongoose.Types.ObjectId;
  triggerType: AutomationTriggerType;
  lead?: ILead | null;
  actorId: string;
}): Promise<void> {
  try {
    const automations = await Automation.find({
      tenantId: params.tenantId,
      deletedAt: null,
      isActive: true,
      'trigger.type': params.triggerType,
    });

    if (automations.length === 0) return;

    const targetLead =
      params.lead ??
      (await Lead.findOne({ tenantId: params.tenantId, deletedAt: null }).sort({ createdAt: -1 }));

    for (const automation of automations) {
      await executeAutomationRule({
        automation,
        tenantId: params.tenantId,
        lead: targetLead,
        actorId: params.actorId,
      });
    }
  } catch (error) {
    // Automation dispatch should never break primary CRM mutations
    console.error('Automation dispatch error:', error);
  }
}

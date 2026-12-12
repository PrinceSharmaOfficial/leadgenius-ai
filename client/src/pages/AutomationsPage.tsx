import {
  CheckCircle2,
  History,
  Pause,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Workflow,
  Zap,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  EmptyState,
  Input,
  Label,
  Skeleton,
  useToast,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/services/api';
import {
  AutomationAction,
  AutomationActionType,
  automationApi,
  AutomationCondition,
  AutomationExecutionLog,
  AutomationRule,
  AutomationTriggerType,
  ConditionField,
  ConditionOperator,
  ProposedWorkflow,
} from '@/services/automationApi';

const TRIGGER_LABELS: Record<AutomationTriggerType, string> = {
  'lead.created': 'When Lead Created',
  'lead.stage_changed': 'When Lead Stage Changes',
  'lead.assigned': 'When Lead Assigned',
  'task.overdue': 'When Task Overdue',
  'scheduled.daily': 'Daily Scheduled Check',
};

const ACTION_LABELS: Record<AutomationActionType, string> = {
  mark_high_priority: 'Mark High Priority',
  create_task: 'Create Follow-up Task',
  notify_assignee: 'Notify Assignee',
  notify_admins: 'Notify Workspace Admins',
  assign_lead: 'Assign Lead',
};

const WORKFLOW_EXAMPLES = [
  'When a new lead arrives with estimated value over 25000, mark as high priority and notify admins.',
  'When a new website development lead arrives, notify the assigned employee and create a follow-up task.',
  'When a lead stage changes to Proposal Sent, create a follow-up task due in 2 days.',
];

export function AutomationsPage() {
  const { activeWorkspace } = useAuth();
  const { toast } = useToast();
  const isAdminOrOwner =
    activeWorkspace?.role === 'Owner' || activeWorkspace?.role === 'Admin';

  const [automations, setAutomations] = useState<AutomationRule[]>([]);
  const [loading, setLoading] = useState(true);

  // AI Workflow Assistant state
  const [instruction, setInstruction] = useState('');
  const [proposing, setProposing] = useState(false);
  const [proposed, setProposed] = useState<ProposedWorkflow | null>(null);
  const [savingProposed, setSavingProposed] = useState(false);

  // Manual Rule Modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [ruleName, setRuleName] = useState('');
  const [ruleDescription, setRuleDescription] = useState('');
  const [triggerType, setTriggerType] = useState<AutomationTriggerType>('lead.created');
  const [condField, setCondField] = useState<ConditionField>('estimatedValue');
  const [condOp, setCondOp] = useState<ConditionOperator>('gt');
  const [condVal, setCondVal] = useState('25000');
  const [useCondition, setUseCondition] = useState(true);
  const [actionType, setActionType] = useState<AutomationActionType>('mark_high_priority');
  const [actionTaskTitle, setActionTaskTitle] = useState('Follow up with high-value lead');
  const [actionMessage, setActionMessage] = useState('');
  const [creatingRule, setCreatingRule] = useState(false);

  // Execution History Modal
  const [historyRule, setHistoryRule] = useState<AutomationRule | null>(null);
  const [executions, setExecutions] = useState<AutomationExecutionLog[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadAutomations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await automationApi.listAutomations();
      setAutomations(res.data);
    } catch (error) {
      toast({
        title: 'Failed to load automations',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAutomations();
  }, [loadAutomations, activeWorkspace?.id]);

  const handleProposeWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (instruction.trim().length < 5) return;
    setProposing(true);
    try {
      const res = await automationApi.proposeWorkflow(instruction.trim());
      setProposed(res.data.proposedWorkflow);
    } catch (error) {
      toast({
        title: 'Workflow Assistant failed',
        description: error instanceof ApiError ? error.message : 'Unable to parse workflow.',
        variant: 'error',
      });
    } finally {
      setProposing(false);
    }
  };

  const handleApproveProposed = async (activateImmediately: boolean) => {
    if (!proposed) return;
    setSavingProposed(true);
    try {
      const created = await automationApi.createAutomation({
        name: proposed.name,
        description: proposed.description,
        trigger: proposed.trigger,
        conditions: proposed.conditions,
        actions: proposed.actions,
        isActive: activateImmediately && isAdminOrOwner,
      });
      setAutomations((prev) => [created.data, ...prev]);
      setProposed(null);
      setInstruction('');
      toast({
        title: activateImmediately && isAdminOrOwner ? 'Workflow activated' : 'Workflow saved as draft',
        description: `"${created.data.name}" has been saved.`,
        variant: 'success',
      });
    } catch (error) {
      toast({
        title: 'Could not save workflow',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setSavingProposed(false);
    }
  };

  const handleCreateManualRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ruleName.trim().length < 2) return;
    setCreatingRule(true);

    const conditions: AutomationCondition[] = useCondition && condVal.trim()
      ? [
          {
            field: condField,
            operator: condOp,
            value: condField === 'estimatedValue' ? Number(condVal) : condVal.trim(),
          },
        ]
      : [];

    const actions: AutomationAction[] = [
      {
        type: actionType,
        config: {
          title: actionType === 'create_task' ? actionTaskTitle.trim() : undefined,
          priority: actionType === 'create_task' ? 'High' : undefined,
          dueInDays: actionType === 'create_task' ? 1 : undefined,
          message: actionMessage.trim() || undefined,
        },
      },
    ];

    try {
      const res = await automationApi.createAutomation({
        name: ruleName.trim(),
        description: ruleDescription.trim() || undefined,
        trigger: { type: triggerType },
        conditions,
        actions,
        isActive: false,
      });
      setAutomations((prev) => [res.data, ...prev]);
      setCreateOpen(false);
      setRuleName('');
      setRuleDescription('');
      toast({
        title: 'Automation draft created',
        description: 'Review and activate it when ready.',
        variant: 'success',
      });
    } catch (error) {
      toast({
        title: 'Failed to create automation',
        description: error instanceof ApiError ? error.message : 'Please check your rule.',
        variant: 'error',
      });
    } finally {
      setCreatingRule(false);
    }
  };

  const handleToggleActive = async (rule: AutomationRule) => {
    try {
      const res = await automationApi.activateAutomation(rule._id, !rule.isActive);
      setAutomations((prev) => prev.map((a) => (a._id === rule._id ? res.data : a)));
      toast({
        title: res.data.isActive ? 'Automation activated' : 'Automation paused',
        variant: 'success',
      });
    } catch (error) {
      toast({
        title: 'Permission or status error',
        description: error instanceof ApiError ? error.message : 'Only Owners/Admins can toggle.',
        variant: 'error',
      });
    }
  };

  const handleRunNow = async (rule: AutomationRule) => {
    try {
      const res = await automationApi.runAutomationNow(rule._id);
      toast({
        title: `Execution ${res.data.status}`,
        description:
          res.data.status === 'success'
            ? `Executed: ${res.data.actionsExecuted.join(', ')}`
            : res.data.status === 'skipped'
              ? 'Latest lead did not match rule conditions.'
              : res.data.errorMessage || 'Execution failed.',
        variant: res.data.status === 'failed' ? 'error' : 'info',
      });
      loadAutomations();
    } catch (error) {
      toast({
        title: 'Execution failed',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    }
  };

  const handleOpenHistory = async (rule: AutomationRule) => {
    setHistoryRule(rule);
    setLoadingHistory(true);
    try {
      const res = await automationApi.getExecutions(rule._id);
      setExecutions(res.data);
    } catch (error) {
      toast({
        title: 'Unable to load execution logs',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleDelete = async (rule: AutomationRule) => {
    try {
      await automationApi.deleteAutomation(rule._id);
      setAutomations((prev) => prev.filter((a) => a._id !== rule._id));
      toast({ title: 'Automation deleted', variant: 'info' });
    } catch (error) {
      toast({
        title: 'Delete failed',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Automations</h1>
          <p className="text-xs text-muted-foreground">
            Rule-based CRM workflows, AI-assisted rule drafting, and execution logs.
          </p>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)} className="gap-1.5">
          <Plus className="h-3.5 w-3.5" />
          New Automation
        </Button>
      </div>

      {/* AI Workflow Assistant */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <CardTitle className="text-sm">AI Workflow Assistant</CardTitle>
          </div>
          <CardDescription className="text-xs">
            Describe a workflow in plain English. LeadGenius AI converts it into a validated rule for your approval.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <form onSubmit={handleProposeWorkflow} className="flex flex-col gap-2 sm:flex-row">
            <Input
              placeholder="e.g. When a new website development lead arrives, notify the assigned employee and create a follow-up task."
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              className="flex-1"
            />
            <Button type="submit" size="sm" disabled={proposing || instruction.trim().length < 5}>
              {proposing ? 'Drafting...' : 'Generate Workflow'}
            </Button>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {WORKFLOW_EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setInstruction(ex)}
                className="rounded-md border border-border bg-muted/40 px-2 py-1 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground transition-colors text-left"
              >
                {ex}
              </button>
            ))}
          </div>

          {proposed ? (
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">{proposed.name}</span>
                    <Badge variant="warning">Pending Approval</Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{proposed.summary}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={savingProposed}
                    onClick={() => setProposed(null)}
                  >
                    Discard
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={savingProposed}
                    onClick={() => handleApproveProposed(false)}
                  >
                    Save Draft
                  </Button>
                  {isAdminOrOwner ? (
                    <Button
                      size="sm"
                      disabled={savingProposed}
                      onClick={() => handleApproveProposed(true)}
                      className="gap-1.5"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve &amp; Activate
                    </Button>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3 text-xs">
                <div className="rounded border border-border bg-background p-2.5">
                  <p className="font-medium text-muted-foreground mb-1">Trigger</p>
                  <Badge variant="secondary">{TRIGGER_LABELS[proposed.trigger.type]}</Badge>
                </div>
                <div className="rounded border border-border bg-background p-2.5">
                  <p className="font-medium text-muted-foreground mb-1">Conditions</p>
                  {proposed.conditions.length === 0 ? (
                    <span className="text-muted-foreground">Always runs</span>
                  ) : (
                    <ul className="space-y-1">
                      {proposed.conditions.map((c, idx) => (
                        <li key={idx} className="font-mono text-[11px]">
                          {c.field} {c.operator} {String(c.value)}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="rounded border border-border bg-background p-2.5">
                  <p className="font-medium text-muted-foreground mb-1">Actions</p>
                  <ul className="space-y-1">
                    {proposed.actions.map((a, idx) => (
                      <li key={idx} className="flex items-center gap-1.5">
                        <Zap className="h-3 w-3 text-primary shrink-0" />
                        <span>{ACTION_LABELS[a.type]}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Workflows List */}
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : automations.length === 0 ? (
        <EmptyState
          icon={Workflow}
          title="No automations configured"
          description="Create a rule manually or use the AI Workflow Assistant above to automate lead triage and follow-ups."
          action={
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              Create first automation
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3">
          {automations.map((rule) => (
            <Card key={rule._id}>
              <CardContent className="p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold">{rule.name}</h3>
                      <Badge variant={rule.isActive ? 'success' : 'secondary'}>
                        {rule.isActive ? 'Active' : 'Paused'}
                      </Badge>
                      <Badge variant="outline">{TRIGGER_LABELS[rule.trigger.type]}</Badge>
                    </div>
                    {rule.description ? (
                      <p className="text-xs text-muted-foreground">{rule.description}</p>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-muted-foreground">
                      <span>
                        Conditions:{' '}
                        {rule.conditions.length === 0
                          ? 'None'
                          : rule.conditions
                              .map((c) => `${c.field} ${c.operator} ${c.value}`)
                              .join(' AND ')}
                      </span>
                      <span>·</span>
                      <span>
                        Actions: {rule.actions.map((a) => ACTION_LABELS[a.type]).join(', ')}
                      </span>
                      <span>·</span>
                      <span>Runs: {rule.executionCount}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleRunNow(rule)}
                      className="h-8 gap-1 text-xs"
                    >
                      <Play className="h-3 w-3" />
                      Run Now
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleOpenHistory(rule)}
                      className="h-8 gap-1 text-xs"
                    >
                      <History className="h-3 w-3" />
                      Logs
                    </Button>
                    {isAdminOrOwner ? (
                      <>
                        <Button
                          size="sm"
                          variant={rule.isActive ? 'outline' : 'default'}
                          onClick={() => handleToggleActive(rule)}
                          className="h-8 gap-1 text-xs"
                        >
                          {rule.isActive ? (
                            <>
                              <Pause className="h-3 w-3" />
                              Pause
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-3 w-3" />
                              Activate
                            </>
                          )}
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-destructive hover:text-destructive"
                          onClick={() => handleDelete(rule)}
                          aria-label="Delete automation"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Manual Rule Builder Dialog */}
      <Dialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Create Automation Rule"
        description="New rules start paused until reviewed and activated."
      >
        <form onSubmit={handleCreateManualRule} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="rule-name">Rule Name</Label>
            <Input
              id="rule-name"
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              placeholder="e.g. Escalate High-Value Leads"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rule-trigger">Trigger</Label>
            <select
              id="rule-trigger"
              value={triggerType}
              onChange={(e) => setTriggerType(e.target.value as AutomationTriggerType)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm"
            >
              {Object.entries(TRIGGER_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2 rounded-md border border-border p-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs">Condition (Optional)</Label>
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={useCondition}
                  onChange={(e) => setUseCondition(e.target.checked)}
                />
                Enable condition
              </label>
            </div>
            {useCondition ? (
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={condField}
                  onChange={(e) => setCondField(e.target.value as ConditionField)}
                  className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="estimatedValue">Estimated Value</option>
                  <option value="status">Status</option>
                  <option value="source">Source</option>
                  <option value="priority">Priority</option>
                  <option value="serviceInterest">Service Interest</option>
                </select>
                <select
                  value={condOp}
                  onChange={(e) => setCondOp(e.target.value as ConditionOperator)}
                  className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="gt">&gt; (greater)</option>
                  <option value="gte">&gt;=</option>
                  <option value="lt">&lt; (less)</option>
                  <option value="equals">equals</option>
                  <option value="contains">contains</option>
                </select>
                <Input
                  value={condVal}
                  onChange={(e) => setCondVal(e.target.value)}
                  className="h-8 text-xs"
                  placeholder="25000"
                />
              </div>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="rule-action">Action</Label>
            <select
              id="rule-action"
              value={actionType}
              onChange={(e) => setActionType(e.target.value as AutomationActionType)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm"
            >
              <option value="mark_high_priority">Mark Lead High Priority</option>
              <option value="create_task">Create Follow-up Task</option>
              <option value="notify_assignee">Notify Assigned Employee</option>
              <option value="notify_admins">Notify Workspace Admins</option>
            </select>

            {actionType === 'create_task' ? (
              <Input
                value={actionTaskTitle}
                onChange={(e) => setActionTaskTitle(e.target.value)}
                placeholder="Task title"
              />
            ) : null}

            {(actionType === 'notify_assignee' || actionType === 'notify_admins') ? (
              <Input
                value={actionMessage}
                onChange={(e) => setActionMessage(e.target.value)}
                placeholder="Optional custom notification message"
              />
            ) : null}
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={creatingRule}>
              {creatingRule ? 'Saving...' : 'Save Rule'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Execution History Dialog */}
      <Dialog
        open={Boolean(historyRule)}
        onOpenChange={(open) => {
          if (!open) setHistoryRule(null);
        }}
        title={`Execution Logs: ${historyRule?.name ?? ''}`}
        description="Recent trigger evaluations, retries, and action outcomes."
      >
        {loadingHistory ? (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : executions.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            No executions recorded yet for this workflow.
          </p>
        ) : (
          <div className="max-h-80 overflow-y-auto divide-y divide-border">
            {executions.map((ex) => (
              <div key={ex._id} className="py-2.5 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        ex.status === 'success'
                          ? 'success'
                          : ex.status === 'failed'
                            ? 'destructive'
                            : 'secondary'
                      }
                    >
                      {ex.status}
                    </Badge>
                    <span className="text-muted-foreground">
                      {ex.attempts} attempt{ex.attempts === 1 ? '' : 's'}
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    {new Date(ex.executedAt).toLocaleString()}
                  </span>
                </div>
                {ex.actionsExecuted.length > 0 ? (
                  <p className="text-[11px] text-muted-foreground">
                    Actions: {ex.actionsExecuted.join(', ')}
                  </p>
                ) : null}
                {ex.errorMessage ? (
                  <p className="text-[11px] text-destructive">{ex.errorMessage}</p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Dialog>
    </div>
  );
}

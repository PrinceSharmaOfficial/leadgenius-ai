import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GripVertical, Kanban, Search, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  EmptyState,
  Input,
  Skeleton,
  useToast,
} from '@/components/ui';
import { ApiError } from '@/services/api';
import { leadsApi, pipelinesApi } from '@/services/crmApi';
import { LEAD_PRIORITIES, Lead, LeadStatus } from '@/types/crm';

export function PipelinePage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [q, setQ] = useState('');
  const [priority, setPriority] = useState('all');
  const [draggingLeadId, setDraggingLeadId] = useState<string | null>(null);
  const [stagesOpen, setStagesOpen] = useState(false);
  const [editableStages, setEditableStages] = useState<Array<{ name: string; color: string }>>([]);

  const { data, isLoading } = useQuery({
    queryKey: ['pipeline', q, priority],
    queryFn: () => pipelinesApi.getDefault({ q, priority }),
  });

  const moveStageMutation = useMutation({
    mutationFn: ({ leadId, status }: { leadId: string; status: LeadStatus }) =>
      leadsApi.updateStage(leadId, status),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['pipeline'] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      toast({
        title: `Moved lead to ${vars.status}`,
        variant: 'success',
      });
    },
    onError: (err) => {
      toast({
        title: 'Move failed',
        description: err instanceof ApiError ? err.message : 'Unable to move lead.',
        variant: 'error',
      });
    },
  });

  const saveStagesMutation = useMutation({
    mutationFn: () =>
      pipelinesApi.updateStages(data!.data.pipeline._id, editableStages),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pipeline'] });
      setStagesOpen(false);
      toast({ title: 'Pipeline stages updated', variant: 'success' });
    },
  });

  const pipelineData = data?.data;
  const stages = pipelineData?.stages ?? [];
  const leads = pipelineData?.leads ?? [];
  const analytics = pipelineData?.analytics;

  const openStageEditor = () => {
    setEditableStages(stages.map((s) => ({ name: s.name, color: s.color })));
    setStagesOpen(true);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Sales Pipeline"
        description="Drag leads across stages to update deal progress and track stage conversion."
        actions={
          <Button variant="outline" size="sm" onClick={openStageEditor} disabled={!pipelineData}>
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Customize Stages
          </Button>
        }
      />

      {/* Analytics Strip & Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <Badge variant="secondary">
            Total Deals: {analytics?.totalLeads ?? 0}
          </Badge>
          <Badge variant="default">
            Pipeline Value: ₹{(analytics?.totalPipelineValue ?? 0).toLocaleString('en-IN')}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-56">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Filter deals..."
              className="pl-8"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <select
            className="h-9 rounded-md border border-input bg-background px-3 text-xs"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
          >
            <option value="all">All Priorities</option>
            {LEAD_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-80 w-full" />
          ))}
        </div>
      ) : stages.length === 0 ? (
        <EmptyState
          icon={Kanban}
          title="No pipeline stages configured"
          description="Customize your pipeline stages to begin tracking deals."
        />
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {stages.map((stage) => {
            const stageLeads = leads.filter((l: Lead) => l.status === stage.name);
            const stageValue = stageLeads.reduce(
              (sum: number, l: Lead) => sum + (l.estimatedValue || 0),
              0
            );
            const stageStat = analytics?.stages.find((s) => s.stageId === stage._id);

            return (
              <div
                key={stage._id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const droppedId =
                    e.dataTransfer.getData('text/plain') || draggingLeadId;
                  if (droppedId) {
                    moveStageMutation.mutate({
                      leadId: droppedId,
                      status: stage.name as LeadStatus,
                    });
                    setDraggingLeadId(null);
                  }
                }}
                className="w-72 shrink-0 rounded-lg border border-border bg-muted/30 flex flex-col max-h-[72vh]"
              >
                <div className="border-b border-border p-3 bg-card rounded-t-lg">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: stage.color }}
                      />
                      <span className="text-xs font-semibold truncate">{stage.name}</span>
                    </div>
                    <Badge variant="secondary" className="text-[10px]">
                      {stageLeads.length} ({stageStat?.percentage ?? 0}%)
                    </Badge>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    ₹{stageValue.toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
                  {stageLeads.length === 0 ? (
                    <div className="rounded-md border border-dashed border-border p-4 text-center text-[11px] text-muted-foreground">
                      Drop lead here
                    </div>
                  ) : (
                    stageLeads.map((lead: Lead) => (
                      <Card
                        key={lead._id}
                        draggable
                        onDragStart={(e) => {
                          setDraggingLeadId(lead._id);
                          e.dataTransfer.setData('text/plain', lead._id);
                        }}
                        className="cursor-grab active:cursor-grabbing hover:border-primary/40 transition-colors"
                      >
                        <CardContent className="p-3 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-semibold truncate">{lead.name}</p>
                              <p className="text-[11px] text-muted-foreground truncate">
                                {lead.companyName || lead.email || '—'}
                              </p>
                            </div>
                            <GripVertical className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          </div>

                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold">
                              ₹{(lead.estimatedValue || 0).toLocaleString('en-IN')}
                            </span>
                            <Badge
                              variant={
                                lead.priority === 'High'
                                  ? 'destructive'
                                  : lead.priority === 'Medium'
                                    ? 'warning'
                                    : 'secondary'
                              }
                              className="text-[10px] px-1.5 py-0"
                            >
                              {lead.priority}
                            </Badge>
                          </div>

                          <select
                            aria-label={`Move ${lead.name} stage`}
                            className="h-7 w-full rounded border border-border bg-background px-2 text-[11px]"
                            value={lead.status}
                            onChange={(e) =>
                              moveStageMutation.mutate({
                                leadId: lead._id,
                                status: e.target.value as LeadStatus,
                              })
                            }
                          >
                            {stages.map((s) => (
                              <option key={s._id} value={s.name}>
                                Move to: {s.name}
                              </option>
                            ))}
                          </select>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Customize Stages Dialog */}
      <Dialog
        open={stagesOpen}
        onOpenChange={setStagesOpen}
        title="Customize Pipeline Stages"
        description="Rename stages or adjust colors for your sales workflow."
      >
        <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
          {editableStages.map((s, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="color"
                value={s.color}
                onChange={(e) => {
                  const next = [...editableStages];
                  next[idx].color = e.target.value;
                  setEditableStages(next);
                }}
                className="h-8 w-10 rounded border border-border bg-background p-0.5 cursor-pointer"
              />
              <Input
                value={s.name}
                onChange={(e) => {
                  const next = [...editableStages];
                  next[idx].name = e.target.value;
                  setEditableStages(next);
                }}
              />
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => setStagesOpen(false)}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={() => saveStagesMutation.mutate()}
            disabled={saveStagesMutation.isPending}
          >
            {saveStagesMutation.isPending ? 'Saving...' : 'Save Stages'}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

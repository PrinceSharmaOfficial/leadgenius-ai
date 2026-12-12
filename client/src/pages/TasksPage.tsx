import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  CheckSquare,
  Circle,
  Pencil,
  Plus,
  Repeat,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import {
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Input,
  Label,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  Textarea,
  useToast,
} from '@/components/ui';
import { ApiError } from '@/services/api';
import { leadsApi, TaskInput, tasksApi } from '@/services/crmApi';
import {
  TASK_PRIORITIES,
  TASK_RECURRENCE,
  TASK_STATUSES,
  TaskItem,
  TaskPriority,
  TaskRecurrence,
  TaskStatus,
} from '@/types/crm';

export function TasksPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [overdueOnly, setOverdueOnly] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TaskItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TaskItem | null>(null);

  const [formState, setFormState] = useState<TaskInput>({
    title: '',
    description: '',
    dueDate: '',
    priority: 'Medium',
    status: 'Pending',
    recurring: 'none',
    leadId: '',
  });

  const { data, isLoading } = useQuery({
    queryKey: ['tasks', statusFilter, priorityFilter, overdueOnly],
    queryFn: () =>
      tasksApi.list({
        status: statusFilter,
        priority: priorityFilter,
        overdue: overdueOnly,
      }),
  });

  const { data: leadsRes } = useQuery({
    queryKey: ['leads-options'],
    queryFn: () => leadsApi.list({ limit: 100 }),
  });

  const tasks = data?.data ?? [];

  const saveMutation = useMutation({
    mutationFn: (payload: TaskInput) =>
      editing ? tasksApi.update(editing._id, payload) : tasksApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setFormOpen(false);
      setEditing(null);
      toast({ title: editing ? 'Task updated' : 'Task created', variant: 'success' });
    },
    onError: (err) => {
      toast({
        title: 'Save failed',
        description: err instanceof ApiError ? err.message : 'Unable to save task.',
        variant: 'error',
      });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => tasksApi.toggle(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      toast({
        title: res.message,
        description: res.data.nextRecurringTask
          ? 'Next recurring follow-up automatically scheduled.'
          : undefined,
        variant: 'success',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => tasksApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setDeleteTarget(null);
      toast({ title: 'Task deleted', variant: 'success' });
    },
  });

  const openCreate = () => {
    setEditing(null);
    setFormState({
      title: '',
      description: '',
      dueDate: '',
      priority: 'Medium',
      status: 'Pending',
      recurring: 'none',
      leadId: '',
    });
    setFormOpen(true);
  };

  const openEdit = (task: TaskItem) => {
    setEditing(task);
    setFormState({
      title: task.title,
      description: task.description || '',
      dueDate: task.dueDate ? task.dueDate.slice(0, 10) : '',
      priority: task.priority,
      status: task.status,
      recurring: task.recurring,
      leadId: task.leadId?._id || '',
    });
    setFormOpen(true);
  };

  const isOverdue = (task: TaskItem) =>
    task.status !== 'Completed' &&
    Boolean(task.dueDate) &&
    new Date(task.dueDate!).getTime() < Date.now();

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tasks & Follow-ups"
        description="Manage deadlines, recurring reminders, and lead follow-up actions."
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" />
            New Task
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2.5">
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-xs"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All Statuses</option>
          {TASK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-xs"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
        >
          <option value="all">All Priorities</option>
          {TASK_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <Button
          variant={overdueOnly ? 'destructive' : 'outline'}
          size="sm"
          onClick={() => setOverdueOnly((prev) => !prev)}
        >
          <AlertCircle className="h-3.5 w-3.5" />
          Overdue Only
        </Button>
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} columns={5} />
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No tasks found"
          description="Create a follow-up task or adjust your active filters."
          action={
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              Create Task
            </Button>
          }
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">Done</TableHead>
              <TableHead>Task</TableHead>
              <TableHead>Lead</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Due Date</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tasks.map((task) => {
              const completed = task.status === 'Completed';
              const overdue = isOverdue(task);
              return (
                <TableRow key={task._id}>
                  <TableCell>
                    <button
                      type="button"
                      onClick={() => toggleMutation.mutate(task._id)}
                      className="text-muted-foreground hover:text-primary transition-colors"
                      aria-label={`Toggle ${task.title}`}
                    >
                      {completed ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Circle className="h-4 w-4" />
                      )}
                    </button>
                  </TableCell>
                  <TableCell>
                    <div
                      className={
                        completed
                          ? 'line-through text-muted-foreground text-sm'
                          : 'font-medium text-sm'
                      }
                    >
                      {task.title}
                    </div>
                    {task.recurring !== 'none' ? (
                      <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-muted-foreground capitalize">
                        <Repeat className="h-3 w-3" />
                        {task.recurring}
                      </div>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-xs">
                    {task.leadId?.name || '—'}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        task.priority === 'High'
                          ? 'destructive'
                          : task.priority === 'Medium'
                            ? 'warning'
                            : 'secondary'
                      }
                    >
                      {task.priority}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs">
                    {task.dueDate ? (
                      <span className={overdue ? 'font-medium text-destructive' : ''}>
                        {new Date(task.dueDate).toLocaleDateString()}
                        {overdue ? ' (Overdue)' : ''}
                      </span>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => openEdit(task)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive"
                        onClick={() => setDeleteTarget(task)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <Dialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editing ? 'Edit Task' : 'Create Follow-up Task'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate({
              ...formState,
              dueDate: formState.dueDate || null,
              leadId: formState.leadId || null,
            });
          }}
          className="space-y-3"
        >
          <div className="space-y-1">
            <Label>Task Title *</Label>
            <Input
              required
              value={formState.title}
              onChange={(e) => setFormState({ ...formState, title: e.target.value })}
              placeholder="Send proposal & schedule follow-up call"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Due Date</Label>
              <Input
                type="date"
                value={formState.dueDate || ''}
                onChange={(e) => setFormState({ ...formState, dueDate: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Priority</Label>
              <select
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                value={formState.priority}
                onChange={(e) =>
                  setFormState({ ...formState, priority: e.target.value as TaskPriority })
                }
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Recurrence</Label>
              <select
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs capitalize"
                value={formState.recurring}
                onChange={(e) =>
                  setFormState({ ...formState, recurring: e.target.value as TaskRecurrence })
                }
              >
                {TASK_RECURRENCE.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Linked Lead</Label>
              <select
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                value={formState.leadId || ''}
                onChange={(e) => setFormState({ ...formState, leadId: e.target.value })}
              >
                <option value="">None</option>
                {(leadsRes?.data ?? []).map((l) => (
                  <option key={l._id} value={l._id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {editing ? (
            <div className="space-y-1">
              <Label>Status</Label>
              <select
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                value={formState.status}
                onChange={(e) =>
                  setFormState({ ...formState, status: e.target.value as TaskStatus })
                }
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div className="space-y-1">
            <Label>Description</Label>
            <Textarea
              value={formState.description || ''}
              onChange={(e) => setFormState({ ...formState, description: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Task'}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Task"
        description={`Delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget._id);
        }}
      />
    </div>
  );
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Download,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { LeadAIInsightsPanel } from '@/components/LeadAIInsightsPanel';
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
import { companiesApi, LeadInput, leadsApi } from '@/services/crmApi';
import {
  LEAD_PRIORITIES,
  LEAD_SOURCES,
  LEAD_STATUSES,
  Lead,
  LeadPriority,
  LeadSource,
  LeadStatus,
} from '@/types/crm';

function statusVariant(status: LeadStatus) {
  switch (status) {
    case 'Converted':
      return 'success';
    case 'Lost':
      return 'destructive';
    case 'Qualified':
    case 'Proposal Sent':
    case 'Negotiation':
      return 'info';
    case 'Contacted':
      return 'warning';
    default:
      return 'secondary';
  }
}

function priorityVariant(priority: LeadPriority) {
  if (priority === 'High') return 'destructive';
  if (priority === 'Medium') return 'warning';
  return 'secondary';
}

export function LeadsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [sortBy, setSortBy] = useState('createdAt');
  const [page, setPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<LeadStatus>('Contacted');

  const [formOpen, setFormOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [detailLeadId, setDetailLeadId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  // Form state
  const [formState, setFormState] = useState<LeadInput>({
    name: '',
    email: '',
    phone: '',
    companyName: '',
    companyId: '',
    source: 'Website',
    status: 'New',
    priority: 'Medium',
    estimatedValue: 0,
    notes: '',
    customFields: {},
  });
  const [customKey, setCustomKey] = useState('');
  const [customVal, setCustomVal] = useState('');

  // Activity form state
  const [activityType, setActivityType] = useState<'note' | 'call' | 'email' | 'meeting'>('note');
  const [activityDesc, setActivityDesc] = useState('');

  const queryParams = useMemo(
    () => ({
      q,
      status: statusFilter,
      source: sourceFilter,
      priority: priorityFilter,
      sortBy,
      page,
      limit: 15,
    }),
    [q, statusFilter, sourceFilter, priorityFilter, sortBy, page]
  );

  const { data, isLoading } = useQuery({
    queryKey: ['leads', queryParams],
    queryFn: () => leadsApi.list(queryParams),
  });

  const { data: companiesRes } = useQuery({
    queryKey: ['companies-options'],
    queryFn: () => companiesApi.list({ limit: 100 }),
  });

  const { data: detailRes, isLoading: detailLoading } = useQuery({
    queryKey: ['lead-detail', detailLeadId],
    queryFn: () => leadsApi.get(detailLeadId!),
    enabled: Boolean(detailLeadId),
  });

  const leads = data?.data ?? [];
  const meta = data?.meta;

  const saveMutation = useMutation({
    mutationFn: async (payload: LeadInput) => {
      if (editingLead) {
        return leadsApi.update(editingLead._id, payload);
      }
      return leadsApi.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      setFormOpen(false);
      setEditingLead(null);
      toast({
        title: editingLead ? 'Lead updated' : 'Lead created',
        variant: 'success',
      });
    },
    onError: (err) => {
      toast({
        title: 'Save failed',
        description: err instanceof ApiError ? err.message : 'Unable to save lead.',
        variant: 'error',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => leadsApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      setDeleteTarget(null);
      toast({ title: 'Lead deleted', variant: 'success' });
    },
    onError: (err) => {
      toast({
        title: 'Delete failed',
        description: err instanceof ApiError ? err.message : 'Unable to delete lead.',
        variant: 'error',
      });
    },
  });

  const bulkMutation = useMutation({
    mutationFn: leadsApi.bulk,
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      setSelectedIds([]);
      setBulkDeleteOpen(false);
      toast({
        title:
          vars.action === 'delete'
            ? 'Selected leads deleted'
            : `Updated ${vars.ids.length} lead(s) to ${vars.status}`,
        variant: 'success',
      });
    },
    onError: (err) => {
      toast({
        title: 'Bulk action failed',
        description: err instanceof ApiError ? err.message : 'Unable to complete bulk action.',
        variant: 'error',
      });
    },
  });

  const activityMutation = useMutation({
    mutationFn: (payload: { type: 'note' | 'call' | 'email' | 'meeting'; description: string }) =>
      leadsApi.addActivity(detailLeadId!, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lead-detail', detailLeadId] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      setActivityDesc('');
      toast({ title: 'Activity logged', variant: 'success' });
    },
  });

  const openCreateModal = () => {
    setEditingLead(null);
    setFormState({
      name: '',
      email: '',
      phone: '',
      companyName: '',
      companyId: '',
      source: 'Website',
      status: 'New',
      priority: 'Medium',
      estimatedValue: 0,
      notes: '',
      customFields: {},
    });
    setFormOpen(true);
  };

  const openEditModal = (lead: Lead) => {
    setEditingLead(lead);
    setFormState({
      name: lead.name,
      email: lead.email || '',
      phone: lead.phone || '',
      companyName: lead.companyName || '',
      companyId: lead.companyId?._id || '',
      source: lead.source,
      status: lead.status,
      priority: lead.priority,
      estimatedValue: lead.estimatedValue || 0,
      notes: lead.notes || '',
      customFields: lead.customFields || {},
    });
    setFormOpen(true);
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === leads.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(leads.map((l) => l._id));
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddCustomField = () => {
    if (!customKey.trim()) return;
    setFormState((prev) => ({
      ...prev,
      customFields: {
        ...(prev.customFields || {}),
        [customKey.trim()]: customVal.trim(),
      },
    }));
    setCustomKey('');
    setCustomVal('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Leads"
        description="Capture, qualify, filter, and track every incoming opportunity."
        actions={
          <div className="flex items-center gap-2">
            <a
              href={leadsApi.exportCsvUrl({
                q,
                status: statusFilter,
                source: sourceFilter,
                priority: priorityFilter,
              })}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium hover:bg-accent transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </a>
            <Button size="sm" onClick={openCreateModal}>
              <Plus className="h-3.5 w-3.5" />
              New Lead
            </Button>
          </div>
        }
      />

      {/* Filter Bar */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search name, email, company, phone..."
            className="pl-8"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-xs"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All Statuses</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-xs"
          value={sourceFilter}
          onChange={(e) => {
            setSourceFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All Sources</option>
          {LEAD_SOURCES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <select
            className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-xs"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Priorities</option>
            {LEAD_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-xs"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="createdAt">Newest</option>
            <option value="estimatedValue">Value</option>
            <option value="lastActivityAt">Recent Activity</option>
          </select>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-2.5 text-xs">
          <span className="font-medium">{selectedIds.length} lead(s) selected</span>
          <div className="flex items-center gap-2">
            <select
              className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value as LeadStatus)}
            >
              {LEAD_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                bulkMutation.mutate({ ids: selectedIds, action: 'status', status: bulkStatus })
              }
            >
              Apply Status
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => setBulkDeleteOpen(true)}
            >
              Delete Selected
            </Button>
          </div>
        </div>
      ) : null}

      {/* Table */}
      {isLoading ? (
        <TableSkeleton rows={6} columns={6} />
      ) : leads.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title="No leads found"
          description="Create your first lead or adjust your active search and filter criteria."
          action={
            <Button size="sm" onClick={openCreateModal}>
              <Plus className="h-3.5 w-3.5" />
              Create Lead
            </Button>
          }
        />
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <input
                    type="checkbox"
                    checked={selectedIds.length === leads.length && leads.length > 0}
                    onChange={toggleSelectAll}
                    aria-label="Select all leads"
                  />
                </TableHead>
                <TableHead>Lead</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Source</TableHead>
                <TableHead className="text-right">Est. Value</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {leads.map((lead) => (
                <TableRow key={lead._id}>
                  <TableCell>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(lead._id)}
                      onChange={() => toggleSelect(lead._id)}
                      aria-label={`Select ${lead.name}`}
                    />
                  </TableCell>
                  <TableCell>
                    <button
                      type="button"
                      onClick={() => setDetailLeadId(lead._id)}
                      className="text-left hover:underline"
                    >
                      <div className="font-medium text-sm">{lead.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {lead.companyName || lead.companyId?.name || lead.email || '—'}
                      </div>
                    </button>
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(lead.status)}>{lead.status}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={priorityVariant(lead.priority)}>{lead.priority}</Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{lead.source}</TableCell>
                  <TableCell className="text-right font-medium text-xs">
                    ₹{(lead.estimatedValue || 0).toLocaleString('en-IN')}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => setDetailLeadId(lead._id)}
                        title="View details"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => openEditModal(lead)}
                        title="Edit lead"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive"
                        onClick={() => setDeleteTarget(lead)}
                        title="Delete lead"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {meta && meta.totalPages > 1 ? (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Page {meta.page} of {meta.totalPages} ({meta.total} total)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}

      {/* Create / Edit Lead Modal */}
      <Dialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editingLead ? 'Edit Lead' : 'Create New Lead'}
        description="Store lead details, estimated deal value, and custom fields."
        className="max-w-xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate({
              ...formState,
              companyId: formState.companyId || null,
            });
          }}
          className="space-y-3.5 max-h-[75vh] overflow-y-auto pr-1"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="lead-name">Lead Name *</Label>
              <Input
                id="lead-name"
                required
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                placeholder="Ananya Verma"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="lead-email">Email</Label>
              <Input
                id="lead-email"
                type="email"
                value={formState.email || ''}
                onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                placeholder="ananya@company.com"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="lead-phone">Phone</Label>
              <Input
                id="lead-phone"
                value={formState.phone || ''}
                onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
                placeholder="+91 98765 43210"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="lead-company-name">Company Name</Label>
              <Input
                id="lead-company-name"
                value={formState.companyName || ''}
                onChange={(e) => setFormState({ ...formState, companyName: e.target.value })}
                placeholder="FinTech Labs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="lead-company-id">Link Existing Company</Label>
              <select
                id="lead-company-id"
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                value={formState.companyId || ''}
                onChange={(e) => setFormState({ ...formState, companyId: e.target.value })}
              >
                <option value="">None</option>
                {(companiesRes?.data ?? []).map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="lead-value">Estimated Value (INR)</Label>
              <Input
                id="lead-value"
                type="number"
                min={0}
                value={formState.estimatedValue}
                onChange={(e) =>
                  setFormState({ ...formState, estimatedValue: Number(e.target.value) || 0 })
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="lead-source">Source</Label>
              <select
                id="lead-source"
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                value={formState.source}
                onChange={(e) =>
                  setFormState({ ...formState, source: e.target.value as LeadSource })
                }
              >
                {LEAD_SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="lead-status">Status</Label>
              <select
                id="lead-status"
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                value={formState.status}
                onChange={(e) =>
                  setFormState({ ...formState, status: e.target.value as LeadStatus })
                }
              >
                {LEAD_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="lead-priority">Priority</Label>
            <select
              id="lead-priority"
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
              value={formState.priority}
              onChange={(e) =>
                setFormState({ ...formState, priority: e.target.value as LeadPriority })
              }
            >
              {LEAD_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="lead-notes">Notes</Label>
            <Textarea
              id="lead-notes"
              value={formState.notes || ''}
              onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
              placeholder="Requirements, budget context, or next steps..."
            />
          </div>

          {/* Custom Fields */}
          <div className="space-y-2 rounded-md border border-border p-3">
            <Label>Custom Fields</Label>
            <div className="flex gap-2">
              <Input
                placeholder="Field name (e.g. Industry)"
                value={customKey}
                onChange={(e) => setCustomKey(e.target.value)}
              />
              <Input
                placeholder="Value (e.g. SaaS)"
                value={customVal}
                onChange={(e) => setCustomVal(e.target.value)}
              />
              <Button type="button" variant="outline" size="sm" onClick={handleAddCustomField}>
                Add
              </Button>
            </div>
            {Object.entries(formState.customFields || {}).length > 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {Object.entries(formState.customFields || {}).map(([k, v]) => (
                  <Badge key={k} variant="secondary">
                    {k}: {v}
                  </Badge>
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : editingLead ? 'Save Changes' : 'Create Lead'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Lead Detail & Activity Timeline Dialog */}
      <Dialog
        open={Boolean(detailLeadId)}
        onOpenChange={(open) => {
          if (!open) setDetailLeadId(null);
        }}
        title={detailRes?.data.lead.name || 'Lead Details'}
        description={
          detailRes?.data.lead.companyName ||
          detailRes?.data.lead.email ||
          'Lead profile & activity timeline'
        }
        className="max-w-2xl"
      >
        {detailLoading || !detailRes ? (
          <div className="py-6 text-xs text-muted-foreground">Loading lead details...</div>
        ) : (
          <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
            <div className="grid gap-3 sm:grid-cols-3 rounded-md border border-border bg-muted/30 p-3 text-xs">
              <div>
                <span className="text-muted-foreground">Status</span>
                <div className="mt-1">
                  <Badge variant={statusVariant(detailRes.data.lead.status)}>
                    {detailRes.data.lead.status}
                  </Badge>
                </div>
              </div>
              <div>
                <span className="text-muted-foreground">Estimated Value</span>
                <div className="mt-1 font-semibold">
                  ₹{(detailRes.data.lead.estimatedValue || 0).toLocaleString('en-IN')}
                </div>
              </div>
              <div>
                <span className="text-muted-foreground">Source / Priority</span>
                <div className="mt-1 font-medium">
                  {detailRes.data.lead.source} · {detailRes.data.lead.priority}
                </div>
              </div>
            </div>

            {detailRes.data.lead.notes ? (
              <div className="text-xs">
                <p className="font-medium mb-1">Notes</p>
                <p className="text-muted-foreground whitespace-pre-wrap">
                  {detailRes.data.lead.notes}
                </p>
              </div>
            ) : null}

            <LeadAIInsightsPanel leadId={detailRes.data.lead._id} />

            {/* Log Activity */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!activityDesc.trim()) return;
                activityMutation.mutate({ type: activityType, description: activityDesc.trim() });
              }}
              className="space-y-2 rounded-md border border-border p-3"
            >
              <Label>Log Activity / Note</Label>
              <div className="flex gap-2">
                <select
                  className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                  value={activityType}
                  onChange={(e) =>
                    setActivityType(e.target.value as 'note' | 'call' | 'email' | 'meeting')
                  }
                >
                  <option value="note">Note</option>
                  <option value="call">Call</option>
                  <option value="email">Email</option>
                  <option value="meeting">Meeting</option>
                </select>
                <Input
                  placeholder="Write a note or call summary..."
                  value={activityDesc}
                  onChange={(e) => setActivityDesc(e.target.value)}
                />
                <Button type="submit" size="sm" disabled={activityMutation.isPending}>
                  Add
                </Button>
              </div>
            </form>

            {/* Timeline */}
            <div className="space-y-2">
              <p className="text-xs font-semibold">Activity Timeline</p>
              <div className="divide-y divide-border rounded-md border border-border">
                {detailRes.data.activities.map((act) => (
                  <div key={act._id} className="px-3 py-2.5 text-xs flex justify-between gap-3">
                    <div>
                      <Badge variant="outline" className="mr-2 capitalize text-[10px]">
                        {act.type.replace('_', ' ')}
                      </Badge>
                      <span>{act.description}</span>
                    </div>
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      {new Date(act.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Lead"
        description={`Are you sure you want to delete "${deleteTarget?.name}"?`}
        confirmLabel="Delete"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget._id);
        }}
      />

      <ConfirmDialog
        open={bulkDeleteOpen}
        onOpenChange={setBulkDeleteOpen}
        title="Delete Selected Leads"
        description={`Delete ${selectedIds.length} selected lead(s) from this workspace?`}
        confirmLabel="Delete Selected"
        isLoading={bulkMutation.isPending}
        onConfirm={() => bulkMutation.mutate({ ids: selectedIds, action: 'delete' })}
      />
    </div>
  );
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import {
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
import { companiesApi, CompanyInput } from '@/services/crmApi';
import type { Company } from '@/types/crm';

export function CompaniesPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [q, setQ] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Company | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Company | null>(null);

  const [formState, setFormState] = useState<CompanyInput>({
    name: '',
    industry: '',
    website: '',
    size: '',
    phone: '',
    address: '',
    notes: '',
  });

  const { data, isLoading } = useQuery({
    queryKey: ['companies', q],
    queryFn: () => companiesApi.list({ q, limit: 50 }),
  });

  const companies = data?.data ?? [];

  const saveMutation = useMutation({
    mutationFn: (payload: CompanyInput) =>
      editing ? companiesApi.update(editing._id, payload) : companiesApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      queryClient.invalidateQueries({ queryKey: ['companies-options'] });
      setFormOpen(false);
      setEditing(null);
      toast({ title: editing ? 'Company updated' : 'Company created', variant: 'success' });
    },
    onError: (err) => {
      toast({
        title: 'Save failed',
        description: err instanceof ApiError ? err.message : 'Unable to save company.',
        variant: 'error',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => companiesApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      queryClient.invalidateQueries({ queryKey: ['companies-options'] });
      setDeleteTarget(null);
      toast({ title: 'Company deleted', variant: 'success' });
    },
  });

  const openCreate = () => {
    setEditing(null);
    setFormState({
      name: '',
      industry: '',
      website: '',
      size: '',
      phone: '',
      address: '',
      notes: '',
    });
    setFormOpen(true);
  };

  const openEdit = (company: Company) => {
    setEditing(company);
    setFormState({
      name: company.name,
      industry: company.industry || '',
      website: company.website || '',
      size: company.size || '',
      phone: company.phone || '',
      address: company.address || '',
      notes: company.notes || '',
    });
    setFormOpen(true);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Companies"
        description="Track client organizations, industries, and account details."
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" />
            New Company
          </Button>
        }
      />

      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search companies..."
          className="pl-8"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} columns={5} />
      ) : companies.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No companies yet"
          description="Add companies to organize your B2B contacts and sales opportunities."
          action={
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              Add Company
            </Button>
          }
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Company</TableHead>
              <TableHead>Industry</TableHead>
              <TableHead>Size</TableHead>
              <TableHead>Website</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {companies.map((c) => (
              <TableRow key={c._id}>
                <TableCell className="font-medium text-sm">{c.name}</TableCell>
                <TableCell className="text-xs">{c.industry || '—'}</TableCell>
                <TableCell className="text-xs">{c.size || '—'}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{c.website || '—'}</TableCell>
                <TableCell className="text-right">
                  <div className="inline-flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => openEdit(c)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive"
                      onClick={() => setDeleteTarget(c)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editing ? 'Edit Company' : 'Create Company'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate(formState);
          }}
          className="space-y-3"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Company Name *</Label>
              <Input
                required
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Industry</Label>
              <Input
                value={formState.industry || ''}
                onChange={(e) => setFormState({ ...formState, industry: e.target.value })}
                placeholder="SaaS, E-commerce..."
              />
            </div>
            <div className="space-y-1">
              <Label>Website</Label>
              <Input
                value={formState.website || ''}
                onChange={(e) => setFormState({ ...formState, website: e.target.value })}
                placeholder="https://example.com"
              />
            </div>
            <div className="space-y-1">
              <Label>Company Size</Label>
              <Input
                value={formState.size || ''}
                onChange={(e) => setFormState({ ...formState, size: e.target.value })}
                placeholder="11-50"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Notes</Label>
            <Textarea
              value={formState.notes || ''}
              onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Company'}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Company"
        description={`Delete "${deleteTarget?.name}"?`}
        confirmLabel="Delete"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget._id);
        }}
      />
    </div>
  );
}

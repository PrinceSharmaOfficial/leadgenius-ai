import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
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
import { companiesApi, ContactInput, contactsApi } from '@/services/crmApi';
import type { Contact } from '@/types/crm';

export function ContactsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [q, setQ] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Contact | null>(null);

  const [formState, setFormState] = useState<ContactInput>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    jobTitle: '',
    companyId: '',
    notes: '',
  });

  const { data, isLoading } = useQuery({
    queryKey: ['contacts', q],
    queryFn: () => contactsApi.list({ q, limit: 50 }),
  });

  const { data: companiesRes } = useQuery({
    queryKey: ['companies-options'],
    queryFn: () => companiesApi.list({ limit: 100 }),
  });

  const contacts = data?.data ?? [];

  const saveMutation = useMutation({
    mutationFn: (payload: ContactInput) =>
      editing ? contactsApi.update(editing._id, payload) : contactsApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      setFormOpen(false);
      setEditing(null);
      toast({ title: editing ? 'Contact updated' : 'Contact created', variant: 'success' });
    },
    onError: (err) => {
      toast({
        title: 'Save failed',
        description: err instanceof ApiError ? err.message : 'Unable to save contact.',
        variant: 'error',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => contactsApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      setDeleteTarget(null);
      toast({ title: 'Contact deleted', variant: 'success' });
    },
  });

  const openCreate = () => {
    setEditing(null);
    setFormState({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      jobTitle: '',
      companyId: '',
      notes: '',
    });
    setFormOpen(true);
  };

  const openEdit = (contact: Contact) => {
    setEditing(contact);
    setFormState({
      firstName: contact.firstName,
      lastName: contact.lastName,
      email: contact.email || '',
      phone: contact.phone || '',
      jobTitle: contact.jobTitle || '',
      companyId: contact.companyId?._id || '',
      notes: contact.notes || '',
    });
    setFormOpen(true);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Contacts"
        description="Manage customer profiles, job titles, and linked companies."
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" />
            New Contact
          </Button>
        }
      />

      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search contacts..."
          className="pl-8"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} columns={5} />
      ) : contacts.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No contacts yet"
          description="Add customer contacts and associate them with companies and leads."
          action={
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              Add Contact
            </Button>
          }
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Company</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {contacts.map((c) => (
              <TableRow key={c._id}>
                <TableCell>
                  <div className="font-medium text-sm">
                    {c.firstName} {c.lastName}
                  </div>
                  <div className="text-xs text-muted-foreground">{c.jobTitle || '—'}</div>
                </TableCell>
                <TableCell className="text-xs">{c.email || '—'}</TableCell>
                <TableCell className="text-xs">{c.phone || '—'}</TableCell>
                <TableCell className="text-xs">{c.companyId?.name || '—'}</TableCell>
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
        title={editing ? 'Edit Contact' : 'Create Contact'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate({
              ...formState,
              companyId: formState.companyId || null,
            });
          }}
          className="space-y-3"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>First Name *</Label>
              <Input
                required
                value={formState.firstName}
                onChange={(e) => setFormState({ ...formState, firstName: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Last Name</Label>
              <Input
                value={formState.lastName || ''}
                onChange={(e) => setFormState({ ...formState, lastName: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Email</Label>
              <Input
                type="email"
                value={formState.email || ''}
                onChange={(e) => setFormState({ ...formState, email: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Phone</Label>
              <Input
                value={formState.phone || ''}
                onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Job Title</Label>
              <Input
                value={formState.jobTitle || ''}
                onChange={(e) => setFormState({ ...formState, jobTitle: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Company</Label>
              <select
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                value={formState.companyId || ''}
                onChange={(e) => setFormState({ ...formState, companyId: e.target.value })}
              >
                <option value="">None</option>
                {(companiesRes?.data ?? []).map((comp) => (
                  <option key={comp._id} value={comp._id}>
                    {comp.name}
                  </option>
                ))}
              </select>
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
              {saveMutation.isPending ? 'Saving...' : 'Save Contact'}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Contact"
        description={`Delete ${deleteTarget?.firstName} ${deleteTarget?.lastName}?`}
        confirmLabel="Delete"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget._id);
        }}
      />
    </div>
  );
}

import {
  Shield,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  useToast,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/services/api';
import {
  AuditLogEntry,
  teamApi,
  TeamMember,
  WorkspaceRole,
} from '@/services/teamApi';

export function TeamPage() {
  const { user, activeWorkspace } = useAuth();
  const { toast } = useToast();
  const isAdminOrOwner =
    activeWorkspace?.role === 'Owner' || activeWorkspace?.role === 'Admin';

  const [tab, setTab] = useState<'members' | 'audit'>('members');
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);

  // Invite modal
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'Admin' | 'Employee'>('Employee');
  const [inviting, setInviting] = useState(false);

  // Audit logs
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [resourceFilter, setResourceFilter] = useState('all');

  const loadMembers = useCallback(async () => {
    setLoadingMembers(true);
    try {
      const res = await teamApi.listMembers();
      setMembers(res.data);
    } catch (error) {
      toast({
        title: 'Failed to load team members',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setLoadingMembers(false);
    }
  }, [toast]);

  const loadAuditLogs = useCallback(async () => {
    if (!isAdminOrOwner) return;
    setLoadingLogs(true);
    try {
      const res = await teamApi.listAuditLogs({ resourceType: resourceFilter });
      setLogs(res.data);
    } catch (error) {
      toast({
        title: 'Failed to load audit logs',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setLoadingLogs(false);
    }
  }, [isAdminOrOwner, resourceFilter, toast]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers, activeWorkspace?.id]);

  useEffect(() => {
    if (tab === 'audit' && isAdminOrOwner) {
      loadAuditLogs();
    }
  }, [tab, isAdminOrOwner, loadAuditLogs, activeWorkspace?.id]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviting(true);
    try {
      await teamApi.inviteMember({
        email: inviteEmail.trim(),
        name: inviteName.trim() || undefined,
        role: inviteRole,
      });
      setInviteOpen(false);
      setInviteName('');
      setInviteEmail('');
      setInviteRole('Employee');
      toast({
        title: 'Team member invited',
        description: 'Workspace access and audit log updated.',
        variant: 'success',
      });
      loadMembers();
    } catch (error) {
      toast({
        title: 'Invite failed',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (member: TeamMember, role: WorkspaceRole) => {
    try {
      await teamApi.updateRole(member.membershipId, role);
      setMembers((prev) =>
        prev.map((m) => (m.membershipId === member.membershipId ? { ...m, role } : m))
      );
      toast({ title: `Updated ${member.name}'s role to ${role}`, variant: 'success' });
    } catch (error) {
      toast({
        title: 'Role update failed',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    }
  };

  const handleStatusToggle = async (member: TeamMember) => {
    const nextStatus = member.status === 'suspended' ? 'active' : 'suspended';
    try {
      await teamApi.updateStatus(member.membershipId, nextStatus);
      setMembers((prev) =>
        prev.map((m) =>
          m.membershipId === member.membershipId ? { ...m, status: nextStatus } : m
        )
      );
      toast({
        title: nextStatus === 'suspended' ? 'Member suspended' : 'Member reactivated',
        variant: 'info',
      });
    } catch (error) {
      toast({
        title: 'Status update failed',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    }
  };

  const handleRemove = async (member: TeamMember) => {
    try {
      await teamApi.removeMember(member.membershipId);
      setMembers((prev) => prev.filter((m) => m.membershipId !== member.membershipId));
      toast({ title: `Removed ${member.name} from workspace`, variant: 'info' });
    } catch (error) {
      toast({
        title: 'Removal failed',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    }
  };

  const activeCount = members.filter((m) => m.status === 'active').length;
  const invitedCount = members.filter((m) => m.status === 'invited').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Team &amp; Audit Logs</h1>
          <p className="text-xs text-muted-foreground">
            Manage workspace members, role-based permissions, and security audit trails.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5">
            <button
              type="button"
              onClick={() => setTab('members')}
              className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                tab === 'members'
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Members
            </button>
            {isAdminOrOwner ? (
              <button
                type="button"
                onClick={() => setTab('audit')}
                className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                  tab === 'audit'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Audit Logs
              </button>
            ) : null}
          </div>
          {isAdminOrOwner ? (
            <Button size="sm" onClick={() => setInviteOpen(true)} className="gap-1.5">
              <UserPlus className="h-3.5 w-3.5" />
              Invite Member
            </Button>
          ) : null}
        </div>
      </div>

      {tab === 'members' ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Total Members</p>
                  <p className="mt-1 text-2xl font-semibold">{members.length}</p>
                </div>
                <Users className="h-5 w-5 text-muted-foreground" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Active</p>
                  <p className="mt-1 text-2xl font-semibold">{activeCount}</p>
                </div>
                <UserCheck className="h-5 w-5 text-emerald-500" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Pending Invites</p>
                  <p className="mt-1 text-2xl font-semibold">{invitedCount}</p>
                </div>
                <Shield className="h-5 w-5 text-amber-500" />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Workspace Directory</CardTitle>
              <CardDescription className="text-xs">
                Real-time member roles, statuses, and assigned CRM workload.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {loadingMembers ? (
                <div className="p-4 space-y-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : members.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={Users}
                    title="No team members"
                    description="Invite colleagues to collaborate on leads and pipelines."
                  />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Member</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Workload</TableHead>
                      {isAdminOrOwner ? <TableHead className="text-right">Actions</TableHead> : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {members.map((member) => {
                      const isSelf = member.userId === user?.id;
                      const isOwner = member.role === 'Owner';
                      return (
                        <TableRow key={member.membershipId}>
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                                {member.name.charAt(0).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-medium truncate">
                                  {member.name} {isSelf ? '(You)' : ''}
                                </p>
                                <p className="text-[11px] text-muted-foreground truncate">
                                  {member.email}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            {isAdminOrOwner && !isOwner ? (
                              <select
                                value={member.role}
                                onChange={(e) =>
                                  handleRoleChange(member, e.target.value as WorkspaceRole)
                                }
                                className="h-7 rounded border border-input bg-background px-2 text-xs"
                              >
                                <option value="Admin">Admin</option>
                                <option value="Employee">Employee</option>
                                {activeWorkspace?.role === 'Owner' ? (
                                  <option value="Owner">Owner</option>
                                ) : null}
                              </select>
                            ) : (
                              <Badge variant={isOwner ? 'default' : 'secondary'}>
                                {member.role}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                member.status === 'active'
                                  ? 'success'
                                  : member.status === 'invited'
                                    ? 'warning'
                                    : 'destructive'
                              }
                            >
                              {member.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {member.stats.assignedLeads} leads · {member.stats.convertedLeads} won ·{' '}
                            {member.stats.openTasks} tasks
                          </TableCell>
                          {isAdminOrOwner ? (
                            <TableCell className="text-right">
                              {!isOwner && !isSelf ? (
                                <div className="inline-flex items-center gap-1">
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-7 w-7"
                                    title={
                                      member.status === 'suspended'
                                        ? 'Reactivate member'
                                        : 'Suspend member'
                                    }
                                    onClick={() => handleStatusToggle(member)}
                                  >
                                    {member.status === 'suspended' ? (
                                      <UserCheck className="h-3.5 w-3.5 text-emerald-500" />
                                    ) : (
                                      <UserX className="h-3.5 w-3.5 text-amber-500" />
                                    )}
                                  </Button>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-7 w-7 text-destructive hover:text-destructive"
                                    title="Remove member"
                                    onClick={() => handleRemove(member)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              ) : (
                                <span className="text-[11px] text-muted-foreground">—</span>
                              )}
                            </TableCell>
                          ) : null}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Role Permissions</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-md border border-border p-3 space-y-1">
                <p className="font-semibold">Owner</p>
                <p className="text-muted-foreground">
                  Full workspace control, billing, team &amp; role management, automations, and audit logs.
                </p>
              </div>
              <div className="rounded-md border border-border p-3 space-y-1">
                <p className="font-semibold">Admin</p>
                <p className="text-muted-foreground">
                  Invite members, activate automations, manage pipelines, view audit logs, and access all CRM records.
                </p>
              </div>
              <div className="rounded-md border border-border p-3 space-y-1">
                <p className="font-semibold">Employee</p>
                <p className="text-muted-foreground">
                  Manage leads, contacts, companies, tasks, pipeline deals, and AI sales assistant tools.
                </p>
              </div>
            </CardContent>
          </Card>
        </>
      ) : (
        <Card>
          <CardHeader className="pb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-sm">Security &amp; Activity Audit Logs</CardTitle>
              <CardDescription className="text-xs">
                Immutable workspace audit trail for authentication, team changes, and CRM actions.
              </CardDescription>
            </div>
            <select
              value={resourceFilter}
              onChange={(e) => setResourceFilter(e.target.value)}
              className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="all">All Resources</option>
              <option value="Lead">Leads</option>
              <option value="Membership">Team &amp; Memberships</option>
              <option value="Automation">Automations</option>
              <option value="Workspace">Workspace</option>
            </select>
          </CardHeader>
          <CardContent className="p-0">
            {loadingLogs ? (
              <div className="p-4 space-y-2">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : logs.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={ShieldAlert}
                  title="No audit logs found"
                  description="Events will appear here as your team creates leads, invites members, or updates workflows."
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Actor</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Resource</TableHead>
                    <TableHead>Details</TableHead>
                    <TableHead className="text-right">Timestamp</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((entry) => (
                    <TableRow key={entry._id}>
                      <TableCell className="text-xs font-medium">
                        {entry.actorId?.name ?? 'System'}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-mono text-[11px]">
                          {entry.action}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {entry.resourceType}
                      </TableCell>
                      <TableCell className="text-[11px] text-muted-foreground max-w-xs truncate">
                        {entry.metadata ? JSON.stringify(entry.metadata) : '—'}
                      </TableCell>
                      <TableCell className="text-right text-[11px] text-muted-foreground">
                        {new Date(entry.createdAt).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Invite Member Dialog */}
      <Dialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        title="Invite Team Member"
        description="Add an existing user immediately or create an invitation for a new teammate."
      >
        <form onSubmit={handleInvite} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="invite-email">Email Address</Label>
            <Input
              id="invite-email"
              type="email"
              placeholder="colleague@company.com"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="invite-name">Name (Optional for existing users)</Label>
            <Input
              id="invite-name"
              placeholder="e.g. Priya Sharma"
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="invite-role">Workspace Role</Label>
            <select
              id="invite-role"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as 'Admin' | 'Employee')}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm"
            >
              <option value="Employee">Employee</option>
              <option value="Admin">Admin</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={inviting}>
              {inviting ? 'Inviting...' : 'Send Invite'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

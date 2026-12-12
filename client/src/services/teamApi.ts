import { apiRequest } from './api';

export type WorkspaceRole = 'Owner' | 'Admin' | 'Employee';
export type MembershipStatus = 'active' | 'invited' | 'suspended';

export interface TeamMember {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  status: MembershipStatus;
  joinedAt?: string;
  lastLoginAt?: string | null;
  stats: {
    assignedLeads: number;
    convertedLeads: number;
    openTasks: number;
  };
}

export interface AuditLogEntry {
  _id: string;
  actorId?: {
    _id: string;
    name: string;
    email: string;
  } | null;
  action: string;
  resourceType: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  createdAt: string;
}

export const teamApi = {
  listMembers: () => apiRequest<TeamMember[]>('/settings/team'),

  inviteMember: (payload: {
    email: string;
    name?: string;
    role: 'Admin' | 'Employee';
  }) =>
    apiRequest<TeamMember>('/settings/team/invite', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateRole: (membershipId: string, role: WorkspaceRole) =>
    apiRequest<{ membershipId: string; role: WorkspaceRole }>(
      `/settings/team/${membershipId}/role`,
      {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      }
    ),

  updateStatus: (membershipId: string, status: 'active' | 'suspended') =>
    apiRequest<{ membershipId: string; status: MembershipStatus }>(
      `/settings/team/${membershipId}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }
    ),

  removeMember: (membershipId: string) =>
    apiRequest<{ membershipId: string }>(`/settings/team/${membershipId}`, {
      method: 'DELETE',
    }),

  listAuditLogs: (params?: { resourceType?: string; page?: number }) => {
    const query = new URLSearchParams();
    if (params?.resourceType && params.resourceType !== 'all') {
      query.set('resourceType', params.resourceType);
    }
    if (params?.page) {
      query.set('page', String(params.page));
    }
    const qs = query.toString();
    return apiRequest<AuditLogEntry[]>(`/settings/audit-logs${qs ? `?${qs}` : ''}`);
  },
};

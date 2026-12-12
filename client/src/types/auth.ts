export type WorkspaceRole = 'Owner' | 'Admin' | 'Employee';
export type WorkspacePlan = 'free' | 'pro' | 'enterprise';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  isEmailVerified: boolean;
  lastLoginAt?: string;
  createdAt?: string;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  plan: WorkspacePlan;
  role: WorkspaceRole;
  settings: {
    currency: string;
    timezone: string;
  };
}

export interface AuthSessionPayload {
  user: AuthUser;
  workspaces: WorkspaceSummary[];
  activeWorkspace: WorkspaceSummary | null;
}

import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { createContext, useContext } from 'react';
import { authApi, workspaceApi } from '@/services/api';
import type { AuthSessionPayload, AuthUser, WorkspaceSummary } from '@/types/auth';

interface AuthContextValue {
  user: AuthUser | null;
  workspaces: WorkspaceSummary[];
  activeWorkspace: WorkspaceSummary | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (payload: { email: string; password: string }) => Promise<AuthSessionPayload>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    workspaceName?: string;
  }) => Promise<AuthSessionPayload>;
  logout: () => Promise<void>;
  createWorkspace: (payload: { name: string }) => Promise<WorkspaceSummary>;
  switchWorkspace: (workspaceId: string) => Promise<WorkspaceSummary>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const AUTH_QUERY_KEY = ['auth-session'];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: AUTH_QUERY_KEY,
    queryFn: async () => {
      try {
        const res = await authApi.me();
        return res.data;
      } catch {
        return null;
      }
    },
    retry: false,
    staleTime: 60_000,
  });

  const refreshSession = async () => {
    await queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
  };

  const login = async (payload: { email: string; password: string }) => {
    const res = await authApi.login(payload);
    queryClient.setQueryData(AUTH_QUERY_KEY, res.data);
    return res.data;
  };

  const register = async (payload: {
    name: string;
    email: string;
    password: string;
    workspaceName?: string;
  }) => {
    const res = await authApi.register(payload);
    queryClient.setQueryData(AUTH_QUERY_KEY, res.data);
    return res.data;
  };

  const logout = async () => {
    await authApi.logout();
    queryClient.setQueryData(AUTH_QUERY_KEY, null);
    queryClient.clear();
  };

  const createWorkspace = async (payload: { name: string }) => {
    const res = await workspaceApi.create(payload);
    await queryClient.invalidateQueries();
    return res.data;
  };

  const switchWorkspace = async (workspaceId: string) => {
    const res = await workspaceApi.switch(workspaceId);
    await queryClient.invalidateQueries();
    return res.data;
  };

  return (
    <AuthContext.Provider
      value={{
        user: data?.user ?? null,
        workspaces: data?.workspaces ?? [],
        activeWorkspace: data?.activeWorkspace ?? null,
        isLoading,
        isAuthenticated: Boolean(data?.user),
        login,
        register,
        logout,
        createWorkspace,
        switchWorkspace,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

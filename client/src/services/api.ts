import type { AuthSessionPayload, AuthUser, WorkspaceSummary } from '@/types/auth';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code?: string;
  public readonly errors?: Record<string, string[]>;

  constructor(
    message: string,
    status: number,
    code?: string,
    errors?: Record<string, string[]>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export interface ApiEnvelope<T, M = Record<string, unknown>> {
  success: boolean;
  message: string;
  data: T;
  meta?: M;
}

export async function apiRequest<T, M = Record<string, unknown>>(
  path: string,
  options: RequestInit = {},
  retryOnAuth = true
): Promise<ApiEnvelope<T, M>> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (response.status === 401 && retryOnAuth && !path.startsWith('/auth/')) {
    const refreshRes = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    if (refreshRes.ok) {
      return apiRequest<T, M>(path, options, false);
    }
  }

  const body = await response.json().catch(() => ({
    success: false,
    message: `Request failed with status ${response.status}`,
  }));

  if (!response.ok) {
    throw new ApiError(
      body.message || `Request failed (${response.status})`,
      response.status,
      body.code,
      body.errors
    );
  }

  return body as ApiEnvelope<T, M>;
}

export interface HealthData {
  service: string;
  version: string;
  status: string;
  environment: string;
  uptimeSeconds: number;
  timestamp: string;
  database: {
    status: string;
  };
}

export function fetchApiHealth() {
  return apiRequest<HealthData>('/health', { method: 'GET' }, false);
}

export const authApi = {
  me: () => apiRequest<AuthSessionPayload>('/auth/me', { method: 'GET' }, false),
  login: (payload: { email: string; password: string }) =>
    apiRequest<AuthSessionPayload>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  register: (payload: {
    name: string;
    email: string;
    password: string;
    workspaceName?: string;
  }) =>
    apiRequest<AuthSessionPayload>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => apiRequest<null>('/auth/logout', { method: 'POST' }, false),
  forgotPassword: (payload: { email: string }) =>
    apiRequest<{ resetTokenPreview?: string } | null>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  resetPassword: (payload: { token: string; password: string }) =>
    apiRequest<{ reset: boolean }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateProfile: (payload: { name: string }) =>
    apiRequest<AuthUser>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};

export const workspaceApi = {
  list: () => apiRequest<WorkspaceSummary[]>('/workspaces', { method: 'GET' }),
  create: (payload: { name: string; currency?: string; timezone?: string }) =>
    apiRequest<WorkspaceSummary>('/workspaces', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  switch: (workspaceId: string) =>
    apiRequest<WorkspaceSummary>(`/workspaces/${workspaceId}/switch`, {
      method: 'POST',
    }),
};

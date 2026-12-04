import type {
  AdminOverviewData,
  SystemStatus,
  UserPreferences,
  UserProfile,
  WebsiteItem,
} from '../types';

export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;

  constructor(message: string, status: number, data: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'WebLocker');

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = { error: text };
    }
  }

  if (!res.ok) {
    const msg =
      typeof parsed.error === 'string'
        ? parsed.error
        : `Request failed (${res.status})`;
    throw new ApiError(msg, res.status, parsed);
  }

  return parsed as T;
}

export function sanitizeExternalUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function formatRelativeDate(iso: string | null): string {
  if (!iso) return 'Never';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const api = {
  getSession() {
    return request<{ user: UserProfile | null; system: SystemStatus }>('/api/auth/me');
  },
  register(payload: { fullName: string; email: string; password: string }) {
    return request<{
      message: string;
      email: string;
      emailDeliveryMode: 'smtp' | 'local-preview';
      demoPreviewOtp?: string;
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  verifyOtp(payload: { email: string; code: string }) {
    return request<{ message: string; user: UserProfile }>('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  resendOtp(payload: { email: string }) {
    return request<{
      message: string;
      emailDeliveryMode: 'smtp' | 'local-preview';
      demoPreviewOtp?: string;
    }>('/api/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  login(payload: { email: string; password: string }) {
    return request<{ user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  startDemoSession() {
    return request<{ user: UserProfile }>('/api/auth/demo', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  forgotPassword(payload: { email: string }) {
    return request<{
      message: string;
      emailDeliveryMode: 'smtp' | 'local-preview';
      demoPreviewOtp?: string;
    }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  resetPassword(payload: { email: string; code: string; newPassword: string }) {
    return request<{ message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  logout() {
    return request<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  updateProfile(payload: { fullName?: string; preferences?: Partial<UserPreferences> }) {
    return request<{ user: UserProfile }>('/api/account/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  changePassword(payload: { currentPassword: string; newPassword: string }) {
    return request<{ message: string }>('/api/account/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  listWebsites() {
    return request<{ websites: WebsiteItem[] }>('/api/websites');
  },
  addWebsite(payload: {
    ownerEmail: string;
    name: string;
    url: string;
    lockPassword: string;
    confirmPassword: string;
  }) {
    return request<{ website: WebsiteItem }>('/api/websites', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateWebsite(
    id: string,
    payload: {
      ownerEmail?: string;
      name?: string;
      url?: string;
      lockPassword?: string;
      confirmPassword?: string;
    },
  ) {
    return request<{ website: WebsiteItem }>(`/api/websites/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  deleteWebsite(id: string) {
    return request<{ ok: boolean }>(`/api/websites/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: JSON.stringify({}),
    });
  },
  unlockWebsite(id: string, password: string) {
    return request<{
      verified: boolean;
      gatewayToken: string;
      targetUrl: string;
      siteName: string;
      website: WebsiteItem;
    }>(`/api/websites/${encodeURIComponent(id)}/unlock`, {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },
  claimAdmin(passcode: string) {
    return request<{ user: UserProfile; message: string }>('/api/admin/claim', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
  },
  elevateAdmin(passcode: string) {
    return request<{ user: UserProfile; message: string }>('/api/admin/elevate', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
  },
  getAdminOverview() {
    return request<AdminOverviewData>('/api/admin/overview');
  },
  updateUserStatus(id: string, status: 'active' | 'suspended') {
    return request<{ ok: boolean; status: 'active' | 'suspended' }>(
      `/api/admin/users/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
    );
  },
  updateUserRole(id: string, role: 'user' | 'admin') {
    return request<{ ok: boolean; role: 'user' | 'admin' }>(
      `/api/admin/users/${encodeURIComponent(id)}/role`,
      {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      },
    );
  },
  deleteUser(id: string) {
    return request<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: JSON.stringify({}),
    });
  },
};

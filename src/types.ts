export type UserRole = 'user' | 'admin';
export type AccountStatus = 'active' | 'suspended';

export interface UserPreferences {
  confirmBeforeLaunch: boolean;
  strictSessionTimeout: boolean;
  notifyOnFailedUnlock: boolean;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  emailVerified: boolean;
  isDemo: boolean;
  preferences: UserPreferences;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface SystemStatus {
  emailDeliveryMode: 'smtp' | 'local-preview';
  adminExists: boolean;
  adminClaimAvailable: boolean;
  envAdminPasscodeConfigured: boolean;
}

export interface WebsiteItem {
  id: string;
  ownerEmail: string;
  name: string;
  url: string;
  isLocked: boolean;
  failedUnlockAttempts: number;
  lockoutUntil: number | null;
  unlockCount: number;
  lastUnlockedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUserSummary extends UserProfile {
  websiteCount: number;
  totalUnlocks: number;
}

export interface SecurityLogItem {
  id: string;
  userId: string | null;
  actorEmail: string;
  eventType: string;
  target: string;
  detail: string;
  severity: 'info' | 'warning' | 'critical';
  ipAddress: string;
  createdAt: string;
}

export interface AdminOverviewData {
  stats: {
    totalUsers: number;
    verifiedUsers: number;
    suspendedUsers: number;
    totalWebsites: number;
    totalUnlocks: number;
    activeLockouts: number;
  };
  topDomains: Array<{ domain: string; count: number }>;
  users: AdminUserSummary[];
  logs: SecurityLogItem[];
}

export type AuthScreenMode =
  | 'login'
  | 'register'
  | 'verify-otp'
  | 'forgot-password'
  | 'reset-password';

export type DashboardTab = 'locker' | 'profile' | 'settings' | 'admin';
export type AppRoute = 'landing' | 'auth' | 'dashboard';

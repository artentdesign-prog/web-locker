import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { api, formatRelativeDate } from '../lib/api';
import type {
  AdminOverviewData,
  AdminUserSummary,
  SystemStatus,
  UserProfile,
} from '../types';

interface AdminDashboardViewProps {
  user: UserProfile;
  systemStatus: SystemStatus;
  onUserUpdated: (user: UserProfile) => void;
  onSystemRefresh: () => Promise<void>;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  user,
  systemStatus,
  onUserUpdated,
  onSystemRefresh,
}) => {
  const [passcode, setPasscode] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');

  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [userSearch, setUserSearch] = useState('');
  const [logFilter, setLogFilter] = useState<'all' | 'auth' | 'unlock' | 'admin' | 'alerts'>('all');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [pendingDeleteUser, setPendingDeleteUser] = useState<AdminUserSummary | null>(null);

  const fetchOverview = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await api.getAdminOverview();
      setOverview(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load admin overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user.role === 'admin') {
      void fetchOverview();
    }
  }, [user.role]);

  const handleClaimOrElevate = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    setAuthLoading(true);
    try {
      const res = systemStatus.adminClaimAvailable
        ? await api.claimAdmin(passcode)
        : await api.elevateAdmin(passcode);
      onUserUpdated(res.user);
      await onSystemRefresh();
      setPasscode('');
      setAuthSuccess(res.message);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Admin authorization failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleToggleStatus = async (target: AdminUserSummary) => {
    setBusyUserId(target.id);
    setLoadError('');
    try {
      const nextStatus = target.status === 'active' ? 'suspended' : 'active';
      await api.updateUserStatus(target.id, nextStatus);
      await fetchOverview();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not update account status.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleToggleRole = async (target: AdminUserSummary) => {
    setBusyUserId(target.id);
    setLoadError('');
    try {
      const nextRole = target.role === 'admin' ? 'user' : 'admin';
      await api.updateUserRole(target.id, nextRole);
      await fetchOverview();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not update user role.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!pendingDeleteUser) return;
    setBusyUserId(pendingDeleteUser.id);
    setLoadError('');
    try {
      await api.deleteUser(pendingDeleteUser.id);
      setPendingDeleteUser(null);
      await fetchOverview();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not delete user.');
    } finally {
      setBusyUserId(null);
    }
  };

  const filteredUsers = useMemo(() => {
    if (!overview) return [];
    const q = userSearch.trim().toLowerCase();
    if (!q) return overview.users;
    return overview.users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q),
    );
  }, [overview, userSearch]);

  const filteredLogs = useMemo(() => {
    if (!overview) return [];
    return overview.logs.filter((log) => {
      if (logFilter === 'all') return true;
      if (logFilter === 'alerts') return log.severity === 'warning' || log.severity === 'critical';
      if (logFilter === 'auth') {
        return [
          'REGISTER',
          'OTP_VERIFIED',
          'LOGIN_SUCCESS',
          'LOGIN_FAILED',
          'LOGIN_LOCKOUT',
          'LOGOUT',
          'PASSWORD_RESET',
          'PASSWORD_CHANGED',
          'DEMO_SESSION',
        ].includes(log.eventType);
      }
      if (logFilter === 'unlock') {
        return [
          'UNLOCK_SUCCESS',
          'UNLOCK_FAILED',
          'UNLOCK_LOCKOUT',
          'SITE_ADDED',
          'SITE_UPDATED',
          'SITE_DELETED',
        ].includes(log.eventType);
      }
      if (logFilter === 'admin') {
        return log.eventType.startsWith('ADMIN_');
      }
      return true;
    });
  }, [overview, logFilter]);

  // Access gate for non-admin users
  if (user.role !== 'admin') {
    return (
      <div className="max-w-xl mx-auto rounded-xl border border-white/[0.08] bg-[#142138] p-7 sm:p-8 space-y-5">
        <div className="flex items-start gap-3">
          <Shield className="h-6 w-6 text-[#3978F6] shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              {systemStatus.adminClaimAvailable
                ? 'First-Run Administrator Setup'
                : 'Administrator Access Required'}
            </h2>
            <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
              {user.isDemo
                ? 'Demo Mode accounts cannot access or claim administrator privileges. Sign in with a verified personal account to continue.'
                : systemStatus.adminClaimAvailable
                  ? 'No administrator has been configured yet. Set an 8+ character administrator passcode to claim initial admin privileges for your account.'
                  : 'Only authorized administrators can view platform statistics, manage user accounts, and audit security logs. Enter the server administrator passcode below to elevate your account.'}
            </p>
          </div>
        </div>

        {!user.isDemo && (
          <form onSubmit={handleClaimOrElevate} className="space-y-4 pt-2">
            <div>
              <label
                htmlFor="admin-passcode-input"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                {systemStatus.adminClaimAvailable
                  ? 'Create Administrator Passcode (8+ characters)'
                  : 'Administrator Passcode'}
              </label>
              <div className="relative">
                <KeyRound className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-passcode-input"
                  type="password"
                  required
                  minLength={systemStatus.adminClaimAvailable ? 8 : 1}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder={
                    systemStatus.adminClaimAvailable
                      ? 'Choose a strong setup passcode'
                      : 'Enter administrator passcode'
                  }
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#0B1220] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                />
              </div>
            </div>

            {authError && (
              <p className="text-xs text-rose-300" role="alert">
                {authError}
              </p>
            )}
            {authSuccess && (
              <p className="text-xs text-[#35C98A]" role="status">
                {authSuccess}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="px-5 py-2.5 rounded-lg bg-[#3978F6] hover:bg-[#2E66D8] text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
            >
              {authLoading
                ? 'Verifying...'
                : systemStatus.adminClaimAvailable
                  ? 'Claim Administrator Role'
                  : 'Verify & Access Admin Panel'}
            </button>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white tracking-tight">
            Administrator Security Console
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Monitor registered users, website entry volume, account status, and security activity.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchOverview()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/15 bg-[#142138] hover:bg-[#1B2C4A] text-white text-xs sm:text-sm font-medium transition-colors self-start sm:self-auto cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Telemetry</span>
        </button>
      </div>

      {loadError && (
        <div
          className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
          role="alert"
        >
          {loadError}
        </div>
      )}

      {/* Admin KPI Strip */}
      {overview && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 border border-white/[0.08] rounded-xl bg-[#142138] divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08]">
            <div className="p-5">
              <p className="text-xs text-slate-400">Registered Users</p>
              <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
                {overview.stats.totalUsers}
              </p>
              <p className="text-xs text-[#35C98A] mt-1 tabular-nums">
                {overview.stats.verifiedUsers} verified
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-slate-400">Saved Websites</p>
              <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
                {overview.stats.totalWebsites}
              </p>
              <p className="text-xs text-slate-400 mt-1">Across all lockers</p>
            </div>
            <div className="p-5">
              <p className="text-xs text-slate-400">Gateway Unlocks</p>
              <p className="font-display text-2xl font-bold text-[#35C98A] tabular-nums mt-1">
                {overview.stats.totalUnlocks}
              </p>
              <p className="text-xs text-slate-400 mt-1">Verified launches</p>
            </div>
            <div className="p-5">
              <p className="text-xs text-slate-400">Suspended Accounts</p>
              <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
                {overview.stats.suspendedUsers}
              </p>
              <p className="text-xs text-slate-400 mt-1">Access blocked</p>
            </div>
            <div className="p-5">
              <p className="text-xs text-slate-400">Active Lockouts</p>
              <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
                {overview.stats.activeLockouts}
              </p>
              <p className="text-xs text-slate-400 mt-1">Brute-force guards</p>
            </div>
          </div>

          {/* Website Entry Statistics */}
          <div className="rounded-xl border border-white/[0.08] bg-[#142138] p-6">
            <div className="flex items-center gap-2.5 mb-4">
              <BarChart3 className="h-5 w-5 text-[#3978F6]" />
              <h2 className="font-display text-lg font-bold text-white">
                Website Entry Statistics
              </h2>
            </div>
            {overview.topDomains.length === 0 ? (
              <p className="text-sm text-slate-400">
                No website entries have been saved across user lockers yet.
              </p>
            ) : (
              <div className="space-y-3">
                {overview.topDomains.map((item) => {
                  const maxCount = Math.max(...overview.topDomains.map((d) => d.count), 1);
                  const pct = Math.round((item.count / maxCount) * 100);
                  return (
                    <div key={item.domain} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="font-mono text-slate-200">{item.domain}</span>
                        <span className="font-mono text-slate-300 tabular-nums">
                          {item.count} {item.count === 1 ? 'entry' : 'entries'}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#0B1220] overflow-hidden">
                        <div
                          className="h-full bg-[#3978F6] rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* User Management */}
          <div className="rounded-xl border border-white/[0.08] bg-[#142138] overflow-hidden">
            <div className="p-6 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Users className="h-5 w-5 text-[#35C98A]" />
                <h2 className="font-display text-lg font-bold text-white">User Management</h2>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Filter users..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B1220] border border-white/10 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs font-medium text-slate-400 bg-[#0F192D]">
                    <th className="py-3 px-5">User</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Account Status</th>
                    <th className="py-3 px-4 text-right">Sites</th>
                    <th className="py-3 px-4 text-right">Unlocks</th>
                    <th className="py-3 px-4">Last Login</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-xs sm:text-sm">
                  {filteredUsers.map((u) => {
                    const isSelf = u.id === user.id;
                    const busy = busyUserId === u.id;
                    return (
                      <tr key={u.id} className="hover:bg-white/[0.02]">
                        <td className="py-3.5 px-5">
                          <p className="font-semibold text-white">{u.fullName}</p>
                          <p className="font-mono text-xs text-slate-400">{u.email}</p>
                        </td>
                        <td className="py-3.5 px-4 text-slate-200 capitalize">
                          {u.isDemo ? 'Demo' : u.role}
                        </td>
                        <td className="py-3.5 px-4">
                          {u.status === 'active' ? (
                            <span className="inline-flex items-center gap-1.5 text-[#35C98A] font-medium">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-rose-400 font-medium">
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Suspended
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-200">
                          {u.websiteCount}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-200">
                          {u.totalUnlocks}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-400 whitespace-nowrap">
                          {formatRelativeDate(u.lastLoginAt)}
                        </td>
                        <td className="py-3.5 px-5">
                          <div className="flex items-center justify-end gap-2">
                            {!isSelf && (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleToggleStatus(u)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-white/10 bg-[#0B1220] hover:bg-[#101A2E] text-xs text-slate-200 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                                >
                                  {u.status === 'active' ? (
                                    <>
                                      <UserX className="h-3.5 w-3.5 text-amber-400" />
                                      <span>Suspend</span>
                                    </>
                                  ) : (
                                    <>
                                      <UserCheck className="h-3.5 w-3.5 text-[#35C98A]" />
                                      <span>Activate</span>
                                    </>
                                  )}
                                </button>
                                {!u.isDemo && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void handleToggleRole(u)}
                                    className="px-2.5 py-1.5 rounded-md border border-white/10 bg-[#0B1220] hover:bg-[#101A2E] text-xs text-slate-200 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                                  >
                                    {u.role === 'admin' ? 'Set User' : 'Make Admin'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => setPendingDeleteUser(u)}
                                  aria-label={`Delete ${u.email}`}
                                  className="p-1.5 rounded-md border border-rose-500/25 bg-[#0B1220] hover:bg-rose-500/15 text-rose-300 cursor-pointer disabled:opacity-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                            {isSelf && <span className="text-xs text-slate-500">Current session</span>}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Security Activity Logs */}
          <div className="rounded-xl border border-white/[0.08] bg-[#142138] overflow-hidden">
            <div className="p-6 border-b border-white/[0.08] flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Activity className="h-5 w-5 text-[#3978F6]" />
                <h2 className="font-display text-lg font-bold text-white">
                  Security Activity Logs
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0B1220] border border-white/[0.08]">
                {(
                  [
                    { id: 'all', label: 'All Events' },
                    { id: 'auth', label: 'Auth' },
                    { id: 'unlock', label: 'Gateway' },
                    { id: 'admin', label: 'Admin' },
                    { id: 'alerts', label: 'Warnings' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLogFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      logFilter === tab.id
                        ? 'bg-[#3978F6] text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredLogs.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                No security events recorded for this filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-xs font-medium text-slate-400 bg-[#0F192D]">
                      <th className="py-3 px-5">Timestamp</th>
                      <th className="py-3 px-4">Severity</th>
                      <th className="py-3 px-4">Event</th>
                      <th className="py-3 px-4">Actor</th>
                      <th className="py-3 px-4">Details</th>
                      <th className="py-3 px-5">IP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-xs">
                    {filteredLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-white/[0.02]">
                        <td className="py-3 px-5 font-mono text-slate-400 whitespace-nowrap tabular-nums">
                          {formatRelativeDate(log.createdAt)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-medium">
                          {log.severity === 'critical' ? (
                            <span className="text-rose-400">Critical</span>
                          ) : log.severity === 'warning' ? (
                            <span className="text-amber-300">Warning</span>
                          ) : (
                            <span className="text-[#35C98A]">Info</span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-200 whitespace-nowrap">
                          {log.eventType}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">
                          {log.actorEmail}
                        </td>
                        <td className="py-3 px-4 text-slate-300 min-w-[240px]">
                          <span className="text-white font-medium">{log.target}</span>
                          <span className="mx-1.5 text-slate-500">·</span>
                          <span>{log.detail}</span>
                        </td>
                        <td className="py-3 px-5 font-mono text-slate-400 whitespace-nowrap">
                          {log.ipAddress}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Delete User Confirmation Modal */}
      {pendingDeleteUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#142138] p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display text-lg font-bold text-white">
                  Delete {pendingDeleteUser.fullName}?
                </h3>
                <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
                  This permanently removes{' '}
                  <span className="font-mono text-white">{pendingDeleteUser.email}</span> and all{' '}
                  <span className="font-mono text-white">{pendingDeleteUser.websiteCount}</span>{' '}
                  saved website records in their locker.
                </p>
              </div>
            </div>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingDeleteUser(null)}
                className="px-4 py-2 rounded-lg border border-white/15 bg-[#0B1220] text-slate-200 text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteUser()}
                disabled={busyUserId === pendingDeleteUser.id}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                Delete Account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

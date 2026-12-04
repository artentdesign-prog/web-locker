import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Globe,
  Info,
  KeyRound,
  Lock,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  User,
  X,
} from 'lucide-react';
import { WebLockerLogo } from './WebLockerLogo';
import {
  DeleteConfirmModal,
  UnlockGatewayModal,
  WebsiteFormModal,
} from './WebsiteModals';
import { AdminDashboardView } from './AdminDashboardView';
import { api, formatRelativeDate } from '../lib/api';
import type {
  DashboardTab,
  SystemStatus,
  UserProfile,
  WebsiteItem,
} from '../types';

interface DashboardViewProps {
  user: UserProfile;
  systemStatus: SystemStatus;
  onUserUpdated: (user: UserProfile) => void;
  onSystemRefresh: () => Promise<void>;
  onLogout: () => Promise<void>;
  onNavigateLanding: () => void;
}

const MUSE_EXAMPLE_SITE: WebsiteItem = {
  id: 'example-muse-ai',
  ownerEmail: 'user@example.com',
  name: 'Muse.ai',
  url: 'https://muse.ai',
  isLocked: true,
  failedUnlockAttempts: 0,
  lockoutUntil: null,
  unlockCount: 0,
  lastUnlockedAt: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  systemStatus,
  onUserUpdated,
  onSystemRefresh,
  onLogout,
  onNavigateLanding,
}) => {
  const [activeTab, setActiveTab] = useState<DashboardTab>('locker');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [websites, setWebsites] = useState<WebsiteItem[]>([]);
  const [loadingSites, setLoadingSites] = useState(true);
  const [sitesError, setSitesError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'locked' | 'cooldown'>('all');

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<'add' | 'edit'>('add');
  const [editingSite, setEditingSite] = useState<WebsiteItem | null>(null);
  const [templateSite, setTemplateSite] = useState<{ name: string; url: string } | null>(null);

  const [unlockTarget, setUnlockTarget] = useState<WebsiteItem | null>(null);
  const [unlockIsExample, setUnlockIsExample] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<WebsiteItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Profile & Settings forms
  const [profileName, setProfileName] = useState(user.fullName);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmNewPass, setConfirmNewPass] = useState('');
  const [passMessage, setPassMessage] = useState('');
  const [passError, setPassError] = useState('');
  const [passSaving, setPassSaving] = useState(false);

  useEffect(() => {
    setProfileName(user.fullName);
  }, [user.fullName]);

  const loadWebsites = async () => {
    setLoadingSites(true);
    setSitesError('');
    try {
      const res = await api.listWebsites();
      setWebsites(res.websites);
    } catch (err) {
      setSitesError(err instanceof Error ? err.message : 'Unable to load saved websites.');
    } finally {
      setLoadingSites(false);
    }
  };

  useEffect(() => {
    void loadWebsites();
  }, [user.id]);

  const nowTs = Date.now();
  const filteredWebsites = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return websites.filter((site) => {
      const inCooldown = site.lockoutUntil !== null && site.lockoutUntil > nowTs;
      if (statusFilter === 'cooldown' && !inCooldown) return false;
      if (statusFilter === 'locked' && inCooldown) return false;
      if (!q) return true;
      return (
        site.name.toLowerCase().includes(q) ||
        site.url.toLowerCase().includes(q) ||
        site.ownerEmail.toLowerCase().includes(q)
      );
    });
  }, [websites, searchQuery, statusFilter, nowTs]);

  const hasMuseSaved = useMemo(
    () =>
      websites.some(
        (w) =>
          w.url.toLowerCase().includes('muse.ai') || w.name.toLowerCase() === 'muse.ai',
      ),
    [websites],
  );

  const totalUnlocks = useMemo(
    () => websites.reduce((sum, s) => sum + s.unlockCount, 0),
    [websites],
  );

  const activeCooldownCount = useMemo(
    () => websites.filter((s) => s.lockoutUntil !== null && s.lockoutUntil > nowTs).length,
    [websites, nowTs],
  );

  const handleWebsiteSaved = (saved: WebsiteItem, mode: 'add' | 'edit') => {
    if (mode === 'add') {
      setWebsites((prev) => [saved, ...prev]);
    } else {
      setWebsites((prev) => prev.map((item) => (item.id === saved.id ? saved : item)));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteWebsite(deleteTarget.id);
      setWebsites((prev) => prev.filter((w) => w.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setSitesError(err instanceof Error ? err.message : 'Could not delete website.');
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMessage('');
    try {
      const res = await api.updateProfile({ fullName: profileName.trim() });
      onUserUpdated(res.user);
      setProfileMessage('Profile details updated.');
    } catch (err) {
      setProfileMessage(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleTogglePreference = async (
    key: keyof UserProfile['preferences'],
    value: boolean,
  ) => {
    try {
      const res = await api.updateProfile({
        preferences: { ...user.preferences, [key]: value },
      });
      onUserUpdated(res.user);
    } catch {
      // ignore transient error
    }
  };

  const handleChangeMasterPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError('');
    setPassMessage('');
    if (newPass !== confirmNewPass) {
      setPassError('New password and confirmation do not match.');
      return;
    }
    setPassSaving(true);
    try {
      const res = await api.changePassword({
        currentPassword: currentPass,
        newPassword: newPass,
      });
      setCurrentPass('');
      setNewPass('');
      setConfirmNewPass('');
      setPassMessage(res.message);
    } catch (err) {
      setPassError(err instanceof Error ? err.message : 'Password change failed.');
    } finally {
      setPassSaving(false);
    }
  };

  const navItems: Array<{
    id: DashboardTab;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'locker', label: 'My Locker', icon: <Lock className="h-4 w-4" /> },
    { id: 'profile', label: 'Account Profile', icon: <User className="h-4 w-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="h-4 w-4" /> },
    {
      id: 'admin',
      label: user.role === 'admin' ? 'Admin Panel' : 'Admin Access',
      icon: <Shield className="h-4 w-4" />,
    },
  ];

  return (
    <div className="min-h-screen bg-[#0B1220] text-slate-100 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[260px] lg:flex-col lg:fixed lg:inset-y-0 border-r border-white/[0.08] bg-[#0E1729]">
        <div className="h-16 px-6 border-b border-white/[0.08] flex items-center justify-between">
          <button
            type="button"
            onClick={onNavigateLanding}
            className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3978F6] rounded-md"
          >
            <WebLockerLogo size="sm" />
          </button>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-1.5" aria-label="Dashboard navigation">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#3978F6] text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/[0.08] space-y-3">
          <div className="px-2">
            <p className="text-sm font-semibold text-white truncate">{user.fullName}</p>
            <p className="text-xs text-slate-400 truncate">{user.email}</p>
            <p className="text-xs text-[#35C98A] mt-1">
              {user.isDemo
                ? 'Demo Mode Account'
                : user.role === 'admin'
                  ? 'Verified Administrator'
                  : 'Verified Locker Owner'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onLogout()}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-white/10 bg-[#142138] hover:bg-[#1B2C4A] text-slate-200 text-xs font-medium transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header + Drawer */}
      <div className="lg:hidden sticky top-0 z-40 border-b border-white/[0.08] bg-[#0E1729]/95 backdrop-blur-md">
        <div className="px-4 h-16 flex items-center justify-between gap-4">
          <button type="button" onClick={onNavigateLanding} className="cursor-pointer">
            <WebLockerLogo size="sm" />
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setFormMode('add');
                setEditingSite(null);
                setTemplateSite(null);
                setFormOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#3978F6] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Website</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="Toggle dashboard menu"
              className="h-10 w-10 inline-flex items-center justify-center rounded-lg border border-white/10 bg-[#142138] text-slate-200 cursor-pointer"
            >
              {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <div className="border-t border-white/[0.08] bg-[#142138] px-4 py-3 space-y-1.5">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium ${
                  activeTab === item.id
                    ? 'bg-[#3978F6] text-white'
                    : 'text-slate-200 hover:bg-white/5'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
            <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-white truncate">{user.fullName}</p>
                <p className="text-xs text-slate-400 truncate">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => void onLogout()}
                className="px-3 py-2 rounded-lg border border-white/15 bg-[#0B1220] text-xs font-medium text-slate-200 whitespace-nowrap shrink-0"
              >
                Sign Out
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-[260px] flex flex-col min-w-0">
        {/* Desktop Top Context Bar */}
        <header className="hidden lg:flex h-16 px-8 border-b border-white/[0.08] bg-[#0B1220]/90 items-center justify-between gap-6 sticky top-0 z-30 backdrop-blur-md">
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <span>WebLocker</span>
            <span aria-hidden="true">/</span>
            <span className="text-white font-medium">
              {activeTab === 'locker' && 'My Locker'}
              {activeTab === 'profile' && 'Account Profile'}
              {activeTab === 'settings' && 'Settings'}
              {activeTab === 'admin' && 'Admin Panel'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {activeTab === 'locker' && (
              <button
                type="button"
                onClick={() => {
                  setFormMode('add');
                  setEditingSite(null);
                  setTemplateSite(null);
                  setFormOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#3978F6] hover:bg-[#2E66D8] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Add Website</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1200px] w-full mx-auto space-y-6">
          {/* Demo Mode Disclosure Banner */}
          {user.isDemo && (
            <div className="rounded-xl border border-[#3978F6]/35 bg-[#142138] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Info className="h-5 w-5 text-[#3978F6] shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                  <strong className="text-white">Demo Mode Active:</strong> You are exploring a
                  shared sandbox locker. Create your own verified account to keep your saved
                  websites strictly private.
                </div>
              </div>
              <button
                type="button"
                onClick={() => void onLogout()}
                className="px-3.5 py-2 rounded-lg bg-[#3978F6] hover:bg-[#2E66D8] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Exit Demo &amp; Register
              </button>
            </div>
          )}

          {/* TAB 1: MY LOCKER */}
          {activeTab === 'locker' && (
            <>
              {/* KPI Summary Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 border border-white/[0.08] rounded-xl bg-[#142138] divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08]">
                <div className="p-5">
                  <p className="text-xs text-slate-400">Total Saved Websites</p>
                  <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
                    {websites.length}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-slate-400">Password-Protected</p>
                  <p className="font-display text-2xl font-bold text-[#35C98A] tabular-nums mt-1">
                    {websites.filter((w) => w.isLocked).length}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-slate-400">Gateway Unlocks</p>
                  <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
                    {totalUnlocks}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-slate-400">Security Status</p>
                  <div className="flex items-center gap-2 mt-2">
                    {activeCooldownCount > 0 ? (
                      <>
                        <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0" />
                        <span className="text-sm font-semibold text-amber-300">
                          Cooldown ({activeCooldownCount})
                        </span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-4 w-4 text-[#35C98A] shrink-0" />
                        <span className="text-sm font-semibold text-[#35C98A]">
                          Bcrypt Protected
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Example Protected Website Card: Muse.ai (explicitly NOT auto-added without user permission) */}
              <div className="rounded-xl border border-white/[0.08] bg-[#142138] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-[#35C98A] font-medium">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>Example Protected Website · First Test Template</span>
                  </div>
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h2 className="font-display text-lg font-bold text-white">Muse.ai</h2>
                    <span className="font-mono text-xs text-slate-400">https://muse.ai</span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
                    Muse.ai is shown here as an example of how WebLocker gates a destination URL.
                    It is never added automatically to your private locker without your permission.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setUnlockTarget(MUSE_EXAMPLE_SITE);
                      setUnlockIsExample(true);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-white/15 bg-[#0B1220] hover:bg-[#101A2E] text-slate-100 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Unlock className="h-4 w-4 text-[#35C98A]" />
                    <span>Preview Gateway</span>
                  </button>
                  {!hasMuseSaved && (
                    <button
                      type="button"
                      onClick={() => {
                        setFormMode('add');
                        setEditingSite(null);
                        setTemplateSite({ name: 'Muse.ai', url: 'https://muse.ai' });
                        setFormOpen(true);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#3978F6] hover:bg-[#2E66D8] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Add Muse.ai to Locker</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Search & Filter Toolbar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="relative flex-1 max-w-md">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search saved websites by name, URL, or email..."
                    aria-label="Search saved websites"
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#142138] border border-white/10 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                  />
                </div>

                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#142138] border border-white/[0.08] self-start sm:self-auto">
                  {(['all', 'locked', 'cooldown'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setStatusFilter(tab)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        statusFilter === tab
                          ? 'bg-[#3978F6] text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {tab === 'all' ? 'All Sites' : tab === 'locked' ? 'Active Locks' : 'Cooldown'}
                    </button>
                  ))}
                </div>
              </div>

              {sitesError && (
                <div
                  className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
                  role="alert"
                >
                  {sitesError}
                </div>
              )}

              {/* Website List */}
              {loadingSites ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-24 rounded-xl border border-white/[0.08] bg-[#142138] animate-pulse"
                    />
                  ))}
                </div>
              ) : filteredWebsites.length === 0 ? (
                <div className="rounded-xl border border-white/[0.08] bg-[#142138] p-10 text-center">
                  <Globe className="h-10 w-10 text-slate-500 mx-auto mb-3" />
                  <h3 className="font-display text-lg font-semibold text-white">
                    {websites.length === 0
                      ? 'Your private locker has no saved websites yet'
                      : 'No websites match your search filter'}
                  </h3>
                  <p className="text-sm text-slate-400 mt-1.5 max-w-md mx-auto">
                    {websites.length === 0
                      ? 'Add your first website URL—such as Muse.ai—and protect it with an individual gateway password.'
                      : 'Try clearing your search term or switching the status filter.'}
                  </p>
                  {websites.length === 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setFormMode('add');
                        setEditingSite(null);
                        setTemplateSite(null);
                        setFormOpen(true);
                      }}
                      className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#3978F6] hover:bg-[#2E66D8] text-white text-sm font-semibold cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Add First Website</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-white/[0.08] bg-[#142138] divide-y divide-white/[0.08]">
                  {filteredWebsites.map((site) => {
                    const inCooldown = site.lockoutUntil !== null && site.lockoutUntil > Date.now();
                    const cooldownSec = inCooldown
                      ? Math.max(1, Math.ceil((site.lockoutUntil! - Date.now()) / 1000))
                      : 0;

                    return (
                      <div
                        key={site.id}
                        className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
                      >
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <h3 className="font-display text-base sm:text-lg font-semibold text-white truncate">
                              {site.name}
                            </h3>
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                              {inCooldown ? (
                                <>
                                  <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
                                  <span className="text-amber-300 tabular-nums">
                                    Cooldown ({cooldownSec}s)
                                  </span>
                                </>
                              ) : (
                                <>
                                  <Lock className="h-3.5 w-3.5 text-[#35C98A]" />
                                  <span className="text-[#35C98A]">Locked · Gateway Protected</span>
                                </>
                              )}
                            </span>
                          </div>

                          <p className="font-mono text-xs sm:text-sm text-slate-300 truncate">
                            {site.url}
                          </p>

                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400">
                            <span>Owner: {site.ownerEmail}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">Unlocks: {site.unlockCount}</span>
                            <span aria-hidden="true">·</span>
                            <span>Last unlocked: {formatRelativeDate(site.lastUnlockedAt)}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setUnlockTarget(site);
                              setUnlockIsExample(false);
                            }}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#3978F6] hover:bg-[#2E66D8] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Unlock className="h-4 w-4" />
                            <span>Unlock</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setFormMode('edit');
                              setEditingSite(site);
                              setTemplateSite(null);
                              setFormOpen(true);
                            }}
                            aria-label={`Edit ${site.name}`}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-white/15 bg-[#0B1220] hover:bg-[#101A2E] text-slate-200 hover:text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(site)}
                            aria-label={`Delete ${site.name}`}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-rose-500/25 bg-[#0B1220] hover:bg-rose-500/15 text-rose-300 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* TAB 2: ACCOUNT PROFILE */}
          {activeTab === 'profile' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-6 rounded-xl border border-white/[0.08] bg-[#142138] p-6 sm:p-7 space-y-5">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">Account Profile</h2>
                  <p className="text-sm text-slate-400 mt-1">
                    Manage your personal WebLocker identity and review verification details.
                  </p>
                </div>

                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div>
                    <label
                      htmlFor="prof-name"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      Display Name
                    </label>
                    <input
                      id="prof-name"
                      type="text"
                      required
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-white/15 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Registered Email
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={user.email}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220]/60 border border-white/10 text-sm text-slate-400 cursor-not-allowed"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4 pt-1 text-xs">
                    <div>
                      <p className="text-slate-400">Account Role</p>
                      <p className="text-white font-semibold mt-0.5 capitalize">{user.role}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">Email Verification</p>
                      <p className="text-[#35C98A] font-semibold mt-0.5">
                        {user.emailVerified ? 'Verified via OTP' : 'Pending'}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">Member Since</p>
                      <p className="text-slate-200 mt-0.5">{formatRelativeDate(user.createdAt)}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">Last Sign-In</p>
                      <p className="text-slate-200 mt-0.5">{formatRelativeDate(user.lastLoginAt)}</p>
                    </div>
                  </div>
                  {profileMessage && (
                    <p className="text-xs text-[#35C98A]" role="status">
                      {profileMessage}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="px-5 py-2.5 rounded-lg bg-[#3978F6] hover:bg-[#2E66D8] text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {profileSaving ? 'Saving...' : 'Save Profile'}
                  </button>
                </form>
              </div>

              <div className="lg:col-span-6 rounded-xl border border-white/[0.08] bg-[#142138] p-6 sm:p-7 space-y-5">
                <div className="flex items-center gap-2.5">
                  <KeyRound className="h-5 w-5 text-[#3978F6]" />
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">
                      Update Account Password
                    </h2>
                    <p className="text-sm text-slate-400 mt-0.5">
                      Rotate your WebLocker sign-in password.
                    </p>
                  </div>
                </div>

                {user.isDemo ? (
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Password rotation is disabled on the shared Demo Mode account. Register a
                    personal account to configure custom master credentials.
                  </p>
                ) : (
                  <form onSubmit={handleChangeMasterPassword} className="space-y-4">
                    <div>
                      <label
                        htmlFor="cur-pass"
                        className="block text-xs font-medium text-slate-300 mb-1.5"
                      >
                        Current Password
                      </label>
                      <input
                        id="cur-pass"
                        type="password"
                        required
                        value={currentPass}
                        onChange={(e) => setCurrentPass(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-white/15 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="new-pass"
                        className="block text-xs font-medium text-slate-300 mb-1.5"
                      >
                        New Password (8+ characters)
                      </label>
                      <input
                        id="new-pass"
                        type="password"
                        required
                        minLength={8}
                        value={newPass}
                        onChange={(e) => setNewPass(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-white/15 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="confirm-new-pass"
                        className="block text-xs font-medium text-slate-300 mb-1.5"
                      >
                        Confirm New Password
                      </label>
                      <input
                        id="confirm-new-pass"
                        type="password"
                        required
                        minLength={8}
                        value={confirmNewPass}
                        onChange={(e) => setConfirmNewPass(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-white/15 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                      />
                    </div>
                    {passError && (
                      <p className="text-xs text-rose-300" role="alert">
                        {passError}
                      </p>
                    )}
                    {passMessage && (
                      <p className="text-xs text-[#35C98A]" role="status">
                        {passMessage}
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={passSaving}
                      className="px-5 py-2.5 rounded-lg bg-[#3978F6] hover:bg-[#2E66D8] text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {passSaving ? 'Updating...' : 'Update Password'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: SETTINGS */}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              <div className="rounded-xl border border-white/[0.08] bg-[#142138] p-6 sm:p-7 space-y-6">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    Gateway &amp; Security Settings
                  </h2>
                  <p className="text-sm text-slate-400 mt-1">
                    Configure how WebLocker handles gateway verification and session behavior.
                  </p>
                </div>

                <div className="divide-y divide-white/[0.08]">
                  <label className="py-4 flex items-center justify-between gap-4 cursor-pointer">
                    <div>
                      <p className="text-sm font-semibold text-white">
                        Confirm Gateway Handoff Before Opening
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Display the verified URL and launch confirmation before opening in a new tab.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={user.preferences.confirmBeforeLaunch}
                      onChange={(e) =>
                        void handleTogglePreference('confirmBeforeLaunch', e.target.checked)
                      }
                      className="h-5 w-5 accent-[#3978F6] rounded cursor-pointer"
                    />
                  </label>

                  <label className="py-4 flex items-center justify-between gap-4 cursor-pointer">
                    <div>
                      <p className="text-sm font-semibold text-white">
                        Audit Failed Unlock Attempts
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Log incorrect website lock password entries for security review.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={user.preferences.notifyOnFailedUnlock}
                      onChange={(e) =>
                        void handleTogglePreference('notifyOnFailedUnlock', e.target.checked)
                      }
                      className="h-5 w-5 accent-[#3978F6] rounded cursor-pointer"
                    />
                  </label>

                  <label className="py-4 flex items-center justify-between gap-4 cursor-pointer">
                    <div>
                      <p className="text-sm font-semibold text-white">
                        Strict Session Controls
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Enforce server-verified HttpOnly session cookies with automatic expiry.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={user.preferences.strictSessionTimeout}
                      onChange={(e) =>
                        void handleTogglePreference('strictSessionTimeout', e.target.checked)
                      }
                      className="h-5 w-5 accent-[#3978F6] rounded cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-[#142138] p-6 sm:p-7">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-5 w-5 text-[#35C98A] shrink-0 mt-0.5" />
                  <div className="space-y-2 text-sm text-slate-300 leading-relaxed">
                    <h3 className="font-display text-base font-bold text-white">
                      Security Architecture &amp; Scope Transparency
                    </h3>
                    <p>
                      WebLocker secures your saved URLs inside a private, server-isolated locker.
                      Every website password is hashed with bcrypt on the backend, and unlock
                      attempts are rate-limited to defend against brute-force guessing.
                    </p>
                    <p className="text-xs text-slate-400">
                      Important distinction: WebLocker operates as a password-protected gateway
                      when launching links from your locker. A web application cannot block users
                      from typing a URL directly into a browser&apos;s address bar.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: ADMIN PANEL */}
          {activeTab === 'admin' && (
            <AdminDashboardView
              user={user}
              systemStatus={systemStatus}
              onUserUpdated={onUserUpdated}
              onSystemRefresh={onSystemRefresh}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <WebsiteFormModal
        open={formOpen}
        mode={formMode}
        defaultEmail={user.email}
        initialSite={editingSite}
        presetTemplate={templateSite}
        onClose={() => setFormOpen(false)}
        onSaved={handleWebsiteSaved}
      />

      <UnlockGatewayModal
        site={unlockTarget}
        isExamplePreview={unlockIsExample}
        onClose={() => {
          setUnlockTarget(null);
          setUnlockIsExample(false);
        }}
        onUnlocked={(updated) => {
          setWebsites((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
        }}
      />

      <DeleteConfirmModal
        site={deleteTarget}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
};

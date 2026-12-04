import { useCallback, useEffect, useState } from 'react';
import { LandingPage } from './components/LandingPage';
import { AuthView } from './components/AuthView';
import { DashboardView } from './components/DashboardView';
import { WebLockerLogo } from './components/WebLockerLogo';
import { api } from './lib/api';
import type { AppRoute, AuthScreenMode, SystemStatus, UserProfile } from './types';

const DEFAULT_SYSTEM_STATUS: SystemStatus = {
  emailDeliveryMode: 'local-preview',
  adminExists: false,
  adminClaimAvailable: true,
  envAdminPasscodeConfigured: false,
};

export default function App() {
  const [initializing, setInitializing] = useState(true);
  const [route, setRoute] = useState<AppRoute>('landing');
  const [authMode, setAuthMode] = useState<AuthScreenMode>('login');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [systemStatus, setSystemStatus] = useState<SystemStatus>(DEFAULT_SYSTEM_STATUS);
  const [demoLoading, setDemoLoading] = useState(false);

  const refreshSession = useCallback(async () => {
    try {
      const res = await api.getSession();
      setUser(res.user);
      setSystemStatus(res.system);
      if (res.user && res.user.emailVerified) {
        setRoute((prev) => (prev === 'auth' ? 'dashboard' : prev));
      }
    } catch {
      setUser(null);
    } finally {
      setInitializing(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const handleTryDemo = async () => {
    setDemoLoading(true);
    try {
      const res = await api.startDemoSession();
      setUser(res.user);
      setRoute('dashboard');
    } catch {
      setAuthMode('login');
      setRoute('auth');
    } finally {
      setDemoLoading(false);
    }
  };

  const handleAuthenticated = (authedUser: UserProfile) => {
    setUser(authedUser);
    setRoute('dashboard');
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
      setAuthMode('login');
      setRoute('landing');
      await refreshSession();
    }
  };

  if (initializing) {
    return (
      <div className="min-h-screen bg-[#0B1220] flex flex-col items-center justify-center gap-4">
        <WebLockerLogo size="lg" />
        <p className="text-xs text-slate-400">Verifying security session...</p>
      </div>
    );
  }

  if (route === 'dashboard' && user) {
    return (
      <DashboardView
        user={user}
        systemStatus={systemStatus}
        onUserUpdated={setUser}
        onSystemRefresh={refreshSession}
        onLogout={handleLogout}
        onNavigateLanding={() => setRoute('landing')}
      />
    );
  }

  if (route === 'auth') {
    return (
      <AuthView
        initialMode={authMode}
        systemStatus={systemStatus}
        onAuthenticated={handleAuthenticated}
        onBackHome={() => setRoute('landing')}
        onTryDemo={() => void handleTryDemo()}
        demoLoading={demoLoading}
      />
    );
  }

  return (
    <LandingPage
      currentUser={user}
      onGetStarted={() => {
        setAuthMode('register');
        setRoute('auth');
      }}
      onOpenLogin={() => {
        setAuthMode('login');
        setRoute('auth');
      }}
      onTryDemo={() => void handleTryDemo()}
      onOpenDashboard={() => setRoute('dashboard')}
      demoLoading={demoLoading}
    />
  );
}

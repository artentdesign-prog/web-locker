import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Lock,
  Menu,
  ShieldCheck,
  Unlock,
  X,
} from 'lucide-react';
import { WebLockerLogo } from './WebLockerLogo';
import type { UserProfile } from '../types';

interface LandingPageProps {
  currentUser: UserProfile | null;
  onGetStarted: () => void;
  onOpenLogin: () => void;
  onTryDemo: () => void;
  onOpenDashboard: () => void;
  demoLoading: boolean;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  currentUser,
  onGetStarted,
  onOpenLogin,
  onTryDemo,
  onOpenDashboard,
  demoLoading,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  // Interactive preview sandbox state for Muse.ai example
  const [previewUnlockOpen, setPreviewUnlockOpen] = useState(false);
  const [previewPin, setPreviewPin] = useState('');
  const [previewError, setPreviewError] = useState('');
  const [previewGranted, setPreviewGranted] = useState(false);

  const handlePreviewUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (previewPin.trim() === 'muse-demo') {
      setPreviewError('');
      setPreviewGranted(true);
    } else {
      setPreviewGranted(false);
      setPreviewError('Incorrect sample password. Use "muse-demo" for this interactive preview.');
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1220] text-slate-100 flex flex-col">
      {/* Top Bar: strict 3-zone contract */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#0B1220]/90 backdrop-blur-md">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3978F6] rounded-md"
          >
            <WebLockerLogo size="md" />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a
              href="#features"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#gateway"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Gateway
            </a>
            <a
              href="#preview"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Dashboard
            </a>
            <a
              href="#security"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Security
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {currentUser ? (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#3978F6] hover:bg-[#2E66D8] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3978F6]"
              >
                Open Locker
              </button>
            ) : (
              <button
                type="button"
                onClick={onGetStarted}
                className="hidden sm:inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#3978F6] hover:bg-[#2E66D8] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3978F6]"
              >
                Get Started
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden inline-flex items-center justify-center h-11 w-11 rounded-lg border border-white/10 bg-[#142138] text-slate-200 hover:text-white cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-white/[0.08] bg-[#142138] px-4 py-4 space-y-3">
            <a
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-medium text-slate-200 hover:text-white"
            >
              Features
            </a>
            <a
              href="#gateway"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-medium text-slate-200 hover:text-white"
            >
              Gateway
            </a>
            <a
              href="#preview"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-medium text-slate-200 hover:text-white"
            >
              Dashboard
            </a>
            <a
              href="#security"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-medium text-slate-200 hover:text-white"
            >
              Security
            </a>
            <div className="pt-2 border-t border-white/[0.08] flex flex-col gap-2">
              {currentUser ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenDashboard();
                  }}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#3978F6] text-white text-sm font-semibold"
                >
                  Open Locker
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onGetStarted();
                    }}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#3978F6] text-white text-sm font-semibold"
                  >
                    Get Started
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenLogin();
                    }}
                    className="w-full py-2.5 px-4 rounded-lg border border-white/10 bg-[#0B1220] text-slate-200 text-sm font-medium"
                  >
                    Sign In
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 pt-14 pb-20 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium tracking-wide text-[#35C98A] mb-4">
                Password-Protected Website Gateway
              </p>
              <h1
                className="font-display font-bold text-white tracking-tight leading-[1.08] mb-5"
                style={{
                  fontSize: 'clamp(2.25rem, 4.2vw, 3.75rem)',
                  textWrap: 'balance',
                }}
              >
                Your Websites. Your Security.
              </h1>
              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl mb-8">
                Protect your favourite websites with an extra layer of security. Store private
                destination URLs in an isolated locker and require server-verified passwords before
                each launch.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 mb-8">
                <button
                  type="button"
                  onClick={currentUser ? onOpenDashboard : onGetStarted}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#3978F6] hover:bg-[#2E66D8] text-white font-semibold text-sm transition-colors shadow-lg shadow-[#3978F6]/20 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3978F6]"
                >
                  {currentUser ? 'Open My Locker' : 'Get Started'}
                  <ArrowRight className="h-4 w-4" />
                </button>
                <a
                  href="#features"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg border border-white/15 bg-[#142138] hover:bg-[#1B2C4A] text-slate-100 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3978F6]"
                >
                  Explore Features
                </a>
                {!currentUser && (
                  <button
                    type="button"
                    onClick={onTryDemo}
                    disabled={demoLoading}
                    className="inline-flex items-center justify-center px-3 py-3 text-sm font-medium text-slate-300 hover:text-white underline underline-offset-4 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {demoLoading ? 'Starting Demo...' : 'Try Demo Mode'}
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                <span>Bcrypt Password Hashing</span>
                <span aria-hidden="true">·</span>
                <span>Email OTP Verification</span>
                <span aria-hidden="true">·</span>
                <span>Brute-Force Lockout Protection</span>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="relative w-full rounded-xl overflow-hidden border border-white/10 bg-[#142138] shadow-2xl min-h-[280px] lg:min-h-[380px]">
                {!imgFailed ? (
                  <img
                    src="/src/assets/images/weblocker_security_vault_1796375593285.jpg"
                    alt="WebLocker security gateway hardware vault"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full min-h-[280px] bg-gradient-to-br from-[#142138] via-[#0F1B30] to-[#0B1220] flex flex-col items-center justify-center p-8 text-center">
                    <ShieldCheck className="h-14 w-14 text-[#35C98A] mb-3" />
                    <p className="font-display font-semibold text-white">WebLocker Gateway</p>
                    <p className="text-sm text-slate-400 mt-1">
                      Server-Verified Password Protection
                    </p>
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B1220] via-[#0B1220]/80 to-transparent p-6">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-[#35C98A]">
                        Verified Gateway Flow
                      </p>
                      <p className="text-sm font-semibold text-white mt-0.5">
                        Individual per-site lock credentials
                      </p>
                    </div>
                    <span className="font-mono text-xs text-slate-300 tabular-nums">
                      HTTP / HTTPS
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column Metric / Architecture Strip below hero split */}
          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-white/[0.08] rounded-xl bg-[#142138] divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08]">
            <div className="p-6">
              <p className="text-xs text-slate-400">Password Storage</p>
              <p className="font-display text-xl font-bold text-white mt-1 tabular-nums">
                Bcrypt Cost 10
              </p>
              <p className="text-xs text-slate-400 mt-1">Salted server-side hashes only</p>
            </div>
            <div className="p-6">
              <p className="text-xs text-slate-400">Brute-Force Guard</p>
              <p className="font-display text-xl font-bold text-white mt-1 tabular-nums">
                5 Attempts Max
              </p>
              <p className="text-xs text-slate-400 mt-1">Automatic cooldown lockout</p>
            </div>
            <div className="p-6">
              <p className="text-xs text-slate-400">Account Verification</p>
              <p className="font-display text-xl font-bold text-white mt-1 tabular-nums">
                6-Digit OTP
              </p>
              <p className="text-xs text-slate-400 mt-1">10-minute expiring codes</p>
            </div>
            <div className="p-6">
              <p className="text-xs text-slate-400">Data Isolation</p>
              <p className="font-display text-xl font-bold text-[#35C98A] mt-1">
                Private Locker
              </p>
              <p className="text-xs text-slate-400 mt-1">Per-user ownership enforced</p>
            </div>
          </div>
        </section>

        {/* Features Asymmetric Bento Grid */}
        <section
          id="features"
          className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 py-16 border-t border-white/[0.08]"
        >
          <div className="max-w-2xl mb-10">
            <h2
              className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Built for deliberate website access control
            </h2>
            <p className="text-slate-300 mt-3 text-base leading-relaxed">
              Keep sensitive work portals, AI workspaces, and personal bookmarks behind individual
              passwords inside your private WebLocker vault.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-xl border border-white/[0.08] bg-[#142138] p-7 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-4 mb-5">
                  <span className="font-mono text-xs text-[#3978F6]">01. Gateway Protection</span>
                  <Lock className="h-5 w-5 text-[#35C98A]" />
                </div>
                <h3 className="font-display text-xl font-bold text-white mb-2.5">
                  Individual Lock Password for Every Website
                </h3>
                <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-2xl">
                  Assign a dedicated password to each saved website URL rather than relying on a
                  single browser bookmark. Every website password is salted and hashed on the server
                  with bcrypt—never stored or returned in plaintext.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-white/[0.08] flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                <span>HTTP &amp; HTTPS validation</span>
                <span aria-hidden="true">·</span>
                <span>Single-use launch verification</span>
                <span aria-hidden="true">·</span>
                <span>Zero plaintext secrets</span>
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#142138] p-7 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-4 mb-5">
                  <span className="font-mono text-xs text-[#3978F6]">02. Locker Isolation</span>
                  <ShieldCheck className="h-5 w-5 text-[#35C98A]" />
                </div>
                <h3 className="font-display text-xl font-bold text-white mb-2.5">
                  Separate Private Lockers
                </h3>
                <p className="text-slate-300 text-sm leading-relaxed">
                  Every account operates inside an isolated locker scoped strictly to its verified
                  user ID via signed HttpOnly session cookies.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-white/[0.08] text-xs text-slate-400">
                Cross-account reads and mutations are rejected server-side.
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#142138] p-7 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-4 mb-5">
                  <span className="font-mono text-xs text-[#3978F6]">03. Brute-Force Defense</span>
                  <KeyRound className="h-5 w-5 text-[#3978F6]" />
                </div>
                <h3 className="font-display text-xl font-bold text-white mb-2.5">
                  Rate Limits &amp; Account Lockouts
                </h3>
                <p className="text-slate-300 text-sm leading-relaxed">
                  Repeated incorrect unlock attempts automatically trigger per-website cooldowns and
                  record security audit events for administrators.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-white/[0.08] text-xs text-slate-400">
                5 failed tries trigger an immediate 3-minute gateway cooldown.
              </div>
            </div>

            <div
              id="gateway"
              className="lg:col-span-2 rounded-xl border border-white/[0.08] bg-[#142138] p-7 sm:p-8 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-4 mb-5">
                  <span className="font-mono text-xs text-[#35C98A]">
                    04. Honest Security Scope
                  </span>
                  <CheckCircle2 className="h-5 w-5 text-[#35C98A]" />
                </div>
                <h3 className="font-display text-xl font-bold text-white mb-2.5">
                  Password-Protected Gateway, Not Browser Blocking
                </h3>
                <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-2xl">
                  WebLocker never makes misleading claims about blocking your browser&apos;s address
                  bar. It serves as an authenticated password gateway for your saved links—keeping
                  destination URLs organized and password-gated inside your WebLocker workspace.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-white/[0.08] flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                <span>Clear architecture boundaries</span>
                <span aria-hidden="true">·</span>
                <span>Verified launch handoff</span>
                <span aria-hidden="true">·</span>
                <span>Opens safely in a new tab</span>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Dashboard Preview with Muse.ai Example */}
        <section
          id="preview"
          className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 py-16 border-t border-white/[0.08]"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="max-w-2xl">
              <h2
                className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Preview the User Locker &amp; Muse.ai Gateway
              </h2>
              <p className="text-slate-300 mt-3 text-base leading-relaxed">
                Test the password gateway right here using our primary example website,{' '}
                <span className="text-white font-semibold">Muse.ai</span>, or create your own
                account to protect your personal links.
              </p>
            </div>
            {!currentUser && (
              <button
                type="button"
                onClick={onTryDemo}
                disabled={demoLoading}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#142138] hover:bg-[#1B2C4A] border border-white/15 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {demoLoading ? 'Launching Demo...' : 'Launch Interactive Demo'}
              </button>
            )}
          </div>

          {/* Mock Workspace Window */}
          <div className="rounded-xl border border-white/10 bg-[#142138] overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-white/[0.08] bg-[#0F192D] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <WebLockerLogo size="sm" />
                <span className="text-xs text-slate-400">
                  Workspace Preview · Example Protected Website
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-300">
                <ShieldCheck className="h-4 w-4 text-[#35C98A]" />
                <span>Gateway Protection Active</span>
              </div>
            </div>

            <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 space-y-5">
                <div className="grid grid-cols-3 gap-4 border-b border-white/[0.08] pb-5">
                  <div>
                    <p className="text-xs text-slate-400">Saved Sites</p>
                    <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
                      1
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Protected</p>
                    <p className="font-display text-2xl font-bold text-[#35C98A] tabular-nums mt-1">
                      1
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Security State</p>
                    <p className="font-display text-base sm:text-lg font-semibold text-white mt-2">
                      Locked
                    </p>
                  </div>
                </div>

                {/* Example Site Row: Muse.ai */}
                <div className="rounded-lg border border-white/10 bg-[#0B1220] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <Lock className="h-4 w-4 text-[#35C98A] shrink-0" />
                      <h3 className="font-display text-lg font-semibold text-white truncate">
                        Muse.ai
                      </h3>
                    </div>
                    <p className="font-mono text-xs text-slate-400 truncate mt-1">
                      https://muse.ai
                    </p>
                    <p className="text-xs text-slate-400 mt-2">
                      Owner: user@example.com · Status: Password Required
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setPreviewUnlockOpen(true);
                      setPreviewGranted(false);
                      setPreviewError('');
                      setPreviewPin('');
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#3978F6] hover:bg-[#2E66D8] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Unlock className="h-4 w-4" />
                    Test Unlock
                  </button>
                </div>

                <p className="text-xs text-slate-400 leading-relaxed">
                  Note: Muse.ai is shown as a first test example. New accounts start clean and only
                  add Muse.ai when you explicitly choose to save it.
                </p>
              </div>

              {/* Interactive Gateway Simulation Box */}
              <div className="lg:col-span-5 rounded-lg border border-white/10 bg-[#0B1220] p-6">
                <p className="text-xs font-medium text-[#3978F6] mb-1">
                  Interactive Preview Gateway
                </p>
                <h4 className="font-display text-base font-semibold text-white mb-2">
                  Unlock Muse.ai
                </h4>
                {!previewUnlockOpen && !previewGranted && (
                  <p className="text-sm text-slate-300 leading-relaxed mb-4">
                    Click <strong className="text-white">Test Unlock</strong> on the left or enter
                    the sample password{' '}
                    <code className="font-mono text-[#35C98A]">muse-demo</code> below to preview
                    the WebLocker gateway handoff.
                  </p>
                )}

                {previewGranted ? (
                  <div className="space-y-4">
                    <div className="flex items-start gap-2.5 text-sm text-[#35C98A]">
                      <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">Gateway Access Granted</p>
                        <p className="text-xs text-slate-300 mt-1">
                          Password verified. Destination ready to launch in a new browser tab.
                        </p>
                      </div>
                    </div>
                    <a
                      href="https://muse.ai"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#35C98A] hover:bg-[#2BB47A] text-[#0B1220] font-semibold text-sm transition-colors"
                    >
                      Open Muse.ai in New Tab
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </div>
                ) : (
                  <form onSubmit={handlePreviewUnlockSubmit} className="space-y-3">
                    <div>
                      <label
                        htmlFor="preview-password"
                        className="block text-xs font-medium text-slate-300 mb-1.5"
                      >
                        Sample Lock Password (try <span className="font-mono text-white">muse-demo</span>)
                      </label>
                      <input
                        id="preview-password"
                        type="password"
                        value={previewPin}
                        onChange={(e) => setPreviewPin(e.target.value)}
                        placeholder="Enter muse-demo"
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#142138] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                      />
                    </div>
                    {previewError && (
                      <p className="text-xs text-rose-400" role="alert">
                        {previewError}
                      </p>
                    )}
                    <button
                      type="submit"
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#3978F6] hover:bg-[#2E66D8] text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      Verify Gateway Password
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Security Architecture Section */}
        <section
          id="security"
          className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 py-16 border-t border-white/[0.08]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <h2
                className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Verified security controls from login to launch
              </h2>
              <p className="text-slate-300 mt-3 text-base leading-relaxed">
                Every security boundary runs on the server—from OTP email verification and bcrypt
                credential hashing to session cookies and admin audit trails.
              </p>
              <div className="mt-6">
                <button
                  type="button"
                  onClick={currentUser ? onOpenDashboard : onGetStarted}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#3978F6] hover:bg-[#2E66D8] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {currentUser ? 'Go to Dashboard' : 'Create Private Locker'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="rounded-xl border border-white/[0.08] bg-[#142138] p-6">
                <h3 className="font-display text-base font-semibold text-white">
                  Server-Side Bcrypt Verification
                </h3>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                  Both account passwords and per-website lock passwords are hashed with bcrypt on
                  the backend and never transmitted back to clients.
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#142138] p-6">
                <h3 className="font-display text-base font-semibold text-white">
                  Signed HttpOnly Cookies
                </h3>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                  Authenticated sessions use HMAC-signed HttpOnly cookies paired with Origin and
                  custom-header CSRF validation on every mutation.
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#142138] p-6">
                <h3 className="font-display text-base font-semibold text-white">
                  Input &amp; URL Sanitization
                </h3>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                  Only validated <code className="font-mono text-white">http://</code> and{' '}
                  <code className="font-mono text-white">https://</code> URLs are accepted,
                  blocking unsafe script or data URI schemes.
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#142138] p-6">
                <h3 className="font-display text-base font-semibold text-white">
                  Admin Audit &amp; User Controls
                </h3>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                  Authorized administrators monitor registration totals, website entry metrics,
                  account statuses, and security activity logs.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.08] bg-[#0B1220]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <WebLockerLogo size="sm" />
            <p className="text-xs text-slate-400 mt-2">
              Your Websites. Your Security. Password-protected link gateway.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-400">
            <a href="#features" className="hover:text-white transition-colors">
              Features
            </a>
            <a href="#preview" className="hover:text-white transition-colors">
              Preview
            </a>
            <a href="#security" className="hover:text-white transition-colors">
              Security
            </a>
            <button
              type="button"
              onClick={currentUser ? onOpenDashboard : onOpenLogin}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {currentUser ? 'Dashboard' : 'Sign In'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};

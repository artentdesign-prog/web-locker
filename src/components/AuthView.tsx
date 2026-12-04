import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { WebLockerLogo } from './WebLockerLogo';
import { api, ApiError } from '../lib/api';
import type { AuthScreenMode, SystemStatus, UserProfile } from '../types';

interface AuthViewProps {
  initialMode: AuthScreenMode;
  systemStatus: SystemStatus;
  onAuthenticated: (user: UserProfile) => void;
  onBackHome: () => void;
  onTryDemo: () => void;
  demoLoading: boolean;
}

export const AuthView: React.FC<AuthViewProps> = ({
  initialMode,
  systemStatus,
  onAuthenticated,
  onBackHome,
  onTryDemo,
  demoLoading,
}) => {
  const [mode, setMode] = useState<AuthScreenMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);

  const switchMode = (next: AuthScreenMode) => {
    setMode(next);
    setError('');
    setNotice('');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const res = await api.login({ email: email.trim(), password });
      onAuthenticated(res.user);
    } catch (err) {
      if (err instanceof ApiError && err.data.requiresVerification) {
        if (typeof err.data.demoPreviewOtp === 'string') {
          setPreviewOtp(err.data.demoPreviewOtp);
        }
        setNotice('Please verify your email with the 6-digit OTP code before signing in.');
        setMode('verify-otp');
      } else {
        setError(err instanceof Error ? err.message : 'Sign in failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (password !== confirmPassword) {
      setError('Password and confirmation do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      });
      setPreviewOtp(res.demoPreviewOtp ?? null);
      setNotice(res.message);
      setMode('verify-otp');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const res = await api.verifyOtp({ email: email.trim(), code: otpCode.trim() });
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const res = await api.resendOtp({ email: email.trim() });
      setPreviewOtp(res.demoPreviewOtp ?? null);
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const res = await api.forgotPassword({ email: email.trim() });
      setPreviewOtp(res.demoPreviewOtp ?? null);
      setNotice(res.message);
      setPassword('');
      setConfirmPassword('');
      setOtpCode('');
      setMode('reset-password');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset request failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (password !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.resetPassword({
        email: email.trim(),
        code: otpCode.trim(),
        newPassword: password,
      });
      setPreviewOtp(null);
      setPassword('');
      setConfirmPassword('');
      setOtpCode('');
      setNotice(res.message);
      setMode('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1220] text-slate-100 flex flex-col">
      <header className="border-b border-white/[0.08] bg-[#0B1220]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Home</span>
          </button>
          <WebLockerLogo size="sm" />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-xl border border-white/10 bg-[#142138] p-7 sm:p-8 shadow-2xl">
          <div className="mb-6">
            <h1 className="font-display text-2xl font-bold text-white tracking-tight">
              {mode === 'login' && 'Sign in to WebLocker'}
              {mode === 'register' && 'Create your WebLocker account'}
              {mode === 'verify-otp' && 'Verify your email address'}
              {mode === 'forgot-password' && 'Recover account access'}
              {mode === 'reset-password' && 'Set a new password'}
            </h1>
            <p className="text-sm text-slate-300 mt-1.5">
              {mode === 'login' && 'Access your private password-protected website locker.'}
              {mode === 'register' && 'Each account receives a separate, isolated website locker.'}
              {mode === 'verify-otp' && `Enter the 6-digit verification code for ${email || 'your email'}.`}
              {mode === 'forgot-password' && 'Request a 6-digit verification code to reset your password.'}
              {mode === 'reset-password' && 'Enter your 6-digit reset code and choose a strong password.'}
            </p>
          </div>

          {/* Local Email Preview Notice when SMTP is not configured */}
          {previewOtp && systemStatus.emailDeliveryMode === 'local-preview' && (
            <div className="mb-5 rounded-lg border border-[#35C98A]/35 bg-[#0B1220] p-4">
              <div className="flex items-start gap-2.5">
                <Mail className="h-4 w-4 text-[#35C98A] mt-0.5 shrink-0" />
                <div className="text-xs leading-relaxed">
                  <p className="font-semibold text-[#35C98A]">
                    Local Verification Inbox (SMTP Not Configured)
                  </p>
                  <p className="text-slate-300 mt-1">
                    No external SMTP server is connected in this preview environment. Your
                    server-generated 6-digit OTP code is:
                  </p>
                  <p className="font-mono text-lg font-bold text-white tracking-widest mt-2 select-all">
                    {previewOtp}
                  </p>
                </div>
              </div>
            </div>
          )}

          {notice && (
            <div
              className="mb-5 rounded-lg border border-[#35C98A]/30 bg-[#35C98A]/10 px-4 py-3 text-xs text-[#35C98A] flex items-start gap-2"
              role="status"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {error && (
            <div
              className="mb-5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-300"
              role="alert"
            >
              {error}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-password" className="text-xs font-medium text-slate-300">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode('forgot-password')}
                    className="text-xs text-[#3978F6] hover:text-[#6396FA] cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-lg bg-[#0B1220] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#3978F6] hover:bg-[#2E66D8] text-white font-semibold text-sm transition-colors disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </button>

              <div className="pt-4 border-t border-white/[0.08] space-y-3">
                <button
                  type="button"
                  onClick={onTryDemo}
                  disabled={demoLoading}
                  className="w-full py-2.5 px-4 rounded-lg border border-white/15 bg-[#0B1220] hover:bg-[#101A2E] text-slate-200 font-medium text-sm transition-colors cursor-pointer disabled:opacity-50"
                >
                  {demoLoading ? 'Starting Demo Mode...' : 'Try Demo Mode (Isolated Sandbox)'}
                </button>
                <p className="text-center text-xs text-slate-400">
                  New to WebLocker?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="text-[#3978F6] hover:text-[#6396FA] font-medium cursor-pointer"
                  >
                    Create an account
                  </button>
                </p>
              </div>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Full Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Mercer"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                />
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Email Address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                />
              </div>

              <div>
                <label htmlFor="reg-pass" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Password (minimum 8 characters)
                </label>
                <div className="relative">
                  <input
                    id="reg-pass"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a strong password"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-lg bg-[#0B1220] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="reg-confirm" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Confirm Password
                </label>
                <input
                  id="reg-confirm"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#3978F6] hover:bg-[#2E66D8] text-white font-semibold text-sm transition-colors disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Creating Account...' : 'Create Account & Send OTP'}
              </button>

              <p className="text-center text-xs text-slate-400 pt-2">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="text-[#3978F6] hover:text-[#6396FA] font-medium cursor-pointer"
                >
                  Sign in
                </button>
              </p>
            </form>
          )}

          {mode === 'verify-otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label htmlFor="otp-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Email Address
                </label>
                <input
                  id="otp-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-white/15 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                />
              </div>

              <div>
                <label htmlFor="otp-code" className="block text-xs font-medium text-slate-300 mb-1.5">
                  6-Digit OTP Code
                </label>
                <input
                  id="otp-code"
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-white/15 text-center font-mono text-lg tracking-[0.35em] text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                />
              </div>

              <button
                type="submit"
                disabled={loading || otpCode.length !== 6}
                className="w-full py-2.5 px-4 rounded-lg bg-[#35C98A] hover:bg-[#2BB47A] text-[#0B1220] font-semibold text-sm transition-colors disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Verifying...' : 'Verify Email & Continue'}
              </button>

              <div className="flex items-center justify-between pt-2 text-xs">
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={loading}
                  className="text-[#3978F6] hover:text-[#6396FA] cursor-pointer disabled:opacity-50"
                >
                  Resend OTP code
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  Back to sign in
                </button>
              </div>
            </form>
          )}

          {mode === 'forgot-password' && (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div>
                <label htmlFor="forgot-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Account Email Address
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#3978F6] hover:bg-[#2E66D8] text-white font-semibold text-sm transition-colors disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Sending Reset Code...' : 'Send Password Reset Code'}
              </button>

              <p className="text-center text-xs text-slate-400 pt-2">
                Remembered your password?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="text-[#3978F6] hover:text-[#6396FA] font-medium cursor-pointer"
                >
                  Sign in
                </button>
              </p>
            </form>
          )}

          {mode === 'reset-password' && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label htmlFor="reset-code" className="block text-xs font-medium text-slate-300 mb-1.5">
                  6-Digit Reset Code
                </label>
                <input
                  id="reset-code"
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-white/15 text-center font-mono text-lg tracking-[0.35em] text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                />
              </div>

              <div>
                <label htmlFor="reset-new-pass" className="block text-xs font-medium text-slate-300 mb-1.5">
                  New Password (8+ characters)
                </label>
                <input
                  id="reset-new-pass"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter new password"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                />
              </div>

              <div>
                <label htmlFor="reset-confirm-pass" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Confirm New Password
                </label>
                <input
                  id="reset-confirm-pass"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#3978F6] hover:bg-[#2E66D8] text-white font-semibold text-sm transition-colors disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Updating Password...' : 'Reset Password'}
              </button>

              <p className="text-center text-xs text-slate-400 pt-2">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="text-slate-300 hover:text-white cursor-pointer"
                >
                  Return to sign in
                </button>
              </p>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-white/[0.08] flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="h-4 w-4 text-[#35C98A] shrink-0" />
            <span>Passwords are hashed with bcrypt on the server.</span>
            <KeyRound className="h-3.5 w-3.5 ml-auto text-slate-500 shrink-0" />
          </div>
        </div>
      </main>
    </div>
  );
};

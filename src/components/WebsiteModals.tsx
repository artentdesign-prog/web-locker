import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  Unlock,
  X,
} from 'lucide-react';
import { api, ApiError, sanitizeExternalUrl } from '../lib/api';
import type { WebsiteItem } from '../types';

interface WebsiteFormModalProps {
  open: boolean;
  mode: 'add' | 'edit';
  defaultEmail: string;
  initialSite?: WebsiteItem | null;
  presetTemplate?: { name: string; url: string } | null;
  onClose: () => void;
  onSaved: (site: WebsiteItem, mode: 'add' | 'edit') => void;
}

export const WebsiteFormModal: React.FC<WebsiteFormModalProps> = ({
  open,
  mode,
  defaultEmail,
  initialSite,
  presetTemplate,
  onClose,
  onSaved,
}) => {
  const [ownerEmail, setOwnerEmail] = useState(defaultEmail);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [lockPassword, setLockPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setLockPassword('');
    setConfirmPassword('');
    setShowPass(false);
    if (mode === 'edit' && initialSite) {
      setOwnerEmail(initialSite.ownerEmail);
      setName(initialSite.name);
      setUrl(initialSite.url);
    } else if (presetTemplate) {
      setOwnerEmail(defaultEmail);
      setName(presetTemplate.name);
      setUrl(presetTemplate.url);
    } else {
      setOwnerEmail(defaultEmail);
      setName('');
      setUrl('');
    }
  }, [open, mode, initialSite, presetTemplate, defaultEmail]);

  if (!open) return null;

  const validateClient = (): string | null => {
    const emailTrim = ownerEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailTrim)) {
      return 'Please enter a valid owner email address.';
    }
    if (name.trim().length < 1) {
      return 'Please enter a website name (for example, Muse.ai).';
    }
    const cleanUrl = sanitizeExternalUrl(url);
    if (!cleanUrl) {
      return 'Only valid HTTP and HTTPS website URLs are allowed (for example, https://muse.ai).';
    }
    if (mode === 'add' || lockPassword.length > 0) {
      if (lockPassword.length < 4) {
        return 'Lock password must be at least 4 characters (8+ recommended).';
      }
      if (lockPassword !== confirmPassword) {
        return 'Lock password and confirmation password do not match.';
      }
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateClient();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError('');
    setLoading(true);
    try {
      if (mode === 'add') {
        const res = await api.addWebsite({
          ownerEmail: ownerEmail.trim(),
          name: name.trim(),
          url: url.trim(),
          lockPassword,
          confirmPassword,
        });
        onSaved(res.website, 'add');
      } else if (initialSite) {
        const res = await api.updateWebsite(initialSite.id, {
          ownerEmail: ownerEmail.trim(),
          name: name.trim(),
          url: url.trim(),
          ...(lockPassword.length > 0 ? { lockPassword, confirmPassword } : {}),
        });
        onSaved(res.website, 'edit');
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save website.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="website-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-white/15 bg-[#142138] shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Lock className="h-4 w-4 text-[#35C98A]" />
            <h2 id="website-modal-title" className="font-display text-lg font-bold text-white">
              {mode === 'add' ? 'Add Protected Website' : `Edit ${initialSite?.name || 'Website'}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-300"
              role="alert"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="wf-email" className="block text-xs font-medium text-slate-300 mb-1.5">
              1. Owner Email Address
            </label>
            <input
              id="wf-email"
              type="email"
              required
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              placeholder="user@example.com"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
            />
          </div>

          <div>
            <label htmlFor="wf-name" className="block text-xs font-medium text-slate-300 mb-1.5">
              2. Website Name
            </label>
            <input
              id="wf-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Muse.ai"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
            />
          </div>

          <div>
            <label htmlFor="wf-url" className="block text-xs font-medium text-slate-300 mb-1.5">
              3. Website URL (HTTP or HTTPS only)
            </label>
            <input
              id="wf-url"
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://muse.ai"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-white/15 font-mono text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="wf-pass" className="block text-xs font-medium text-slate-300 mb-1.5">
                4. Lock Password {mode === 'edit' ? '(optional)' : ''}
              </label>
              <div className="relative">
                <input
                  id="wf-pass"
                  type={showPass ? 'text' : 'password'}
                  required={mode === 'add'}
                  value={lockPassword}
                  onChange={(e) => setLockPassword(e.target.value)}
                  placeholder={mode === 'edit' ? 'Leave blank to keep' : 'Set lock password'}
                  className="w-full px-3.5 py-2.5 pr-10 rounded-lg bg-[#0B1220] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="wf-confirm" className="block text-xs font-medium text-slate-300 mb-1.5">
                5. Confirm Password
              </label>
              <input
                id="wf-confirm"
                type={showPass ? 'text' : 'password'}
                required={mode === 'add' || lockPassword.length > 0}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm password"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1220] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
              />
            </div>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            Your lock password is hashed on the server with bcrypt before saving. Keep it separate
            from your main account password.
          </p>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg border border-white/15 bg-[#0B1220] text-slate-200 hover:text-white text-sm font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-lg bg-[#3978F6] hover:bg-[#2E66D8] text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
            >
              {loading
                ? 'Saving...'
                : mode === 'add'
                  ? 'Save Protected Website'
                  : 'Update Website'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface UnlockGatewayModalProps {
  site: WebsiteItem | null;
  isExamplePreview?: boolean;
  onClose: () => void;
  onUnlocked: (updatedSite: WebsiteItem) => void;
}

export const UnlockGatewayModal: React.FC<UnlockGatewayModalProps> = ({
  site,
  isExamplePreview = false,
  onClose,
  onUnlocked,
}) => {
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [grantedUrl, setGrantedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setPassword('');
    setShowPass(false);
    setError('');
    setGrantedUrl(null);
    setCopied(false);
  }, [site?.id, isExamplePreview]);

  if (!site) return null;

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isExamplePreview) {
      if (password.trim() === 'muse-demo') {
        const safe = sanitizeExternalUrl(site.url);
        setGrantedUrl(safe);
      } else {
        setError('Incorrect preview password. Enter "muse-demo" to test the Muse.ai gateway.');
      }
      return;
    }

    setLoading(true);
    try {
      const res = await api.unlockWebsite(site.id, password);
      const safe = sanitizeExternalUrl(res.targetUrl);
      if (!safe) {
        setError('Target URL failed protocol safety check.');
        return;
      }
      setGrantedUrl(safe);
      onUnlocked(res.website);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Verification failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCopyUrl = async () => {
    if (!grantedUrl) return;
    try {
      await navigator.clipboard.writeText(grantedUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable in restricted context
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gateway-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#142138] shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            {grantedUrl ? (
              <ShieldCheck className="h-5 w-5 text-[#35C98A] shrink-0" />
            ) : (
              <Lock className="h-5 w-5 text-[#3978F6] shrink-0" />
            )}
            <h2
              id="gateway-modal-title"
              className="font-display text-lg font-bold text-white truncate"
            >
              {grantedUrl ? 'WebLocker Gateway · Unlocked' : `Unlock ${site.name}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close gateway modal"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          {!grantedUrl ? (
            <form onSubmit={handleVerify} className="space-y-4">
              <div className="rounded-lg border border-white/[0.08] bg-[#0B1220] p-4">
                <p className="text-xs text-slate-400">Protected Destination</p>
                <p className="font-display text-base font-semibold text-white mt-0.5">
                  {site.name}
                </p>
                <p className="font-mono text-xs text-slate-400 truncate mt-1">{site.url}</p>
              </div>

              {isExamplePreview && (
                <p className="text-xs text-[#35C98A]">
                  Interactive Example Mode: enter <code className="font-mono text-white">muse-demo</code>{' '}
                  to test unlocking Muse.ai.
                </p>
              )}

              <div>
                <label
                  htmlFor="gateway-lock-password"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Website Lock Password
                </label>
                <div className="relative">
                  <input
                    id="gateway-lock-password"
                    type={showPass ? 'text' : 'password'}
                    required
                    autoFocus
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter individual website password"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-lg bg-[#0B1220] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#3978F6]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-300"
                  role="alert"
                >
                  {error}
                </div>
              )}

              <div className="pt-1 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-lg border border-white/15 bg-[#0B1220] text-slate-200 hover:text-white text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#3978F6] hover:bg-[#2E66D8] text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <Unlock className="h-4 w-4" />
                  {loading ? 'Verifying...' : 'Verify & Unlock'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-5">
              <div className="rounded-lg border border-[#35C98A]/35 bg-[#35C98A]/10 p-4 flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-[#35C98A] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-white">
                    Access Granted via WebLocker Gateway
                  </p>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    Your password for <strong className="text-white">{site.name}</strong> was
                    verified securely. You can now launch the destination in a new tab.
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-white/[0.08] bg-[#0B1220] p-4 flex items-center justify-between gap-3">
                <span className="font-mono text-xs text-slate-300 truncate">{grantedUrl}</span>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-white/10 text-xs text-slate-300 hover:text-white shrink-0 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">
                Security note: WebLocker provides a password-protected gateway for launching saved
                links. Standard web apps cannot block direct address-bar navigation in your browser.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-lg border border-white/15 bg-[#0B1220] text-slate-200 hover:text-white text-sm font-medium cursor-pointer"
                >
                  Done
                </button>
                <a
                  href={grantedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#35C98A] hover:bg-[#2BB47A] text-[#0B1220] text-sm font-semibold transition-colors"
                >
                  Open {site.name} in New Tab
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface DeleteConfirmModalProps {
  site: WebsiteItem | null;
  loading: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  site,
  loading,
  onCancel,
  onConfirm,
}) => {
  if (!site) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#142138] p-6 shadow-2xl">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <h2 id="delete-modal-title" className="font-display text-lg font-bold text-white">
              Remove {site.name}?
            </h2>
            <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
              This will permanently delete <span className="font-mono text-white">{site.url}</span>{' '}
              and its hashed lock password from your WebLocker vault.
            </p>
          </div>
        </div>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-white/15 bg-[#0B1220] text-slate-200 hover:text-white text-sm font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'Deleting...' : 'Delete Website'}
          </button>
        </div>
      </div>
    </div>
  );
};

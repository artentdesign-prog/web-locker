import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'weblocker-db.json');

// Ephemeral fallback signing key when SESSION_SECRET is not configured in env
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const ENV_ADMIN_PASSCODE =
  process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0
    ? process.env.ADMIN_PASSCODE.trim()
    : '';

const EMAIL_DELIVERY_MODE: 'smtp' | 'local-preview' =
  process.env.SMTP_HOST && process.env.SMTP_HOST.trim().length > 0
    ? 'smtp'
    : 'local-preview';

const SESSION_COOKIE_NAME = 'wl_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const OTP_TTL_MS = 10 * 60 * 1000;
const BCRYPT_ROUNDS = 10;

interface UserRecord {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: 'user' | 'admin';
  status: 'active' | 'suspended';
  emailVerified: boolean;
  isDemo: boolean;
  failedLoginAttempts: number;
  loginLockoutUntil: number | null;
  preferences: {
    confirmBeforeLaunch: boolean;
    strictSessionTimeout: boolean;
    notifyOnFailedUnlock: boolean;
  };
  createdAt: string;
  lastLoginAt: string | null;
}

interface WebsiteRecord {
  id: string;
  userId: string;
  ownerEmail: string;
  name: string;
  url: string;
  lockPasswordHash: string;
  isLocked: boolean;
  failedUnlockAttempts: number;
  lockoutUntil: number | null;
  unlockCount: number;
  lastUnlockedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface OtpRecord {
  id: string;
  email: string;
  purpose: 'verify_email' | 'reset_password';
  codeHash: string;
  salt: string;
  attempts: number;
  expiresAt: number;
  used: boolean;
  createdAt: string;
}

interface SessionRecord {
  id: string;
  userId: string;
  expiresAt: number;
  createdAt: string;
  userAgent: string;
}

interface SecurityLogRecord {
  id: string;
  userId: string | null;
  actorEmail: string;
  eventType:
    | 'REGISTER'
    | 'OTP_VERIFIED'
    | 'LOGIN_SUCCESS'
    | 'LOGIN_FAILED'
    | 'LOGIN_LOCKOUT'
    | 'LOGOUT'
    | 'PASSWORD_RESET'
    | 'PASSWORD_CHANGED'
    | 'SITE_ADDED'
    | 'SITE_UPDATED'
    | 'SITE_DELETED'
    | 'UNLOCK_SUCCESS'
    | 'UNLOCK_FAILED'
    | 'UNLOCK_LOCKOUT'
    | 'ADMIN_CLAIMED'
    | 'ADMIN_ELEVATED'
    | 'ADMIN_USER_STATUS'
    | 'ADMIN_USER_ROLE'
    | 'ADMIN_USER_DELETED'
    | 'DEMO_SESSION';
  target: string;
  detail: string;
  severity: 'info' | 'warning' | 'critical';
  ipAddress: string;
  createdAt: string;
}

interface GatewayTokenRecord {
  token: string;
  userId: string;
  websiteId: string;
  expiresAt: number;
  used: boolean;
}

interface DatabaseState {
  users: UserRecord[];
  websites: WebsiteRecord[];
  otps: OtpRecord[];
  sessions: SessionRecord[];
  logs: SecurityLogRecord[];
  claimedAdminPasscodeHash: string | null;
}

interface AuthedRequest extends Request {
  user?: UserRecord;
  sessionId?: string;
}

const gatewayTokens = new Map<string, GatewayTokenRecord>();
const ipRateLimits = new Map<string, { count: number; resetAt: number }>();

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadDatabase(): DatabaseState {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    const initial: DatabaseState = {
      users: [],
      websites: [],
      otps: [],
      sessions: [],
      logs: [],
      claimedAdminPasscodeHash: null,
    };
    saveDatabase(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseState>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      websites: Array.isArray(parsed.websites) ? parsed.websites : [],
      otps: Array.isArray(parsed.otps) ? parsed.otps : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
      claimedAdminPasscodeHash:
        typeof parsed.claimedAdminPasscodeHash === 'string'
          ? parsed.claimedAdminPasscodeHash
          : null,
    };
  } catch {
    return {
      users: [],
      websites: [],
      otps: [],
      sessions: [],
      logs: [],
      claimedAdminPasscodeHash: null,
    };
  }
}

function saveDatabase(state: DatabaseState) {
  ensureDataDir();
  const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, DB_FILE);
}

let db: DatabaseState = loadDatabase();

function pruneExpired() {
  const now = Date.now();
  db.sessions = db.sessions.filter((s) => s.expiresAt > now);
  db.otps = db.otps.filter((o) => !o.used && o.expiresAt > now - 60_000);
  if (db.logs.length > 500) {
    db.logs = db.logs.slice(0, 500);
  }
  for (const [k, v] of gatewayTokens.entries()) {
    if (v.expiresAt < now || v.used) {
      gatewayTokens.delete(k);
    }
  }
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim().slice(0, 64);
  }
  return (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
}

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const existing = ipRateLimits.get(key);
  if (!existing || existing.resetAt <= now) {
    ipRateLimits.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= maxRequests) {
    return false;
  }
  existing.count += 1;
  return true;
}

function addSecurityLog(entry: Omit<SecurityLogRecord, 'id' | 'createdAt'>) {
  const record: SecurityLogRecord = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    ...entry,
  };
  db.logs.unshift(record);
  if (db.logs.length > 500) {
    db.logs.length = 500;
  }
  saveDatabase(db);
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 180;
}

function validateWebUrl(raw: string): { valid: boolean; normalized: string; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1000) {
    return { valid: false, normalized: '', error: 'Please enter a valid website URL.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      normalized: '',
      error: 'URL must include http:// or https:// (for example, https://muse.ai).',
    };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      valid: false,
      normalized: '',
      error: 'Only HTTP and HTTPS website URLs are permitted.',
    };
  }
  if (!parsed.hostname || parsed.hostname.length > 255) {
    return { valid: false, normalized: '', error: 'Website hostname is invalid.' };
  }
  return { valid: true, normalized: parsed.toString() };
}

function hashOtp(code: string, salt: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(`${salt}:${code}`).digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signSessionId(sessionId: string): string {
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(sessionId).digest('hex');
  return `${sessionId}.${sig}`;
}

function verifySignedSessionCookie(cookieVal: unknown): string | null {
  if (typeof cookieVal !== 'string') return null;
  const parts = cookieVal.split('.');
  if (parts.length !== 2) return null;
  const [sessionId, sig] = parts;
  if (!sessionId || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(sessionId).digest('hex');
  if (!timingSafeHexEqual(sig, expectedSig)) return null;
  return sessionId;
}

function setSessionCookie(res: Response, sessionId: string) {
  const signed = signSessionId(sessionId);
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  // Emit HttpOnly; Secure; SameSite=None; Partitioned explicitly for iframe + HTTPS compatibility
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(signed)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`,
  );
}

function clearSessionCookie(res: Response) {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`,
  );
}

function toPublicUser(u: UserRecord) {
  return {
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    role: u.role,
    status: u.status,
    emailVerified: u.emailVerified,
    isDemo: u.isDemo,
    preferences: u.preferences,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
  };
}

function toPublicWebsite(w: WebsiteRecord) {
  return {
    id: w.id,
    ownerEmail: w.ownerEmail,
    name: w.name,
    url: w.url,
    isLocked: w.isLocked,
    failedUnlockAttempts: w.failedUnlockAttempts,
    lockoutUntil: w.lockoutUntil,
    unlockCount: w.unlockCount,
    lastUnlockedAt: w.lastUnlockedAt,
    createdAt: w.createdAt,
    updatedAt: w.updatedAt,
  };
}

function issueOtp(email: string, purpose: 'verify_email' | 'reset_password'): string {
  // Invalidate prior active OTPs for same email & purpose
  for (const otp of db.otps) {
    if (otp.email === email && otp.purpose === purpose && !otp.used) {
      otp.used = true;
    }
  }
  const code = String(crypto.randomInt(100000, 999999));
  const salt = crypto.randomBytes(16).toString('hex');
  db.otps.push({
    id: crypto.randomUUID(),
    email,
    purpose,
    codeHash: hashOtp(code, salt),
    salt,
    attempts: 0,
    expiresAt: Date.now() + OTP_TTL_MS,
    used: false,
    createdAt: new Date().toISOString(),
  });
  saveDatabase(db);
  return code;
}

function createUserSession(user: UserRecord, req: Request, res: Response): string {
  pruneExpired();
  const sessionId = crypto.randomUUID();
  db.sessions.push({
    id: sessionId,
    userId: user.id,
    expiresAt: Date.now() + SESSION_TTL_MS,
    createdAt: new Date().toISOString(),
    userAgent: sanitizeText(req.headers['user-agent'] || 'unknown', 180),
  });
  saveDatabase(db);
  setSessionCookie(res, sessionId);
  return sessionId;
}

function verifyCsrf(req: Request, res: Response, next: NextFunction) {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }
  const xrw = req.headers['x-requested-with'];
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();

  if (origin) {
    try {
      const originHost = new URL(origin).host;
      if (host && originHost !== host) {
        res.status(403).json({ error: 'Cross-origin mutation blocked.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Invalid Origin header.' });
      return;
    }
  }

  if (xrw !== 'WebLocker' && !origin) {
    res.status(403).json({ error: 'Missing required request verification header.' });
    return;
  }

  next();
}

function attachUser(req: AuthedRequest, _res: Response, next: NextFunction) {
  pruneExpired();
  const rawCookie = req.cookies?.[SESSION_COOKIE_NAME];
  const sessionId = verifySignedSessionCookie(rawCookie);
  if (!sessionId) {
    next();
    return;
  }
  const session = db.sessions.find((s) => s.id === sessionId && s.expiresAt > Date.now());
  if (!session) {
    next();
    return;
  }
  const user = db.users.find((u) => u.id === session.userId);
  if (!user || user.status === 'suspended') {
    next();
    return;
  }
  req.user = user;
  req.sessionId = session.id;
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  next();
}

function requireVerifiedAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  if (!req.user.emailVerified) {
    res.status(403).json({ error: 'Please verify your email address with OTP before continuing.' });
    return;
  }
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(express.json({ limit: '64kb' }));
  app.use(cookieParser());
  app.use('/api', verifyCsrf);
  app.use('/api', attachUser);

  // System capability status (no secrets exposed)
  app.get('/api/system/status', (req: AuthedRequest, res: Response) => {
    const adminExists = db.users.some((u) => u.role === 'admin' && !u.isDemo);
    const hasAdminCredential = Boolean(ENV_ADMIN_PASSCODE || db.claimedAdminPasscodeHash);
    res.json({
      emailDeliveryMode: EMAIL_DELIVERY_MODE,
      adminExists,
      adminClaimAvailable: !adminExists && !hasAdminCredential,
      envAdminPasscodeConfigured: Boolean(ENV_ADMIN_PASSCODE),
      authenticated: Boolean(req.user),
    });
  });

  // Current user session
  app.get('/api/auth/me', (req: AuthedRequest, res: Response) => {
    const adminExists = db.users.some((u) => u.role === 'admin' && !u.isDemo);
    const hasAdminCredential = Boolean(ENV_ADMIN_PASSCODE || db.claimedAdminPasscodeHash);
    if (!req.user) {
      res.json({
        user: null,
        system: {
          emailDeliveryMode: EMAIL_DELIVERY_MODE,
          adminExists,
          adminClaimAvailable: !adminExists && !hasAdminCredential,
          envAdminPasscodeConfigured: Boolean(ENV_ADMIN_PASSCODE),
        },
      });
      return;
    }
    res.json({
      user: toPublicUser(req.user),
      system: {
        emailDeliveryMode: EMAIL_DELIVERY_MODE,
        adminExists,
        adminClaimAvailable: !adminExists && !hasAdminCredential,
        envAdminPasscodeConfigured: Boolean(ENV_ADMIN_PASSCODE),
      },
    });
  });

  // User registration + OTP issuance
  app.post('/api/auth/register', async (req: AuthedRequest, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`reg:${ip}`, 15, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many registration attempts. Please wait a few minutes.' });
      return;
    }

    const fullName = sanitizeText(req.body?.fullName, 80);
    const email = sanitizeText(req.body?.email, 180).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }

    const existing = db.users.find((u) => u.email === email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const newUser: UserRecord = {
      id: crypto.randomUUID(),
      fullName,
      email,
      passwordHash,
      role: 'user',
      status: 'active',
      emailVerified: false,
      isDemo: false,
      failedLoginAttempts: 0,
      loginLockoutUntil: null,
      preferences: {
        confirmBeforeLaunch: true,
        strictSessionTimeout: false,
        notifyOnFailedUnlock: true,
      },
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
    };

    db.users.push(newUser);
    saveDatabase(db);

    const otpCode = issueOtp(email, 'verify_email');
    addSecurityLog({
      userId: newUser.id,
      actorEmail: email,
      eventType: 'REGISTER',
      target: email,
      detail: 'New account registered; email verification OTP issued.',
      severity: 'info',
      ipAddress: ip,
    });

    res.status(201).json({
      message: 'Account created. Please verify your email with the 6-digit OTP code.',
      email,
      emailDeliveryMode: EMAIL_DELIVERY_MODE,
      ...(EMAIL_DELIVERY_MODE === 'local-preview' ? { demoPreviewOtp: otpCode } : {}),
    });
  });

  // Verify Email OTP
  app.post('/api/auth/verify-otp', (req: AuthedRequest, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`otp:${ip}`, 25, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many verification attempts. Please wait a few minutes.' });
      return;
    }

    const email = sanitizeText(req.body?.email, 180).toLowerCase();
    const code = sanitizeText(req.body?.code, 12);

    if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
      res.status(400).json({ error: 'Please provide a valid email and 6-digit verification code.' });
      return;
    }

    const user = db.users.find((u) => u.email === email);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const otp = db.otps.find(
      (o) => o.email === email && o.purpose === 'verify_email' && !o.used,
    );
    if (!otp) {
      res.status(400).json({ error: 'No active verification code found. Request a new OTP.' });
      return;
    }
    if (otp.expiresAt < Date.now()) {
      otp.used = true;
      saveDatabase(db);
      res.status(400).json({ error: 'Verification code has expired. Request a new OTP.' });
      return;
    }
    if (otp.attempts >= 5) {
      otp.used = true;
      saveDatabase(db);
      res.status(429).json({ error: 'Maximum OTP attempts exceeded. Request a new code.' });
      return;
    }

    const computed = hashOtp(code, otp.salt);
    if (!timingSafeHexEqual(computed, otp.codeHash)) {
      otp.attempts += 1;
      saveDatabase(db);
      const remaining = Math.max(0, 5 - otp.attempts);
      res.status(400).json({
        error: `Invalid verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
      });
      return;
    }

    otp.used = true;
    user.emailVerified = true;
    user.lastLoginAt = new Date().toISOString();
    saveDatabase(db);

    createUserSession(user, req, res);
    addSecurityLog({
      userId: user.id,
      actorEmail: user.email,
      eventType: 'OTP_VERIFIED',
      target: user.email,
      detail: 'Email address verified via 6-digit OTP; session started.',
      severity: 'info',
      ipAddress: ip,
    });

    res.json({
      message: 'Email verified successfully.',
      user: toPublicUser(user),
    });
  });

  // Resend Email OTP
  app.post('/api/auth/resend-otp', (req: AuthedRequest, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`resend:${ip}`, 10, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many OTP requests. Please wait a few minutes.' });
      return;
    }
    const email = sanitizeText(req.body?.email, 180).toLowerCase();
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const user = db.users.find((u) => u.email === email);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (user.emailVerified) {
      res.status(400).json({ error: 'Email is already verified. You can sign in.' });
      return;
    }
    const otpCode = issueOtp(email, 'verify_email');
    res.json({
      message: 'A new 6-digit verification code has been issued.',
      emailDeliveryMode: EMAIL_DELIVERY_MODE,
      ...(EMAIL_DELIVERY_MODE === 'local-preview' ? { demoPreviewOtp: otpCode } : {}),
    });
  });

  // Standard Login
  app.post('/api/auth/login', async (req: AuthedRequest, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`login:${ip}`, 30, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many login requests from this network. Try again shortly.' });
      return;
    }

    const email = sanitizeText(req.body?.email, 180).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = db.users.find((u) => u.email === email);
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (user.status === 'suspended') {
      res.status(403).json({
        error: 'This account has been suspended by an administrator.',
      });
      return;
    }

    if (user.loginLockoutUntil && user.loginLockoutUntil > Date.now()) {
      const waitSeconds = Math.ceil((user.loginLockoutUntil - Date.now()) / 1000);
      res.status(429).json({
        error: `Account temporarily locked due to repeated failed attempts. Try again in ${waitSeconds}s.`,
        lockoutSeconds: waitSeconds,
      });
      return;
    }

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      user.failedLoginAttempts += 1;
      if (user.failedLoginAttempts >= 5) {
        user.loginLockoutUntil = Date.now() + 5 * 60 * 1000;
        addSecurityLog({
          userId: user.id,
          actorEmail: user.email,
          eventType: 'LOGIN_LOCKOUT',
          target: user.email,
          detail: '5 consecutive failed login attempts triggered 5-minute lockout.',
          severity: 'critical',
          ipAddress: ip,
        });
      } else {
        addSecurityLog({
          userId: user.id,
          actorEmail: user.email,
          eventType: 'LOGIN_FAILED',
          target: user.email,
          detail: `Failed login attempt (${user.failedLoginAttempts}/5).`,
          severity: 'warning',
          ipAddress: ip,
        });
      }
      saveDatabase(db);
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (!user.emailVerified) {
      const otpCode = issueOtp(user.email, 'verify_email');
      res.status(403).json({
        error: 'Email verification required before signing in.',
        requiresVerification: true,
        email: user.email,
        emailDeliveryMode: EMAIL_DELIVERY_MODE,
        ...(EMAIL_DELIVERY_MODE === 'local-preview' ? { demoPreviewOtp: otpCode } : {}),
      });
      return;
    }

    user.failedLoginAttempts = 0;
    user.loginLockoutUntil = null;
    user.lastLoginAt = new Date().toISOString();
    saveDatabase(db);

    createUserSession(user, req, res);
    addSecurityLog({
      userId: user.id,
      actorEmail: user.email,
      eventType: 'LOGIN_SUCCESS',
      target: user.email,
      detail: 'Authenticated session created via HttpOnly cookie.',
      severity: 'info',
      ipAddress: ip,
    });

    res.json({ user: toPublicUser(user) });
  });

  // Clearly labelled Demo Mode entry (non-admin isolated sandbox user)
  app.post('/api/auth/demo', async (req: AuthedRequest, res: Response) => {
    const ip = getClientIp(req);
    const demoEmail = 'demo@weblocker.app';
    let demoUser = db.users.find((u) => u.email === demoEmail);
    if (!demoUser) {
      const ephemeralDemoHash = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), BCRYPT_ROUNDS);
      demoUser = {
        id: crypto.randomUUID(),
        fullName: 'Demo Workspace User',
        email: demoEmail,
        passwordHash: ephemeralDemoHash,
        role: 'user',
        status: 'active',
        emailVerified: true,
        isDemo: true,
        failedLoginAttempts: 0,
        loginLockoutUntil: null,
        preferences: {
          confirmBeforeLaunch: true,
          strictSessionTimeout: false,
          notifyOnFailedUnlock: true,
        },
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      };
      db.users.push(demoUser);
      saveDatabase(db);
    } else {
      demoUser.lastLoginAt = new Date().toISOString();
      demoUser.status = 'active';
      saveDatabase(db);
    }

    createUserSession(demoUser, req, res);
    addSecurityLog({
      userId: demoUser.id,
      actorEmail: demoUser.email,
      eventType: 'DEMO_SESSION',
      target: demoUser.email,
      detail: 'Clearly labelled Demo Mode session started.',
      severity: 'info',
      ipAddress: ip,
    });

    res.json({ user: toPublicUser(demoUser) });
  });

  // Forgot Password -> issue reset OTP
  app.post('/api/auth/forgot-password', (req: AuthedRequest, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`forgot:${ip}`, 10, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many reset requests. Please wait a few minutes.' });
      return;
    }

    const email = sanitizeText(req.body?.email, 180).toLowerCase();
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const user = db.users.find((u) => u.email === email && !u.isDemo);
    let otpCode: string | undefined;
    if (user) {
      otpCode = issueOtp(email, 'reset_password');
    }

    res.json({
      message:
        'If an account exists for that email, a 6-digit password reset code has been generated.',
      emailDeliveryMode: EMAIL_DELIVERY_MODE,
      ...(EMAIL_DELIVERY_MODE === 'local-preview' && otpCode ? { demoPreviewOtp: otpCode } : {}),
    });
  });

  // Reset Password with OTP
  app.post('/api/auth/reset-password', async (req: AuthedRequest, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`reset:${ip}`, 15, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many password reset attempts. Please wait.' });
      return;
    }

    const email = sanitizeText(req.body?.email, 180).toLowerCase();
    const code = sanitizeText(req.body?.code, 12);
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
      res.status(400).json({ error: 'Valid email and 6-digit reset code are required.' });
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      return;
    }

    const user = db.users.find((u) => u.email === email && !u.isDemo);
    if (!user) {
      res.status(400).json({ error: 'Invalid email or verification code.' });
      return;
    }

    const otp = db.otps.find(
      (o) => o.email === email && o.purpose === 'reset_password' && !o.used,
    );
    if (!otp || otp.expiresAt < Date.now() || otp.attempts >= 5) {
      if (otp) {
        otp.used = true;
        saveDatabase(db);
      }
      res.status(400).json({ error: 'Reset code is invalid or expired. Please request a new one.' });
      return;
    }

    const computed = hashOtp(code, otp.salt);
    if (!timingSafeHexEqual(computed, otp.codeHash)) {
      otp.attempts += 1;
      saveDatabase(db);
      res.status(400).json({ error: 'Incorrect verification code.' });
      return;
    }

    otp.used = true;
    user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    user.failedLoginAttempts = 0;
    user.loginLockoutUntil = null;
    user.emailVerified = true;
    // Invalidate all existing sessions for security
    db.sessions = db.sessions.filter((s) => s.userId !== user.id);
    saveDatabase(db);

    addSecurityLog({
      userId: user.id,
      actorEmail: user.email,
      eventType: 'PASSWORD_RESET',
      target: user.email,
      detail: 'Password reset completed via verified OTP; prior sessions revoked.',
      severity: 'info',
      ipAddress: ip,
    });

    res.json({ message: 'Password updated successfully. Please sign in with your new password.' });
  });

  // Logout
  app.post('/api/auth/logout', (req: AuthedRequest, res: Response) => {
    const ip = getClientIp(req);
    if (req.sessionId) {
      db.sessions = db.sessions.filter((s) => s.id !== req.sessionId);
      saveDatabase(db);
    }
    if (req.user) {
      addSecurityLog({
        userId: req.user.id,
        actorEmail: req.user.email,
        eventType: 'LOGOUT',
        target: req.user.email,
        detail: 'User signed out and session invalidated.',
        severity: 'info',
        ipAddress: ip,
      });
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // Update Profile & Preferences
  app.patch('/api/account/profile', requireVerifiedAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const fullName = sanitizeText(req.body?.fullName, 80);
    if (fullName.length >= 2) {
      user.fullName = fullName;
    }
    if (req.body?.preferences && typeof req.body.preferences === 'object') {
      const prefs = req.body.preferences;
      if (typeof prefs.confirmBeforeLaunch === 'boolean') {
        user.preferences.confirmBeforeLaunch = prefs.confirmBeforeLaunch;
      }
      if (typeof prefs.strictSessionTimeout === 'boolean') {
        user.preferences.strictSessionTimeout = prefs.strictSessionTimeout;
      }
      if (typeof prefs.notifyOnFailedUnlock === 'boolean') {
        user.preferences.notifyOnFailedUnlock = prefs.notifyOnFailedUnlock;
      }
    }
    saveDatabase(db);
    res.json({ user: toPublicUser(user) });
  });

  // Change Account Password
  app.post(
    '/api/account/change-password',
    requireVerifiedAuth,
    async (req: AuthedRequest, res: Response) => {
      const user = req.user!;
      if (user.isDemo) {
        res.status(403).json({ error: 'Password changes are disabled for the shared Demo Mode account.' });
        return;
      }
      const currentPassword =
        typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

      if (!currentPassword || newPassword.length < 8 || newPassword.length > 128) {
        res.status(400).json({ error: 'Provide your current password and a new password (8+ chars).' });
        return;
      }

      const valid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!valid) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }

      user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
      saveDatabase(db);
      addSecurityLog({
        userId: user.id,
        actorEmail: user.email,
        eventType: 'PASSWORD_CHANGED',
        target: user.email,
        detail: 'Account master password updated.',
        severity: 'info',
        ipAddress: getClientIp(req),
      });
      res.json({ message: 'Account password updated successfully.' });
    },
  );

  // List User's Private Locker Websites
  app.get('/api/websites', requireVerifiedAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const sites = db.websites
      .filter((w) => w.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toPublicWebsite);
    res.json({ websites: sites });
  });

  // Add Website to Private Locker
  app.post('/api/websites', requireVerifiedAuth, async (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const ip = getClientIp(req);

    const ownerEmail = sanitizeText(req.body?.ownerEmail, 180).toLowerCase();
    const name = sanitizeText(req.body?.name, 80);
    const urlInput = sanitizeText(req.body?.url, 1000);
    const lockPassword = typeof req.body?.lockPassword === 'string' ? req.body.lockPassword : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

    if (!isValidEmail(ownerEmail)) {
      res.status(400).json({ error: 'Please provide a valid owner email address.' });
      return;
    }
    if (name.length < 1) {
      res.status(400).json({ error: 'Please enter a website name (for example, Muse.ai).' });
      return;
    }
    const urlCheck = validateWebUrl(urlInput);
    if (!urlCheck.valid) {
      res.status(400).json({ error: urlCheck.error });
      return;
    }
    if (lockPassword.length < 4 || lockPassword.length > 128) {
      res.status(400).json({ error: 'Lock password must be between 4 and 128 characters.' });
      return;
    }
    if (lockPassword !== confirmPassword) {
      res.status(400).json({ error: 'Lock password and confirmation do not match.' });
      return;
    }

    const lockPasswordHash = await bcrypt.hash(lockPassword, BCRYPT_ROUNDS);
    const now = new Date().toISOString();
    const record: WebsiteRecord = {
      id: crypto.randomUUID(),
      userId: user.id,
      ownerEmail,
      name,
      url: urlCheck.normalized,
      lockPasswordHash,
      isLocked: true,
      failedUnlockAttempts: 0,
      lockoutUntil: null,
      unlockCount: 0,
      lastUnlockedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    db.websites.push(record);
    saveDatabase(db);

    addSecurityLog({
      userId: user.id,
      actorEmail: user.email,
      eventType: 'SITE_ADDED',
      target: `${name} (${urlCheck.normalized})`,
      detail: 'Website added to personal locker with bcrypt-hashed gateway password.',
      severity: 'info',
      ipAddress: ip,
    });

    res.status(201).json({ website: toPublicWebsite(record) });
  });

  // Update Saved Website (strictly owned by user)
  app.patch('/api/websites/:id', requireVerifiedAuth, async (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const site = db.websites.find((w) => w.id === req.params.id);
    if (!site || site.userId !== user.id) {
      res.status(404).json({ error: 'Website entry not found in your locker.' });
      return;
    }

    const ownerEmail = sanitizeText(req.body?.ownerEmail, 180).toLowerCase();
    const name = sanitizeText(req.body?.name, 80);
    const urlInput = sanitizeText(req.body?.url, 1000);
    const newLockPassword =
      typeof req.body?.lockPassword === 'string' ? req.body.lockPassword : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

    if (ownerEmail) {
      if (!isValidEmail(ownerEmail)) {
        res.status(400).json({ error: 'Please provide a valid owner email address.' });
        return;
      }
      site.ownerEmail = ownerEmail;
    }
    if (name) {
      site.name = name;
    }
    if (urlInput) {
      const urlCheck = validateWebUrl(urlInput);
      if (!urlCheck.valid) {
        res.status(400).json({ error: urlCheck.error });
        return;
      }
      site.url = urlCheck.normalized;
    }
    if (newLockPassword.length > 0) {
      if (newLockPassword.length < 4 || newLockPassword.length > 128) {
        res.status(400).json({ error: 'New lock password must be 4 to 128 characters.' });
        return;
      }
      if (newLockPassword !== confirmPassword) {
        res.status(400).json({ error: 'New lock password and confirmation do not match.' });
        return;
      }
      site.lockPasswordHash = await bcrypt.hash(newLockPassword, BCRYPT_ROUNDS);
      site.failedUnlockAttempts = 0;
      site.lockoutUntil = null;
    }

    site.updatedAt = new Date().toISOString();
    saveDatabase(db);

    addSecurityLog({
      userId: user.id,
      actorEmail: user.email,
      eventType: 'SITE_UPDATED',
      target: `${site.name} (${site.url})`,
      detail: newLockPassword ? 'Website metadata and lock password updated.' : 'Website metadata updated.',
      severity: 'info',
      ipAddress: getClientIp(req),
    });

    res.json({ website: toPublicWebsite(site) });
  });

  // Delete Saved Website (strictly owned by user)
  app.delete('/api/websites/:id', requireVerifiedAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const idx = db.websites.findIndex((w) => w.id === req.params.id && w.userId === user.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Website entry not found in your locker.' });
      return;
    }
    const [removed] = db.websites.splice(idx, 1);
    saveDatabase(db);

    addSecurityLog({
      userId: user.id,
      actorEmail: user.email,
      eventType: 'SITE_DELETED',
      target: `${removed.name} (${removed.url})`,
      detail: 'Website removed from personal locker.',
      severity: 'info',
      ipAddress: getClientIp(req),
    });

    res.json({ ok: true });
  });

  // Secure Gateway Password Verification & Unlock
  app.post(
    '/api/websites/:id/unlock',
    requireVerifiedAuth,
    async (req: AuthedRequest, res: Response) => {
      const user = req.user!;
      const ip = getClientIp(req);

      if (!checkRateLimit(`unlock:${ip}`, 40, 5 * 60 * 1000)) {
        res.status(429).json({ error: 'Too many unlock requests. Please wait a few minutes.' });
        return;
      }

      const site = db.websites.find((w) => w.id === req.params.id);
      if (!site || site.userId !== user.id) {
        res.status(404).json({ error: 'Website entry not found in your locker.' });
        return;
      }

      if (site.lockoutUntil && site.lockoutUntil > Date.now()) {
        const waitSeconds = Math.ceil((site.lockoutUntil - Date.now()) / 1000);
        res.status(429).json({
          error: `Gateway temporarily locked after 5 failed attempts. Retry in ${waitSeconds}s.`,
          lockoutSeconds: waitSeconds,
        });
        return;
      }

      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!password) {
        res.status(400).json({ error: 'Please enter the lock password for this website.' });
        return;
      }

      const verified = await bcrypt.compare(password, site.lockPasswordHash);
      if (!verified) {
        site.failedUnlockAttempts += 1;
        if (site.failedUnlockAttempts >= 5) {
          site.lockoutUntil = Date.now() + 3 * 60 * 1000;
          addSecurityLog({
            userId: user.id,
            actorEmail: user.email,
            eventType: 'UNLOCK_LOCKOUT',
            target: `${site.name} (${site.url})`,
            detail: '5 failed gateway password attempts triggered 3-minute website lockout.',
            severity: 'critical',
            ipAddress: ip,
          });
        } else {
          addSecurityLog({
            userId: user.id,
            actorEmail: user.email,
            eventType: 'UNLOCK_FAILED',
            target: `${site.name} (${site.url})`,
            detail: `Failed gateway unlock attempt (${site.failedUnlockAttempts}/5).`,
            severity: 'warning',
            ipAddress: ip,
          });
        }
        saveDatabase(db);
        const remaining = Math.max(0, 5 - site.failedUnlockAttempts);
        res.status(401).json({
          error:
            remaining > 0
              ? `Incorrect lock password. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining before temporary lockout.`
              : 'Gateway temporarily locked for 3 minutes due to repeated failed attempts.',
          failedUnlockAttempts: site.failedUnlockAttempts,
          lockoutUntil: site.lockoutUntil,
        });
        return;
      }

      site.failedUnlockAttempts = 0;
      site.lockoutUntil = null;
      site.unlockCount += 1;
      site.lastUnlockedAt = new Date().toISOString();
      saveDatabase(db);

      const gatewayToken = crypto.randomBytes(24).toString('hex');
      gatewayTokens.set(gatewayToken, {
        token: gatewayToken,
        userId: user.id,
        websiteId: site.id,
        expiresAt: Date.now() + 60 * 1000,
        used: false,
      });

      addSecurityLog({
        userId: user.id,
        actorEmail: user.email,
        eventType: 'UNLOCK_SUCCESS',
        target: `${site.name} (${site.url})`,
        detail: 'Gateway password verified on server; single-use launch pass issued.',
        severity: 'info',
        ipAddress: ip,
      });

      res.json({
        verified: true,
        gatewayToken,
        targetUrl: site.url,
        siteName: site.name,
        website: toPublicWebsite(site),
      });
    },
  );

  // First-Run Admin Claim (only when ADMIN_PASSCODE env is unset and no admin exists yet)
  app.post('/api/admin/claim', requireVerifiedAuth, async (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    if (user.isDemo) {
      res.status(403).json({ error: 'Demo Mode users cannot claim administrator access.' });
      return;
    }

    const adminExists = db.users.some((u) => u.role === 'admin' && !u.isDemo);
    if (ENV_ADMIN_PASSCODE || db.claimedAdminPasscodeHash || adminExists) {
      res.status(403).json({ error: 'Administrator setup has already been configured.' });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 8 || passcode.length > 128) {
      res.status(400).json({ error: 'Admin setup passcode must be at least 8 characters.' });
      return;
    }

    db.claimedAdminPasscodeHash = await bcrypt.hash(passcode, BCRYPT_ROUNDS);
    user.role = 'admin';
    saveDatabase(db);

    addSecurityLog({
      userId: user.id,
      actorEmail: user.email,
      eventType: 'ADMIN_CLAIMED',
      target: user.email,
      detail: 'Initial administrator role claimed and server passcode hash locked.',
      severity: 'info',
      ipAddress: getClientIp(req),
    });

    res.json({ user: toPublicUser(user), message: 'Administrator privileges enabled.' });
  });

  // Elevate to Admin using configured ADMIN_PASSCODE or claimed passcode
  app.post('/api/admin/elevate', requireVerifiedAuth, async (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const ip = getClientIp(req);

    if (!checkRateLimit(`elevate:${ip}`, 10, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many elevation attempts. Please wait a few minutes.' });
      return;
    }
    if (user.isDemo) {
      res.status(403).json({ error: 'Demo Mode accounts cannot elevate to Administrator.' });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ error: 'Admin passcode is required.' });
      return;
    }

    let authorized = false;
    if (ENV_ADMIN_PASSCODE) {
      const a = crypto.createHash('sha256').update(passcode).digest('hex');
      const b = crypto.createHash('sha256').update(ENV_ADMIN_PASSCODE).digest('hex');
      authorized = timingSafeHexEqual(a, b);
    } else if (db.claimedAdminPasscodeHash) {
      authorized = await bcrypt.compare(passcode, db.claimedAdminPasscodeHash);
    }

    if (!authorized) {
      res.status(403).json({ error: 'Invalid administrator passcode.' });
      return;
    }

    user.role = 'admin';
    saveDatabase(db);

    addSecurityLog({
      userId: user.id,
      actorEmail: user.email,
      eventType: 'ADMIN_ELEVATED',
      target: user.email,
      detail: 'Account elevated to administrator via verified server passcode.',
      severity: 'info',
      ipAddress: ip,
    });

    res.json({ user: toPublicUser(user), message: 'Administrator access granted.' });
  });

  // Admin Overview, User Management & Security Audit Logs
  app.get('/api/admin/overview', requireVerifiedAuth, requireAdmin, (_req: AuthedRequest, res: Response) => {
    const totalUsers = db.users.length;
    const verifiedUsers = db.users.filter((u) => u.emailVerified).length;
    const suspendedUsers = db.users.filter((u) => u.status === 'suspended').length;
    const totalWebsites = db.websites.length;
    const totalUnlocks = db.websites.reduce((sum, w) => sum + w.unlockCount, 0);
    const activeLockouts = db.websites.filter(
      (w) => w.lockoutUntil !== null && w.lockoutUntil > Date.now(),
    ).length;

    const domainCounts = new Map<string, number>();
    for (const site of db.websites) {
      try {
        const host = new URL(site.url).hostname.replace(/^www\./, '');
        domainCounts.set(host, (domainCounts.get(host) || 0) + 1);
      } catch {
        // skip invalid
      }
    }
    const topDomains = Array.from(domainCounts.entries())
      .map(([domain, count]) => ({ domain, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const users = db.users.map((u) => ({
      ...toPublicUser(u),
      websiteCount: db.websites.filter((w) => w.userId === u.id).length,
      totalUnlocks: db.websites
        .filter((w) => w.userId === u.id)
        .reduce((acc, w) => acc + w.unlockCount, 0),
    }));

    res.json({
      stats: {
        totalUsers,
        verifiedUsers,
        suspendedUsers,
        totalWebsites,
        totalUnlocks,
        activeLockouts,
      },
      topDomains,
      users,
      logs: db.logs.slice(0, 100),
    });
  });

  // Admin: Suspend / Reactivate User
  app.patch(
    '/api/admin/users/:id/status',
    requireVerifiedAuth,
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const admin = req.user!;
      const target = db.users.find((u) => u.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      if (target.id === admin.id) {
        res.status(400).json({ error: 'You cannot suspend your own administrator account.' });
        return;
      }
      const nextStatus = req.body?.status === 'suspended' ? 'suspended' : 'active';
      target.status = nextStatus;
      if (nextStatus === 'suspended') {
        db.sessions = db.sessions.filter((s) => s.userId !== target.id);
      }
      saveDatabase(db);

      addSecurityLog({
        userId: admin.id,
        actorEmail: admin.email,
        eventType: 'ADMIN_USER_STATUS',
        target: target.email,
        detail: `Account status changed to ${nextStatus}.`,
        severity: nextStatus === 'suspended' ? 'warning' : 'info',
        ipAddress: getClientIp(req),
      });

      res.json({ ok: true, status: nextStatus });
    },
  );

  // Admin: Update User Role
  app.patch(
    '/api/admin/users/:id/role',
    requireVerifiedAuth,
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const admin = req.user!;
      const target = db.users.find((u) => u.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      if (target.id === admin.id) {
        res.status(400).json({ error: 'You cannot demote your own active session.' });
        return;
      }
      if (target.isDemo) {
        res.status(400).json({ error: 'Demo Mode users cannot be promoted to administrator.' });
        return;
      }
      const nextRole = req.body?.role === 'admin' ? 'admin' : 'user';
      target.role = nextRole;
      saveDatabase(db);

      addSecurityLog({
        userId: admin.id,
        actorEmail: admin.email,
        eventType: 'ADMIN_USER_ROLE',
        target: target.email,
        detail: `Role updated to ${nextRole}.`,
        severity: 'warning',
        ipAddress: getClientIp(req),
      });

      res.json({ ok: true, role: nextRole });
    },
  );

  // Admin: Delete User & Associated Locker Entries
  app.delete(
    '/api/admin/users/:id',
    requireVerifiedAuth,
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const admin = req.user!;
      const idx = db.users.findIndex((u) => u.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      const target = db.users[idx];
      if (target.id === admin.id) {
        res.status(400).json({ error: 'You cannot delete your own administrator account.' });
        return;
      }

      db.users.splice(idx, 1);
      db.websites = db.websites.filter((w) => w.userId !== target.id);
      db.sessions = db.sessions.filter((s) => s.userId !== target.id);
      saveDatabase(db);

      addSecurityLog({
        userId: admin.id,
        actorEmail: admin.email,
        eventType: 'ADMIN_USER_DELETED',
        target: target.email,
        detail: 'User account and associated locker records removed by administrator.',
        severity: 'critical',
        ipAddress: getClientIp(req),
      });

      res.json({ ok: true });
    },
  );

  // Vite dev middleware or static production serving
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WebLocker server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start WebLocker server:', err);
  process.exit(1);
});

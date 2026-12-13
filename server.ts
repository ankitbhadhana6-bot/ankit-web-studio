import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import nodemailer from 'nodemailer';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const OWNER_EMAIL = 'ankitbhadhana6@gmail.com';
const PREVIEW_OWNER_EMAIL = 'ankitdhabhai052@gmail.com';
const OWNER_PHONE = '+918440895870';

// Load Firebase projectId safely for verifyIdToken() (requires zero IAM)
let firebaseProjectId = '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const rawCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
      projectId?: string;
    };
    firebaseProjectId = rawCfg.projectId || '';
  }
} catch {
  firebaseProjectId = '';
}

const adminApp =
  firebaseProjectId && firebaseProjectId !== 'remixed-project-id'
    ? getApps().length
      ? getApp()
      : initializeApp({ projectId: firebaseProjectId })
    : null;

// Ephemeral fallback signing key when SESSION_SECRET is not explicitly provided
const SIGNING_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// Server-side scrypt credential store (in-memory + persisted outside git in .studio_auth.json only for claimed password hash)
const CREDENTIAL_STORE_PATH = path.resolve(__dirname, '.studio_auth.json');

interface CredentialStore {
  passwordHash: string;
  salt: string;
  updatedAt: string;
}

function readClaimedCredential(): CredentialStore | null {
  try {
    if (!fs.existsSync(CREDENTIAL_STORE_PATH)) return null;
    const data = JSON.parse(
      fs.readFileSync(CREDENTIAL_STORE_PATH, 'utf8')
    ) as CredentialStore;
    if (data && data.passwordHash && data.salt) {
      return data;
    }
    return null;
  } catch {
    return null;
  }
}

function writeClaimedCredential(password: string): void {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  const record: CredentialStore = {
    passwordHash: derived,
    salt,
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(CREDENTIAL_STORE_PATH, JSON.stringify(record), {
    mode: 0o600,
  });
}

function verifyPasswordAgainstStore(password: string): boolean {
  const envPassword = process.env.ADMIN_INITIAL_PASSWORD?.trim();
  const stored = readClaimedCredential();
  if (stored) {
    const candidate = crypto.scryptSync(password, stored.salt, 64);
    const target = Buffer.from(stored.passwordHash, 'hex');
    if (
      candidate.length === target.length &&
      crypto.timingSafeEqual(candidate, target)
    ) {
      return true;
    }
  }
  if (envPassword) {
    const a = Buffer.from(password, 'utf8');
    const b = Buffer.from(envPassword, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  return false;
}

function hasAnyAdminPassword(): boolean {
  return Boolean(
    process.env.ADMIN_INITIAL_PASSWORD?.trim() || readClaimedCredential()
  );
}

// ---- Security Helpers ----
function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function signToken(payload: Record<string, unknown>, ttlMs: number): string {
  const exp = Date.now() + ttlMs;
  const body = Buffer.from(JSON.stringify({ ...payload, exp })).toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

function verifySignedToken<T extends { exp: number }>(token: string): T | null {
  try {
    const [body, sig] = token.split('.');
    if (!body || !sig) return null;
    const expectedSig = crypto
      .createHmac('sha256', SIGNING_SECRET)
      .update(body)
      .digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf8')
    ) as T;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

// ---- In-Memory Sliding-Window Rate Limiter ----
const rateBuckets = new Map<string, number[]>();

function isRateLimited(
  key: string,
  maxRequests: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(key) || []).filter(
    (ts) => now - ts < windowMs
  );
  if (timestamps.length >= maxRequests) {
    rateBuckets.set(key, timestamps);
    return true;
  }
  timestamps.push(now);
  rateBuckets.set(key, timestamps);
  return false;
}

// ---- OTP Store (SHA-256 hashed, 5 min expiry, 60s cooldown, max 5 attempts) ----
interface OtpRecord {
  otpHash: string;
  channel: 'email' | 'mobile';
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
}

let activeOtp: OtpRecord | null = null;

function hashOtp(code: string): string {
  return crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(code)
    .digest('hex');
}

// ---- Email & SMS Provider Dispatchers ----
function isEmailProviderConfigured(): boolean {
  return Boolean(
    process.env.RESEND_API_KEY?.trim() ||
      (process.env.SMTP_HOST?.trim() &&
        process.env.SMTP_USER?.trim() &&
        process.env.SMTP_PASS?.trim())
  );
}

function isSmsProviderConfigured(): boolean {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID?.trim() &&
      process.env.TWILIO_AUTH_TOKEN?.trim() &&
      process.env.TWILIO_FROM_NUMBER?.trim()
  );
}

async function sendEmailMessage(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ delivered: boolean; provider?: string; error?: string }> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    try {
      const fromEmail =
        process.env.RESEND_FROM_EMAIL?.trim() ||
        'ANKIT WEB STUDIO <onboarding@resend.dev>';
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [params.to],
          subject: params.subject,
          html: params.html,
          text: params.text,
        }),
      });
      if (!resp.ok) {
        const errBody = await resp.text();
        return {
          delivered: false,
          provider: 'resend',
          error: `Resend API error (${resp.status}): ${errBody.slice(0, 200)}`,
        };
      }
      return { delivered: true, provider: 'resend' };
    } catch (error) {
      return {
        delivered: false,
        provider: 'resend',
        error: error instanceof Error ? error.message : 'Resend request failed',
      };
    }
  }

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT || 587) === 465,
        auth: { user: smtpUser, pass: smtpPass },
      });
      await transporter.sendMail({
        from: `"ANKIT WEB STUDIO" <${smtpUser}>`,
        to: params.to,
        subject: params.subject,
        text: params.text,
        html: params.html,
      });
      return { delivered: true, provider: 'smtp' };
    } catch (error) {
      return {
        delivered: false,
        provider: 'smtp',
        error: error instanceof Error ? error.message : 'SMTP delivery failed',
      };
    }
  }

  return {
    delivered: false,
    error: 'EMAIL_PROVIDER_NOT_CONFIGURED',
  };
}

async function sendTwilioSms(params: {
  to: string;
  body: string;
}): Promise<{ delivered: boolean; error?: string }> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const fromNumber = process.env.TWILIO_FROM_NUMBER?.trim();
  if (!accountSid || !authToken || !fromNumber) {
    return { delivered: false, error: 'SMS_PROVIDER_NOT_CONFIGURED' };
  }

  try {
    const authHeader = Buffer.from(`${accountSid}:${authToken}`).toString(
      'base64'
    );
    const form = new URLSearchParams({
      To: params.to,
      From: fromNumber,
      Body: params.body,
    });
    const resp = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(
        accountSid
      )}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      }
    );
    if (!resp.ok) {
      const text = await resp.text();
      return {
        delivered: false,
        error: `Twilio API error (${resp.status}): ${text.slice(0, 200)}`,
      };
    }
    return { delivered: true };
  } catch (error) {
    return {
      delivered: false,
      error: error instanceof Error ? error.message : 'Twilio request failed',
    };
  }
}

// ---- Express App ----
async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  // Auth middleware verifying Firebase ID token OR server-issued admin Bearer token
  const requireAdminAuth = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing Authorization Bearer token' });
      return;
    }
    const token = header.slice('Bearer '.length).trim();

    // 1. Check server-signed admin session token
    const serverPayload = verifySignedToken<{
      role: string;
      email: string;
      exp: number;
    }>(token);
    if (
      serverPayload &&
      serverPayload.role === 'admin' &&
      serverPayload.email === OWNER_EMAIL
    ) {
      res.locals.adminEmail = serverPayload.email;
      next();
      return;
    }

    // 2. Check Firebase ID token (verifyIdToken requires zero IAM)
    if (adminApp) {
      try {
        const decoded = await getAuth(adminApp).verifyIdToken(token);
        const email = (decoded.email || '').toLowerCase();
        if (
          decoded.email_verified &&
          (email === OWNER_EMAIL || email === PREVIEW_OWNER_EMAIL)
        ) {
          res.locals.adminEmail = email;
          next();
          return;
        }
      } catch {
        // Fall through to 401
      }
    }

    res.status(401).json({ error: 'Unauthorized admin session' });
  };

  // ---- Health & Capability Endpoint (non-secret booleans only, no PII) ----
  app.get('/api/admin/capabilities', (_req: Request, res: Response) => {
    res.json({
      emailProviderConfigured: isEmailProviderConfigured(),
      smsProviderConfigured: isSmsProviderConfigured(),
      serverPasswordConfigured: hasAnyAdminPassword(),
    });
  });

  // ---- Customer Enquiry Email Notification ----
  app.post('/api/enquiries/notify', async (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`enquiry:${ip}`, 10, 60 * 60 * 1000)) {
      res.status(429).json({
        delivered: false,
        error: 'Too many requests. Please wait before submitting again.',
      });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const fullName = String(body.fullName || '').trim();
    const email = String(body.email || '').trim();
    const phone = String(body.phone || '').trim();
    const businessName = String(body.businessName || '').trim();
    const websiteType = String(body.websiteType || '').trim();
    const budget = String(body.budget || '').trim();
    const projectDetails = String(body.projectDetails || '').trim();
    const requiredServices = Array.isArray(body.requiredServices)
      ? body.requiredServices.map(String).slice(0, 12)
      : [];
    const submittedAt = String(
      body.submittedAt || new Date().toLocaleString('en-IN')
    );

    if (
      fullName.length < 2 ||
      !email.includes('@') ||
      phone.length < 7 ||
      businessName.length < 1 ||
      projectDetails.length < 10
    ) {
      res.status(400).json({
        delivered: false,
        error: 'Invalid enquiry payload.',
      });
      return;
    }

    if (!isEmailProviderConfigured()) {
      res.json({
        delivered: false,
        reason: 'EMAIL_PROVIDER_NOT_CONFIGURED',
      });
      return;
    }

    const servicesList =
      requiredServices.length > 0 ? requiredServices.join(', ') : websiteType;

    const html = `
      <div style="font-family:sans-serif;max-width:620px;margin:0 auto;background:#05070C;color:#F8FAFC;padding:28px;border-radius:12px;border:1px solid #1E293B;">
        <p style="color:#60A5FA;font-size:12px;letter-spacing:2px;margin:0 0 8px;">ANKIT WEB STUDIO</p>
        <h2 style="margin:0 0 18px;font-size:22px;">New Client Project Enquiry</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <tr><td style="padding:8px 0;color:#94A3B8;width:160px;">Customer Name</td><td style="padding:8px 0;color:#FFFFFF;">${escapeHtml(fullName)}</td></tr>
          <tr><td style="padding:8px 0;color:#94A3B8;">Business Name</td><td style="padding:8px 0;color:#FFFFFF;">${escapeHtml(businessName)}</td></tr>
          <tr><td style="padding:8px 0;color:#94A3B8;">Email</td><td style="padding:8px 0;color:#60A5FA;">${escapeHtml(email)}</td></tr>
          <tr><td style="padding:8px 0;color:#94A3B8;">Phone / WhatsApp</td><td style="padding:8px 0;color:#FFFFFF;">${escapeHtml(phone)}</td></tr>
          <tr><td style="padding:8px 0;color:#94A3B8;">Website Type</td><td style="padding:8px 0;color:#FFFFFF;">${escapeHtml(websiteType)}</td></tr>
          <tr><td style="padding:8px 0;color:#94A3B8;">Required Services</td><td style="padding:8px 0;color:#FFFFFF;">${escapeHtml(servicesList)}</td></tr>
          <tr><td style="padding:8px 0;color:#94A3B8;">Estimated Budget</td><td style="padding:8px 0;color:#60A5FA;font-weight:bold;">${escapeHtml(budget)}</td></tr>
          <tr><td style="padding:8px 0;color:#94A3B8;">Submitted At</td><td style="padding:8px 0;color:#CBD5E1;">${escapeHtml(submittedAt)}</td></tr>
        </table>
        <div style="margin-top:18px;padding:14px;background:#0C111D;border-radius:8px;border:1px solid #1E293B;">
          <p style="margin:0 0 6px;color:#94A3B8;font-size:12px;">PROJECT DETAILS</p>
          <p style="margin:0;color:#F8FAFC;line-height:1.6;">${escapeHtml(projectDetails)}</p>
        </div>
      </div>
    `;

    const text = [
      'ANKIT WEB STUDIO — New Client Project Enquiry',
      `Customer Name: ${fullName}`,
      `Business Name: ${businessName}`,
      `Email: ${email}`,
      `Phone: ${phone}`,
      `Website Type: ${websiteType}`,
      `Required Services: ${servicesList}`,
      `Budget: ${budget}`,
      `Submitted At: ${submittedAt}`,
      `Project Details: ${projectDetails}`,
    ].join('\n');

    const result = await sendEmailMessage({
      to: OWNER_EMAIL,
      subject: `New Enquiry: ${businessName} (${budget}) — ANKIT WEB STUDIO`,
      html,
      text,
    });

    res.json(result);
  });

  // ---- Server Admin Password Claim & Login ----
  app.post('/api/admin/auth/claim-password', (req: Request, res: Response) => {
    if (hasAnyAdminPassword()) {
      res.status(403).json({
        error: 'Admin password is already configured. Use Forgot Password with OTP to reset.',
      });
      return;
    }
    const body = req.body as { email?: string; password?: string; rememberMe?: boolean };
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const ttlMs = body.rememberMe ? 7 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;

    if (email !== OWNER_EMAIL) {
      res.status(403).json({ error: 'Only authorized administrator credentials are permitted.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }

    writeClaimedCredential(password);
    const token = signToken({ role: 'admin', email: OWNER_EMAIL }, ttlMs);
    res.json({ ok: true, token, email: OWNER_EMAIL });
  });

  app.post('/api/admin/auth/login', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`admin-login:${ip}`, 10, 15 * 60 * 1000)) {
      res.status(429).json({
        error: 'Too many login attempts. Please wait 15 minutes and try again.',
      });
      return;
    }

    const body = req.body as { email?: string; password?: string; rememberMe?: boolean };
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const ttlMs = body.rememberMe ? 7 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;

    if (email !== OWNER_EMAIL) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (!hasAnyAdminPassword()) {
      res.status(409).json({
        error: 'PASSWORD_NOT_CLAIMED',
        message: 'Set your initial admin password before signing in.',
      });
      return;
    }

    if (!verifyPasswordAgainstStore(password)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signToken({ role: 'admin', email: OWNER_EMAIL }, ttlMs);
    res.json({ ok: true, token, email: OWNER_EMAIL });
  });

  // ---- Change Admin Password While Signed In ----
  app.post(
    '/api/admin/auth/change-password',
    requireAdminAuth,
    (req: Request, res: Response) => {
      const body = req.body as {
        currentPassword?: string;
        newPassword?: string;
        confirmPassword?: string;
      };
      const currentPassword = String(body.currentPassword || '');
      const newPassword = String(body.newPassword || '');
      const confirmPassword = String(body.confirmPassword || '');

      if (hasAnyAdminPassword() && !verifyPasswordAgainstStore(currentPassword)) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }
      if (newPassword.length < 8 || newPassword.length > 128) {
        res.status(400).json({ error: 'New password must be 8–128 characters long.' });
        return;
      }
      if (newPassword !== confirmPassword) {
        res.status(400).json({ error: 'New password and confirmation do not match.' });
        return;
      }

      writeClaimedCredential(newPassword);
      res.json({ updated: true, message: 'Admin password updated successfully.' });
    }
  );

  // ---- Forgot Password: Send Real 6-Digit OTP (Email or Mobile, Anti-Enumeration) ----
  app.post('/api/admin/otp/send', async (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`otp-send:${ip}`, 5, 15 * 60 * 1000)) {
      res.status(429).json({
        error: 'Too many OTP requests. Please wait 15 minutes before retrying.',
      });
      return;
    }

    const body = req.body as { channel?: string; target?: string };
    const channel: 'email' | 'mobile' =
      body.channel === 'mobile' ? 'mobile' : 'email';
    const rawTarget = String(body.target || '').trim();

    const genericSuccessPayload = {
      sent: true,
      channel,
      expiresInSeconds: 300,
      message:
        'If the provided contact details match an authorized administrator account, a 6-digit OTP has been dispatched.',
    };

    if (channel === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawTarget)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (rawTarget.toLowerCase() !== OWNER_EMAIL) {
        // Non-enumerating response: never disclose whether an email is authorized
        res.json(genericSuccessPayload);
        return;
      }
    } else {
      const digitsOnly = rawTarget.replace(/\D/g, '');
      const normalizedE164 =
        digitsOnly.length === 10
          ? `+91${digitsOnly}`
          : digitsOnly.length === 12 && digitsOnly.startsWith('91')
            ? `+${digitsOnly}`
            : rawTarget.replace(/[\s\-()]/g, '');

      if (digitsOnly.length < 10 || digitsOnly.length > 15) {
        res.status(400).json({ error: 'Please enter a valid 10-digit or international mobile number.' });
        return;
      }
      if (normalizedE164 !== OWNER_PHONE) {
        // Non-enumerating response: never disclose whether a phone number is authorized
        res.json(genericSuccessPayload);
        return;
      }
    }

    if (activeOtp && Date.now() - activeOtp.lastSentAt < 60 * 1000) {
      const waitSec = Math.ceil(
        (60 * 1000 - (Date.now() - activeOtp.lastSentAt)) / 1000
      );
      res.status(429).json({
        error: `Please wait ${waitSec}s before requesting a new OTP.`,
      });
      return;
    }

    const otpCode = String(crypto.randomInt(100000, 1000000));

    if (channel === 'email') {
      if (!isEmailProviderConfigured()) {
        res.status(503).json({
          error: 'EMAIL_PROVIDER_NOT_CONFIGURED',
          message:
            'Email OTP requires RESEND_API_KEY or SMTP credentials configured in server environment secrets.',
        });
        return;
      }
      const delivery = await sendEmailMessage({
        to: OWNER_EMAIL,
        subject: 'ANKIT WEB STUDIO — Admin Password Recovery OTP',
        html: `
          <div style="font-family:sans-serif;max-width:480px;margin:0 auto;background:#05070C;color:#F8FAFC;padding:24px;border-radius:12px;border:1px solid #1E293B;">
            <p style="color:#60A5FA;font-size:12px;letter-spacing:2px;margin:0 0 8px;">ANKIT WEB STUDIO</p>
            <h2 style="margin:0 0 12px;font-size:20px;">Password Reset Verification Code</h2>
            <p style="color:#94A3B8;font-size:14px;line-height:1.5;">Use the six-digit verification code below to reset your admin password. This code expires in 5 minutes.</p>
            <div style="margin:20px 0;padding:16px;background:#0C111D;border:1px solid #2563EB;border-radius:8px;text-align:center;font-family:monospace;font-size:28px;font-weight:bold;letter-spacing:6px;color:#FFFFFF;">
              ${otpCode}
            </div>
            <p style="color:#64748B;font-size:12px;">If you did not request this reset, please ignore this email.</p>
          </div>
        `,
        text: `Your ANKIT WEB STUDIO admin password recovery OTP is: ${otpCode}. It expires in 5 minutes.`,
      });

      if (!delivery.delivered) {
        res.status(502).json({
          error: 'EMAIL_DELIVERY_FAILED',
          message: delivery.error || 'Could not deliver OTP email.',
        });
        return;
      }
    } else {
      if (!isSmsProviderConfigured()) {
        res.status(503).json({
          error: 'SMS_PROVIDER_NOT_CONFIGURED',
          message:
            'Mobile SMS OTP requires TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER in server environment secrets.',
        });
        return;
      }
      const smsDelivery = await sendTwilioSms({
        to: OWNER_PHONE,
        body: `ANKIT WEB STUDIO Admin Reset OTP: ${otpCode}. Valid for 5 minutes.`,
      });
      if (!smsDelivery.delivered) {
        res.status(502).json({
          error: 'SMS_DELIVERY_FAILED',
          message: smsDelivery.error || 'Could not deliver SMS OTP.',
        });
        return;
      }
    }

    activeOtp = {
      otpHash: hashOtp(otpCode),
      channel,
      expiresAt: Date.now() + 5 * 60 * 1000,
      lastSentAt: Date.now(),
      attempts: 0,
    };

    res.json(genericSuccessPayload);
  });

  // ---- Verify 6-Digit OTP ----
  app.post('/api/admin/otp/verify', (req: Request, res: Response) => {
    const body = req.body as { otp?: string };
    const otp = String(body.otp || '').trim();

    if (!activeOtp) {
      res.status(400).json({ error: 'No active OTP request found. Please send a new OTP.' });
      return;
    }

    if (Date.now() > activeOtp.expiresAt) {
      activeOtp = null;
      res.status(400).json({ error: 'OTP has expired. Please request a new code.' });
      return;
    }

    if (activeOtp.attempts >= 5) {
      activeOtp = null;
      res.status(429).json({
        error: 'Maximum OTP verification attempts reached. Please request a new OTP.',
      });
      return;
    }

    activeOtp.attempts += 1;

    if (!/^\d{6}$/.test(otp)) {
      res.status(400).json({ error: 'Please enter a valid 6-digit OTP.' });
      return;
    }

    const candidateHash = hashOtp(otp);
    const a = Buffer.from(candidateHash, 'hex');
    const b = Buffer.from(activeOtp.otpHash, 'hex');

    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      const remaining = Math.max(0, 5 - activeOtp.attempts);
      res.status(401).json({
        error: `Incorrect OTP. ${remaining} attempt(s) remaining.`,
      });
      return;
    }

    activeOtp = null;
    const resetToken = signToken(
      { purpose: 'password_reset', email: OWNER_EMAIL },
      10 * 60 * 1000
    );
    res.json({ verified: true, resetToken });
  });

  // ---- Reset Admin Password After OTP Verification ----
  app.post('/api/admin/auth/reset-password', (req: Request, res: Response) => {
    const body = req.body as {
      resetToken?: string;
      newPassword?: string;
      confirmPassword?: string;
    };

    const verifiedReset = verifySignedToken<{
      purpose: string;
      email: string;
      exp: number;
    }>(String(body.resetToken || ''));

    if (
      !verifiedReset ||
      verifiedReset.purpose !== 'password_reset' ||
      verifiedReset.email !== OWNER_EMAIL
    ) {
      res.status(401).json({
        error: 'Reset session expired or invalid. Please verify a new OTP.',
      });
      return;
    }

    const newPassword = String(body.newPassword || '');
    const confirmPassword = String(body.confirmPassword || '');

    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'Password must be 8–128 characters long.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    writeClaimedCredential(newPassword);
    res.json({
      updated: true,
      message: 'Admin password updated securely.',
    });
  });

  // ---- Protected Admin Session Verification Endpoint ----
  app.get(
    '/api/admin/session',
    requireAdminAuth,
    (_req: Request, res: Response) => {
      res.json({
        authenticated: true,
        email: res.locals.adminEmail,
      });
    }
  );

function getAllowedDevHosts(): string[] {
  const hosts = new Set<string>(['localhost', '127.0.0.1']);
  const rawAppUrl = process.env.APP_URL?.trim();
  if (rawAppUrl) {
    try {
      const hostname = new URL(rawAppUrl).hostname;
      if (hostname) {
        hosts.add(hostname);
        if (hostname.startsWith('ais-dev-')) {
          hosts.add(hostname.replace(/^ais-dev-/, 'ais-pre-'));
        } else if (hostname.startsWith('ais-pre-')) {
          hosts.add(hostname.replace(/^ais-pre-/, 'ais-dev-'));
        }
      }
    } catch {
      // Ignore malformed APP_URL
    }
  }
  return Array.from(hosts);
}

  const httpServer = http.createServer(app);

  // ---- Vite Dev Middleware / Production Static Fallback ----
  if (process.env.NODE_ENV !== 'production') {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        port: PORT,
        allowedHosts: getAllowedDevHosts(),
        hmr: hmrDisabled ? false : true,
        ws: { server: httpServer },
        watch: hmrDisabled ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ANKIT WEB STUDIO server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();

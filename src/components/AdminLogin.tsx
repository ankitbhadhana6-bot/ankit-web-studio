import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { motion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import { AGENCY_CONFIG } from '../config/agencyConfig';
import { auth, BOOTSTRAPPED_ADMIN_EMAILS, db, googleProvider } from '../lib/firebase';

interface AdminLoginProps {
  onSuccessRedirect: () => void;
  onBackToSite: () => void;
  onServerSessionToken: (token: string, email: string, rememberMe: boolean) => void;
}

type AuthView = 'login' | 'forgot-select' | 'forgot-otp' | 'forgot-reset' | 'claim-password';
type OtpChannel = 'email' | 'mobile';

interface Capabilities {
  emailProviderConfigured: boolean;
  smsProviderConfigured: boolean;
  serverPasswordConfigured: boolean;
}

const REMEMBERED_EMAIL_KEY = 'aws_remembered_admin_email';

export function AdminLogin({
  onSuccessRedirect,
  onBackToSite,
  onServerSessionToken,
}: AdminLoginProps) {
  const [view, setView] = useState<AuthView>('login');
  const [email, setEmail] = useState<string>(() => {
    try {
      return localStorage.getItem(REMEMBERED_EMAIL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(REMEMBERED_EMAIL_KEY));
    } catch {
      return true;
    }
  });

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);

  // Forgot Password / OTP state
  const [otpChannel, setOtpChannel] = useState<OtpChannel>('email');
  const [recoveryTarget, setRecoveryTarget] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [cooldownSec, setCooldownSec] = useState(0);
  const [expirySec, setExpirySec] = useState(0);
  const [resetToken, setResetToken] = useState('');

  // New Password / Claim state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  useEffect(() => {
    fetch('/api/admin/capabilities')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Capabilities | null) => {
        if (data) setCapabilities(data);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (cooldownSec <= 0 && expirySec <= 0) return;
    const timer = setInterval(() => {
      setCooldownSec((c) => Math.max(0, c - 1));
      setExpirySec((e) => Math.max(0, e - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSec, expirySec]);

  const persistRememberedEmail = (normalizedEmail: string) => {
    try {
      if (rememberMe) {
        localStorage.setItem(REMEMBERED_EMAIL_KEY, normalizedEmail);
      } else {
        localStorage.removeItem(REMEMBERED_EMAIL_KEY);
      }
    } catch {
      // Ignore storage failure
    }
  };

  const verifyAuthorizedFirebaseUser = async (uid: string, userEmail: string | null, emailVerified: boolean): Promise<boolean> => {
    const emailLower = (userEmail || '').toLowerCase();
    if (emailVerified && BOOTSTRAPPED_ADMIN_EMAILS.includes(emailLower)) {
      return true;
    }
    if (emailVerified) {
      try {
        const snap = await getDoc(doc(db, 'admins', uid));
        return snap.exists();
      } catch {
        return false;
      }
    }
    return false;
  };

  const handlePasswordLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      setErrorMsg('Please enter a valid administrator email address.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence
      );

      // 1. Try Firebase Auth Email/Password login first
      try {
        const cred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
        const authorized = await verifyAuthorizedFirebaseUser(
          cred.user.uid,
          cred.user.email,
          cred.user.emailVerified
        );
        if (!authorized) {
          await signOut(auth);
          setErrorMsg('Access denied. This account is not an authorized administrator.');
          return;
        }
        persistRememberedEmail(normalizedEmail);
        onSuccessRedirect();
        return;
      } catch (fbError: unknown) {
        const code =
          typeof fbError === 'object' && fbError !== null && 'code' in fbError
            ? String((fbError as { code: string }).code)
            : '';

        if (
          code === 'auth/wrong-password' ||
          code === 'auth/invalid-credential' ||
          code === 'auth/operation-not-allowed' ||
          code === 'auth/user-not-found'
        ) {
          const srvResp = await fetch('/api/admin/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: normalizedEmail,
              password,
              rememberMe,
            }),
          });
          if (srvResp.ok) {
            const data = (await srvResp.json()) as { token: string; email: string };
            persistRememberedEmail(normalizedEmail);
            onServerSessionToken(data.token, data.email, rememberMe);
            onSuccessRedirect();
            return;
          }
          const errData = (await srvResp.json().catch(() => ({}))) as {
            error?: string;
            message?: string;
          };
          if (errData.error === 'PASSWORD_NOT_CLAIMED') {
            setView('claim-password');
            setInfoMsg(
              'First-time server setup: create your administrator password below, or sign in directly with Google.'
            );
            return;
          }
          setErrorMsg(
            errData.error || 'Invalid email or password. Please check your credentials.'
          );
          return;
        }

        setErrorMsg(
          fbError instanceof Error
            ? fbError.message
            : 'Unable to complete sign-in.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClaimPassword = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      setErrorMsg('Please enter your administrator email address.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMsg('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch('/api/admin/auth/claim-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normalizedEmail,
          password: newPassword,
          rememberMe,
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        token?: string;
        email?: string;
        error?: string;
      };
      if (!resp.ok || !data.token) {
        setErrorMsg(data.error || 'Unable to set admin password.');
        return;
      }
      persistRememberedEmail(normalizedEmail);
      onServerSessionToken(data.token, data.email || normalizedEmail, rememberMe);
      onSuccessRedirect();
    } catch {
      setErrorMsg('Network error while setting admin password.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence
      );
      const cred = await signInWithPopup(auth, googleProvider);
      const authorized = await verifyAuthorizedFirebaseUser(
        cred.user.uid,
        cred.user.email,
        cred.user.emailVerified
      );
      if (!authorized) {
        await signOut(auth);
        setErrorMsg('Access denied. This Google account is not an authorized administrator.');
        return;
      }
      if (cred.user.email) {
        persistRememberedEmail(cred.user.email.toLowerCase());
      }
      onSuccessRedirect();
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : 'Google sign-in could not be completed.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const trimmedTarget = recoveryTarget.trim();
    if (!trimmedTarget) {
      setErrorMsg(
        otpChannel === 'email'
          ? 'Please enter your registered administrator email address.'
          : 'Please enter your registered administrator mobile number.'
      );
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch('/api/admin/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel: otpChannel, target: trimmedTarget }),
      });
      const data = (await resp.json()) as {
        sent?: boolean;
        expiresInSeconds?: number;
        error?: string;
        message?: string;
      };
      if (!resp.ok || !data.sent) {
        setErrorMsg(
          data.message || data.error || 'Could not send OTP verification code.'
        );
        return;
      }
      setCooldownSec(60);
      setExpirySec(data.expiresInSeconds || 300);
      setOtpInput('');
      setView('forgot-otp');
      setInfoMsg(
        data.message ||
          'If the provided contact details match an authorized administrator account, a 6-digit OTP has been sent.'
      );
    } catch {
      setErrorMsg('Network error while requesting OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!/^\d{6}$/.test(otpInput.trim())) {
      setErrorMsg('Please enter the 6-digit numeric OTP.');
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch('/api/admin/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ otp: otpInput.trim() }),
      });
      const data = (await resp.json()) as {
        verified?: boolean;
        resetToken?: string;
        error?: string;
      };
      if (!resp.ok || !data.verified || !data.resetToken) {
        setErrorMsg(data.error || 'Invalid or expired OTP.');
        return;
      }
      setResetToken(data.resetToken);
      setNewPassword('');
      setConfirmPassword('');
      setView('forgot-reset');
    } catch {
      setErrorMsg('Network error verifying OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (newPassword.length < 8) {
      setErrorMsg('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('New password and confirmation do not match.');
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch('/api/admin/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resetToken,
          newPassword,
          confirmPassword,
        }),
      });
      const data = (await resp.json()) as {
        updated?: boolean;
        message?: string;
        error?: string;
      };
      if (!resp.ok || !data.updated) {
        setErrorMsg(data.error || 'Could not reset password.');
        return;
      }
      setPassword('');
      setResetToken('');
      setView('login');
      setInfoMsg(
        'Password updated securely. You can now sign in with your new password.'
      );
    } catch {
      setErrorMsg('Network error updating password.');
    } finally {
      setLoading(false);
    }
  };

  const handleFirebaseResetEmail = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    const targetEmail = recoveryTarget.trim().toLowerCase();
    if (!targetEmail || !targetEmail.includes('@')) {
      setErrorMsg('Enter an email address in the Email Recovery field first.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, targetEmail);
    } catch {
      // Suppress specific Firebase account enumeration errors
    } finally {
      setLoading(false);
      setInfoMsg(
        'If this email is registered for Firebase Email/Password authentication, a password reset link has been sent.'
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#05070C] text-[#F8FAFC] relative overflow-hidden flex items-center justify-center p-4 sm:p-6">
      {/* Subtle architectural dark-blue radial aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(37,99,235,0.14),_transparent_55%)]"
      />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="relative z-10 max-w-md w-full bg-[#0C111D]/95 backdrop-blur-md border border-white/10 rounded-2xl p-7 sm:p-8 space-y-6 shadow-2xl shadow-black/50"
      >
        {/* Studio Branding Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#05070C] border border-[#2563EB]/40 flex items-center justify-center shrink-0">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4 18L10.5 5L14.5 13L17.5 8L20 18"
                  stroke="#60A5FA"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M7 15H13.5"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div>
              <p className="text-[11px] font-mono tracking-[0.16em] text-[#60A5FA]">
                {AGENCY_CONFIG.brandName}
              </p>
              <h1 className="font-display text-2xl font-bold text-white leading-tight mt-0.5">
                {view === 'login' && 'Admin Login'}
                {view === 'claim-password' && 'Set Admin Password'}
                {view === 'forgot-select' && 'Recover Password'}
                {view === 'forgot-otp' && 'Verify 6-Digit OTP'}
                {view === 'forgot-reset' && 'Create New Password'}
              </h1>
            </div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-[#05070C] border border-white/10 flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4 text-[#60A5FA]" />
          </div>
        </div>

        <p className="text-xs text-[#94A3B8] leading-relaxed">
          Authorized administrator access only. Business portal &amp; CMS operations are protected by Firebase Authentication and security rules.
        </p>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-red-950/40 border border-red-500/40 p-3.5 flex items-start gap-2.5 text-xs text-red-200 leading-relaxed"
          >
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {infoMsg && (
          <div
            role="status"
            className="rounded-xl bg-[#05070C] border border-[#60A5FA]/40 p-3.5 flex items-start gap-2.5 text-xs text-[#CBD5E1] leading-relaxed"
          >
            <CheckCircle2 className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        {/* LOGIN VIEW */}
        {view === 'login' && (
          <div className="space-y-5">
            <form onSubmit={handlePasswordLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-xs font-medium text-[#94A3B8] mb-1.5"
                >
                  Email Address
                </label>
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter administrator email"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#60A5FA]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-medium text-[#94A3B8]"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setInfoMsg(null);
                      setRecoveryTarget(email.trim());
                      setView('forgot-select');
                    }}
                    className="text-xs font-medium text-[#60A5FA] hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#60A5FA]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#94A3B8] hover:text-white cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-[#94A3B8] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-white/20 bg-[#05070C] text-[#2563EB] focus:ring-[#60A5FA]"
                />
                <span>Remember Me on this device</span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white transition-colors cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <LogIn className="w-4 h-4" />
                )}
                <span>{loading ? 'Authenticating...' : 'Login to Admin Panel'}</span>
              </button>
            </form>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-white/10" />
              <span className="px-3 text-xs text-[#94A3B8]">OR</span>
              <div className="flex-grow border-t border-white/10" />
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleSignIn}
              className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-2.5 text-sm font-medium rounded-lg border border-white/15 bg-[#05070C] hover:border-[#60A5FA] disabled:opacity-60 text-white transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[#60A5FA]" />
              <span>Continue with Google (Firebase Auth)</span>
            </button>
            <p className="text-[11px] text-[#94A3B8] text-center leading-relaxed">
              Recommended for instant live access to Firebase Firestore Enquiries &amp; CRM.
            </p>
          </div>
        )}

        {/* FIRST-RUN PASSWORD CLAIM */}
        {view === 'claim-password' && (
          <form onSubmit={handleClaimPassword} className="space-y-4">
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Create your private administrator password for{' '}
              <span className="text-white font-mono">{email}</span>.
            </p>
            <div className="relative">
              <input
                type={showNewPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 8 chars)"
                className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#94A3B8] hover:text-white cursor-pointer"
              >
                {showNewPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
            <input
              type={showNewPassword ? 'text' : 'password'}
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-3 text-sm font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{loading ? 'Saving...' : 'Save Password & Sign In'}</span>
            </button>
            <button
              type="button"
              onClick={() => setView('login')}
              className="w-full py-2 text-xs text-[#94A3B8] hover:text-white cursor-pointer"
            >
              Back to Login
            </button>
          </form>
        )}

        {/* FORGOT PASSWORD — ENTER REGISTERED EMAIL OR PHONE & SEND REAL OTP */}
        {view === 'forgot-select' && (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setOtpChannel('email');
                  setRecoveryTarget(email.trim());
                  setErrorMsg(null);
                }}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  otpChannel === 'email'
                    ? 'bg-[#2563EB]/15 border-[#60A5FA] text-white'
                    : 'bg-[#05070C] border-white/15 text-[#94A3B8] hover:text-white'
                }`}
              >
                <Mail className="w-4 h-4 text-[#60A5FA] mb-1.5" />
                <p className="text-xs font-semibold">Email OTP</p>
                <p className="text-[11px] text-[#94A3B8] mt-0.5">
                  {capabilities?.emailProviderConfigured ? 'Resend / SMTP ready' : 'Email recovery'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOtpChannel('mobile');
                  setRecoveryTarget('');
                  setErrorMsg(null);
                }}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  otpChannel === 'mobile'
                    ? 'bg-[#2563EB]/15 border-[#60A5FA] text-white'
                    : 'bg-[#05070C] border-white/15 text-[#94A3B8] hover:text-white'
                }`}
              >
                <Smartphone className="w-4 h-4 text-[#60A5FA] mb-1.5" />
                <p className="text-xs font-semibold">Mobile SMS OTP</p>
                <p className="text-[11px] text-[#94A3B8] mt-0.5">
                  {capabilities?.smsProviderConfigured ? 'Twilio SMS ready' : 'SMS recovery'}
                </p>
              </button>
            </div>

            <div>
              <label
                htmlFor="recovery-target"
                className="block text-xs font-medium text-[#94A3B8] mb-1.5"
              >
                {otpChannel === 'email'
                  ? 'Registered Administrator Email'
                  : 'Registered Mobile Number (10-digit or +91)'}
              </label>
              <input
                id="recovery-target"
                type={otpChannel === 'email' ? 'email' : 'tel'}
                required
                value={recoveryTarget}
                onChange={(e) => setRecoveryTarget(e.target.value)}
                placeholder={
                  otpChannel === 'email'
                    ? 'Enter your registered email'
                    : 'Enter registered 10-digit or +91 number'
                }
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#60A5FA]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-3 text-sm font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{loading ? 'Sending OTP...' : 'Send 6-Digit OTP'}</span>
            </button>

            {otpChannel === 'email' && (
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleFirebaseResetEmail()}
                className="w-full py-2.5 text-xs font-medium rounded-lg border border-white/10 text-[#94A3B8] hover:text-white cursor-pointer"
              >
                Send Firebase Reset Link Instead
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setInfoMsg(null);
                setView('login');
              }}
              className="w-full py-2 text-xs text-[#94A3B8] hover:text-white cursor-pointer"
            >
              Back to Login
            </button>
          </form>
        )}

        {/* FORGOT PASSWORD — VERIFY OTP */}
        {view === 'forgot-otp' && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="flex items-center justify-between text-xs text-[#94A3B8]">
              <span>
                Channel:{' '}
                <strong className="text-white uppercase">{otpChannel}</strong>
              </span>
              <span className="font-mono tabular-nums text-[#60A5FA]">
                Expires in {Math.floor(expirySec / 60)}:
                {String(expirySec % 60).padStart(2, '0')}
              </span>
            </div>

            <input
              type="text"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              required
              value={otpInput}
              onChange={(e) =>
                setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))
              }
              placeholder="Enter 6-digit OTP"
              className="w-full px-4 py-3 text-center font-mono text-xl tracking-[0.4em] rounded-lg bg-[#05070C] border border-white/15 text-white focus:outline-none focus:border-[#60A5FA]"
            />

            <button
              type="submit"
              disabled={loading || otpInput.length !== 6}
              className="w-full inline-flex items-center justify-center gap-2 py-3 text-sm font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{loading ? 'Verifying...' : 'Verify OTP'}</span>
            </button>

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                disabled={cooldownSec > 0 || loading}
                onClick={() => void handleSendOtp()}
                className="text-[#60A5FA] disabled:text-[#64748B] hover:underline cursor-pointer"
              >
                {cooldownSec > 0
                  ? `Resend in ${cooldownSec}s`
                  : 'Resend OTP'}
              </button>
              <button
                type="button"
                onClick={() => setView('forgot-select')}
                className="text-[#94A3B8] hover:text-white cursor-pointer"
              >
                Change Method
              </button>
            </div>
          </form>
        )}

        {/* FORGOT PASSWORD — SET NEW PASSWORD */}
        {view === 'forgot-reset' && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-[#60A5FA]">
              <KeyRound className="w-4 h-4" />
              <span>OTP verified. Choose your new admin password.</span>
            </div>
            <div className="relative">
              <input
                type={showNewPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 8 characters)"
                className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#94A3B8] hover:text-white cursor-pointer"
              >
                {showNewPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
            <input
              type={showNewPassword ? 'text' : 'password'}
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-3 text-sm font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{loading ? 'Updating Password...' : 'Update Password'}</span>
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-white/10">
          <button
            type="button"
            onClick={onBackToSite}
            className="w-full inline-flex items-center justify-center gap-2 text-xs font-medium text-[#94A3B8] hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to ANKIT WEB STUDIO Website</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}

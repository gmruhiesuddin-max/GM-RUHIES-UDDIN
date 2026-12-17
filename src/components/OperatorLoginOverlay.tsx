import React, { useEffect, useState } from 'react';
import { Globe, KeyRound, LogIn, Mail, MessageSquare, Moon, ShieldCheck, Sun, UserCheck, X } from 'lucide-react';
import type { ClinicSettings, DepartmentKey, OperatorProfile } from '../types/memo';
import { DEPARTMENT_META } from '../utils/hospitalLogic';
import { authenticateOperator, hashOperatorPassword, normalizeUsername } from '../utils/operatorAuth';
import { PonguLogo } from './PonguLogo';

interface OperatorLoginOverlayProps {
  mode: 'startup' | 'modal';
  targetDept?: string | null;
  operators: OperatorProfile[];
  activeOperatorId?: string;
  settings: ClinicSettings;
  darkMode?: boolean;
  onToggleDarkMode?: () => void;
  onAuthenticated: (operator: OperatorProfile) => void;
  onUpdateOperators?: (nextOperators: OperatorProfile[]) => void;
  onCancel?: () => void;
  onEnterSetupWhenNoPassword?: () => void;
}

export const OperatorLoginOverlay: React.FC<OperatorLoginOverlayProps> = ({
  mode,
  targetDept,
  operators,
  activeOperatorId,
  settings,
  darkMode = false,
  onToggleDarkMode,
  onAuthenticated,
  onUpdateOperators,
  onCancel,
  onEnterSetupWhenNoPassword,
}) => {
  const activeList = operators.filter((o) => o.active);
  const passwordedList = activeList.filter((o) => Boolean(o.passwordHash));
  const initialTarget =
    passwordedList.find((o) => o.id === activeOperatorId) ??
    activeList.find((o) => o.id === activeOperatorId) ??
    passwordedList[0] ??
    activeList[0];

  const [userIdInput, setUserIdInput] = useState(initialTarget?.username ?? '');
  const [passwordInput, setPasswordInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Password Recovery State
  const [showRecoveryModal, setShowRecoveryModal] = useState(false);
  const [recoveryMethod, setRecoveryMethod] = useState<'email' | 'phone'>('email');
  const [recoveryContact, setRecoveryContact] = useState('');
  const [recoveryStep, setRecoveryStep] = useState<'input' | 'otp' | 'newpass'>('input');
  const [recoveryOtpInput, setRecoveryOtpInput] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [recoveryMsg, setRecoveryMsg] = useState('');
  const [recoveryErr, setRecoveryErr] = useState('');
  const [targetRecoveryOp, setTargetRecoveryOp] = useState<OperatorProfile | null>(null);

  useEffect(() => {
    if (initialTarget) {
      setUserIdInput(initialTarget.username);
    }
  }, [initialTarget?.id]);

  const selectedOperator = activeList.find(
    (o) => o.username.toLowerCase() === userIdInput.trim().toLowerCase()
  );
  const operatorRequiresPassword = Boolean(selectedOperator?.passwordHash);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!userIdInput.trim()) {
      setErrorMsg('Enter your Staff User ID (@username).');
      return;
    }

    if (selectedOperator && !operatorRequiresPassword) {
      setErrorMsg(
        `No password set for @${selectedOperator.username}. Set a password in Vault & IDs first.`
      );
      return;
    }

    if (!passwordInput) {
      setErrorMsg('Enter your unique personal password.');
      return;
    }

    setSubmitting(true);
    try {
      const matched = await authenticateOperator(operators, userIdInput, passwordInput);
      if (!matched) {
        setErrorMsg('Invalid User ID or unique password. Please check and try again.');
        return;
      }
      setPasswordInput('');
      onAuthenticated(matched);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendRecoveryCode = (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryErr('');
    setRecoveryMsg('');

    const cleanContact = recoveryContact.trim().toLowerCase();
    if (!cleanContact) {
      setRecoveryErr(recoveryMethod === 'email' ? 'Enter recovery email address.' : 'Enter recovery phone / mobile number.');
      return;
    }

    const matchedOp = operators.find((o) => {
      if (recoveryMethod === 'email') {
        return (o.recoveryEmail || '').trim().toLowerCase() === cleanContact;
      }
      return (o.recoveryPhone || '').trim().replace(/[^0-9+]/g, '') === cleanContact.replace(/[^0-9+]/g, '');
    });

    if (!matchedOp) {
      setRecoveryErr(
        recoveryMethod === 'email'
          ? 'No operator account found matching this recovery email.'
          : 'No operator account found matching this recovery phone number.'
      );
      return;
    }

    setTargetRecoveryOp(matchedOp);
    const mockCode = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedOtp(mockCode);
    setRecoveryStep('otp');
    setRecoveryMsg(
      recoveryMethod === 'email'
        ? `[SIMULATED EMAIL] Verification OTP sent to ${cleanContact}. (Demo OTP Code: ${mockCode})`
        : `[SIMULATED SMS] Verification OTP sent via SMS to ${cleanContact}. (Demo OTP Code: ${mockCode})`
    );
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryErr('');
    if (recoveryOtpInput.trim() !== generatedOtp) {
      setRecoveryErr('Invalid verification OTP code. Please check and try again.');
      return;
    }
    setRecoveryStep('newpass');
    setRecoveryMsg('OTP verified successfully! Now set your new unique password.');
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryErr('');
    if (!targetRecoveryOp) return;

    if (newPasswordInput.length < 4) {
      setRecoveryErr('New password must be at least 4 characters.');
      return;
    }
    if (newPasswordInput !== newPasswordConfirm) {
      setRecoveryErr('Passwords do not match.');
      return;
    }

    const hashed = await hashOperatorPassword(newPasswordInput);
    const nextOps = operators.map((o) =>
      o.id === targetRecoveryOp.id
        ? {
            ...o,
            passwordHash: hashed.hash,
            passwordSalt: hashed.salt,
            updatedAt: new Date().toISOString(),
          }
        : o
    );

    if (onUpdateOperators) {
      onUpdateOperators(nextOps);
    }

    setRecoveryMsg('Password reset successfully! You can now sign in with your new password.');
    setTimeout(() => {
      setShowRecoveryModal(false);
      setRecoveryStep('input');
      setRecoveryContact('');
      setRecoveryOtpInput('');
      setNewPasswordInput('');
      setNewPasswordConfirm('');
      setUserIdInput(targetRecoveryOp.username);
    }, 1500);
  };

  const targetDeptMeta = targetDept
    ? DEPARTMENT_META[targetDept as DepartmentKey] ?? null
    : null;

  const card = (
    <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-7 shadow-xl space-y-4">
      <div className="flex items-center justify-between">
        <PonguLogo heightClass="h-9" />
        <div className="flex items-center gap-2">
          {mode === 'startup' && onToggleDarkMode && (
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label="Toggle dark mode"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          )}
          {mode === 'modal' && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="Close operator login dialog"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      <div>
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <UserCheck className="w-5 h-5 text-sky-600 dark:text-sky-400" />
          {mode === 'startup' ? 'Web Browser Staff Login' : 'Switch Operator Account'}
        </h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          {settings.clinicName} · Sign in with your Staff User ID &amp; password.
        </p>
      </div>

      {targetDeptMeta && (
        <div className="rounded-lg border border-sky-200 dark:border-sky-900 bg-sky-50 dark:bg-sky-950/40 p-2.5 text-xs text-sky-900 dark:text-sky-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <div>
              <span className="text-[10px] text-sky-700 dark:text-sky-400 block font-medium uppercase tracking-wide">
                Target Department Portal
              </span>
              <strong>{targetDeptMeta.label}</strong>
            </div>
          </div>
          <span className="text-[10px] font-mono bg-sky-200/70 dark:bg-sky-900/80 px-2 py-0.5 rounded text-sky-800 dark:text-sky-200">
            Direct Desk
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {activeList.length > 0 && (
          <div>
            <label htmlFor="login-op-select" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Quick Select Staff Account
            </label>
            <select
              id="login-op-select"
              value={userIdInput}
              onChange={(e) => {
                setUserIdInput(e.target.value);
                setErrorMsg('');
              }}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              {activeList.map((op) => (
                <option key={op.id} value={op.username}>
                  {op.displayName} (@{op.username}){op.role ? ` — ${op.role}` : ''}
                  {op.passwordHash ? '' : ' [No pass set]'}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label htmlFor="login-user-id" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            Staff User ID
          </label>
          <input
            id="login-user-id"
            type="text"
            autoComplete="username"
            placeholder="e.g. gmruhies"
            value={userIdInput}
            onChange={(e) => setUserIdInput(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="login-user-pass" className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Unique Password
            </label>
            <button
              type="button"
              onClick={() => {
                setShowRecoveryModal(true);
                setRecoveryStep('input');
                setRecoveryErr('');
                setRecoveryMsg('');
                setRecoveryContact('');
              }}
              className="text-[11px] font-semibold text-sky-700 dark:text-sky-400 hover:underline"
            >
              পাসওয়ার্ড ভুলে গেছেন? (Forgot Password)
            </button>
          </div>
          <input
            id="login-user-pass"
            type="password"
            autoFocus
            autoComplete="current-password"
            placeholder="Enter personal password"
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
          />
        </div>

        {errorMsg && (
          <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
            {errorMsg}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          {mode === 'modal' && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-50 transition-colors"
          >
            <LogIn className="w-4 h-4" />
            {submitting
              ? 'Verifying...'
              : targetDeptMeta
              ? `Sign In & Open ${targetDeptMeta.shortLabel}`
              : 'Sign In & Open Desk'}
          </button>
        </div>
      </form>

      {/* Forgot Password Recovery Modal */}
      {showRecoveryModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                পাসওয়ার্ড পুনরুদ্ধার ও রিসেট (Password Recovery)
              </h3>
              <button
                type="button"
                onClick={() => setShowRecoveryModal(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {recoveryStep === 'input' && (
              <form onSubmit={handleSendRecoveryCode} className="space-y-3.5">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  আপনার এডমিন বা স্টাফ আইডির পাসওয়ার্ড পুনরুদ্ধার করতে ইমেল অথবা মোবাইল নম্বর (SMS) সিলেক্ট করুন:
                </p>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRecoveryMethod('email');
                      setRecoveryContact('');
                      setRecoveryErr('');
                    }}
                    className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                      recoveryMethod === 'email'
                        ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/60 text-sky-900 dark:text-sky-200'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    ইমেইল (Email)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRecoveryMethod('phone');
                      setRecoveryContact('');
                      setRecoveryErr('');
                    }}
                    className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                      recoveryMethod === 'phone'
                        ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/60 text-sky-900 dark:text-sky-200'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    মোবাইল এসএমএস (SMS)
                  </button>
                </div>

                <div>
                  <label htmlFor="rec-contact-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    {recoveryMethod === 'email' ? 'Registered Recovery Email' : 'Registered Recovery Mobile Number'}
                  </label>
                  <input
                    id="rec-contact-input"
                    type={recoveryMethod === 'email' ? 'email' : 'tel'}
                    required
                    placeholder={recoveryMethod === 'email' ? 'admin@gmail.com' : '017XX-XXXXXX'}
                    value={recoveryContact}
                    onChange={(e) => setRecoveryContact(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>

                {recoveryErr && <p role="alert" className="text-xs font-medium text-red-600">{recoveryErr}</p>}
                {recoveryMsg && <p role="status" className="text-xs font-medium text-emerald-700">{recoveryMsg}</p>}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowRecoveryModal(false)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-sky-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
                  >
                    Send Verification Code (OTP)
                  </button>
                </div>
              </form>
            )}

            {recoveryStep === 'otp' && (
              <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {recoveryMsg}
                </p>
                <div>
                  <label htmlFor="rec-otp-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Enter 6-Digit OTP Code
                  </label>
                  <input
                    id="rec-otp-input"
                    type="text"
                    required
                    maxLength={6}
                    placeholder="123456"
                    value={recoveryOtpInput}
                    onChange={(e) => setRecoveryOtpInput(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-center text-lg font-mono tracking-widest text-slate-900 dark:text-slate-100"
                  />
                </div>

                {recoveryErr && <p role="alert" className="text-xs font-medium text-red-600">{recoveryErr}</p>}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setRecoveryStep('input')}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-sky-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
                  >
                    Verify OTP
                  </button>
                </div>
              </form>
            )}

            {recoveryStep === 'newpass' && (
              <form onSubmit={handleResetPasswordSubmit} className="space-y-3.5">
                <p className="text-xs font-emerald-700 dark:text-emerald-400 font-semibold">
                  Account verified for @{targetRecoveryOp?.username} ({targetRecoveryOp?.displayName}). Set your new password:
                </p>

                <div>
                  <label htmlFor="rec-new-pass" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    New Password (Min 4 chars)
                  </label>
                  <input
                    id="rec-new-pass"
                    type="password"
                    required
                    placeholder="Enter new password"
                    value={newPasswordInput}
                    onChange={(e) => setNewPasswordInput(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="rec-new-pass-confirm" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Confirm New Password
                  </label>
                  <input
                    id="rec-new-pass-confirm"
                    type="password"
                    required
                    placeholder="Repeat new password"
                    value={newPasswordConfirm}
                    onChange={(e) => setNewPasswordConfirm(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                {recoveryErr && <p role="alert" className="text-xs font-medium text-red-600">{recoveryErr}</p>}
                {recoveryMsg && <p role="status" className="text-xs font-medium text-emerald-700">{recoveryMsg}</p>}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="submit"
                    className="w-full rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    Reset Password &amp; Sign In
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );

  if (mode === 'modal') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 no-print"
        role="dialog"
        aria-modal="true"
        aria-label="Operator login"
      >
        {card}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
      {card}
    </div>
  );
};

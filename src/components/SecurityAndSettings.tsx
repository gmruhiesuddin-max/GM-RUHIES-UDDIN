import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Globe,
  KeyRound,
  Lock,
  LogIn,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import type { ClinicSettings, DepartmentKey, OperatorProfile, PaperSize } from '../types/memo';
import type { VaultMeta } from '../utils/cryptoVault';
import { ALL_DEPARTMENTS, DEPARTMENT_META } from '../utils/hospitalLogic';
import {
  DEFAULT_ADMIN_DISPLAY_NAME,
  DEFAULT_ADMIN_USERNAME,
  getActivePersonalLoginOperator,
  hashOperatorPassword,
  isPasswordTakenByOtherOperator,
  isProtectedDefaultOperator,
  normalizeUsername,
} from '../utils/operatorAuth';

interface SecurityAndSettingsProps {
  settings: ClinicSettings;
  vaultMeta: VaultMeta;
  operators: OperatorProfile[];
  activeOperatorId?: string;
  isDefaultAdmin: boolean;
  requireOperatorLogin: boolean;
  onSaveSettings: (next: ClinicSettings) => Promise<void> | void;
  onSaveOperators: (
    nextOperators: OperatorProfile[],
    nextActiveOperatorId?: string,
    nextRequireLogin?: boolean
  ) => Promise<void> | void;
  onSwitchOperatorRequest: () => void;
  onSetPassphrase: (passphrase: string, lockOnStartup: boolean) => Promise<void>;
  onClearPassphrase: () => Promise<void>;
  onLockNow: () => void;
  onExportEncryptedBackup: () => Promise<void>;
  onImportEncryptedBackup: (rawContent: string, passphrase?: string) => Promise<void>;
  onResetDefaultServices: () => void;
}

export const SecurityAndSettings: React.FC<SecurityAndSettingsProps> = ({
  settings,
  vaultMeta,
  operators,
  activeOperatorId,
  isDefaultAdmin,
  requireOperatorLogin,
  onSaveSettings,
  onSaveOperators,
  onSwitchOperatorRequest,
  onSetPassphrase,
  onClearPassphrase,
  onLockNow,
  onExportEncryptedBackup,
  onImportEncryptedBackup,
  onResetDefaultServices,
}) => {
  const [form, setForm] = useState<ClinicSettings>(settings);
  const [brandingFeedback, setBrandingFeedback] = useState('');

  // Operator Manager State
  const [editingOpId, setEditingOpId] = useState<string | null>(null);
  const [opDisplayName, setOpDisplayName] = useState('');
  const [opUsername, setOpUsername] = useState('');
  const [opRole, setOpRole] = useState('');
  const [opPhone, setOpPhone] = useState('');
  const [opDetails, setOpDetails] = useState('');
  const [opPassword, setOpPassword] = useState('');
  const [opConfirmPassword, setOpConfirmPassword] = useState('');
  const [opRecoveryEmail, setOpRecoveryEmail] = useState('');
  const [opRecoveryPhone, setOpRecoveryPhone] = useState('');
  const [opPermissions, setOpPermissions] = useState<DepartmentKey[]>([
    'reception',
    'diagnostic',
    'hospital',
    'services',
  ]);
  const [opActive, setOpActive] = useState(true);
  const [opFeedback, setOpFeedback] = useState('');
  const [opError, setOpError] = useState('');
  const [linkDept, setLinkDept] = useState<string>('');
  const [linkCopied, setLinkCopied] = useState(false);

  // Vault Passphrase State
  const [passphrase, setPassphrase] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [lockOnStartup, setLockOnStartup] = useState(vaultMeta.lockOnStartup);
  const [importPass, setImportPass] = useState('');
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const activePersonalLogin = getActivePersonalLoginOperator(operators, activeOperatorId);
  const protectedAdminOp = operators.find((o) => isProtectedDefaultOperator(o));
  const editingTargetOp = editingOpId ? operators.find((o) => o.id === editingOpId) : null;
  const editingIsProtectedDefault = isProtectedDefaultOperator(editingTargetOp);

  const handleSettingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isDefaultAdmin) return;
    const cleaned: ClinicSettings = {
      ...form,
      clinicName: form.clinicName.trim() || 'PONGU',
      experienceLabel: form.experienceLabel.trim() || '30 Years Experience',
      subtitle: form.subtitle.trim(),
      address: form.address.trim(),
      phone: form.phone.trim(),
      defaultOperator:
        activePersonalLogin?.displayName ||
        form.defaultOperator.trim() ||
        DEFAULT_ADMIN_DISPLAY_NAME,
    };
    await onSaveSettings(cleaned);
    setBrandingFeedback('Clinic Branding & Print Defaults saved to encrypted vault.');
  };

  const resetOperatorForm = () => {
    setEditingOpId(null);
    setOpDisplayName('');
    setOpUsername('');
    setOpRole('');
    setOpPhone('');
    setOpDetails('');
    setOpPassword('');
    setOpConfirmPassword('');
    setOpRecoveryEmail('');
    setOpRecoveryPhone('');
    setOpPermissions(['reception', 'diagnostic', 'hospital', 'services']);
    setOpActive(true);
    setOpError('');
  };

  const startEditOperator = (op: OperatorProfile) => {
    if (!isDefaultAdmin) return;
    setEditingOpId(op.id);
    setOpDisplayName(op.displayName);
    setOpUsername(op.username);
    setOpRole(op.role);
    setOpPhone(op.phone);
    setOpDetails(op.details);
    setOpPassword('');
    setOpConfirmPassword('');
    setOpRecoveryEmail(op.recoveryEmail || '');
    setOpRecoveryPhone(op.recoveryPhone || '');
    setOpPermissions(
      isProtectedDefaultOperator(op)
        ? [...ALL_DEPARTMENTS]
        : op.permissions && op.permissions.length > 0
        ? op.permissions
        : ['diagnostic', 'hospital', 'services']
    );
    setOpActive(isProtectedDefaultOperator(op) ? true : op.active);
    setOpError('');
    setOpFeedback('');
  };

  const handleSaveOperatorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOpError('');
    setOpFeedback('');

    if (!isDefaultAdmin) {
      setOpError(`Only the Default ID (${DEFAULT_ADMIN_DISPLAY_NAME} · @${DEFAULT_ADMIN_USERNAME}) can add or edit accounts.`);
      return;
    }

    const cleanDisplayName = opDisplayName.trim();
    const rawCleanUsername = normalizeUsername(opUsername || cleanDisplayName);

    if (!cleanDisplayName) {
      setOpError(`Enter the person / Printed By name (e.g. ${DEFAULT_ADMIN_DISPLAY_NAME}).`);
      return;
    }
    if (!rawCleanUsername) {
      setOpError(`Enter a valid User ID (letters or numbers, e.g. ${DEFAULT_ADMIN_USERNAME}).`);
      return;
    }

    // If user entered the Default ID (@gmruhies) without clicking Edit first, update the existing protected Default ID seamlessly
    const autoTargetDefaultAdmin =
      !editingOpId && rawCleanUsername === DEFAULT_ADMIN_USERNAME ? protectedAdminOp : null;
    const effectiveExistingOp = editingOpId
      ? operators.find((o) => o.id === editingOpId) ?? null
      : autoTargetDefaultAdmin ?? null;
    const isProtectedTarget = isProtectedDefaultOperator(effectiveExistingOp);
    const cleanUsername = isProtectedTarget ? DEFAULT_ADMIN_USERNAME : rawCleanUsername;

    if (!effectiveExistingOp && !protectedAdminOp?.passwordHash) {
      setOpError(
        `Set a unique password on Default ID ${DEFAULT_ADMIN_DISPLAY_NAME} (@${DEFAULT_ADMIN_USERNAME}) first before adding other IDs.`
      );
      return;
    }

    const duplicateUser = operators.find(
      (o) => o.username.toLowerCase() === cleanUsername && o.id !== effectiveExistingOp?.id
    );
    if (duplicateUser) {
      setOpError(`User ID "@${cleanUsername}" is already assigned to ${duplicateUser.displayName}.`);
      return;
    }

    const isChangingOrCreatingPassword = !effectiveExistingOp || !effectiveExistingOp.passwordHash || opPassword.length > 0;

    if (isChangingOrCreatingPassword) {
      if (opPassword.length < 4) {
        setOpError('Unique password must be at least 4 characters.');
        return;
      }
      if (opPassword !== opConfirmPassword) {
        setOpError('Password and Confirm Password do not match.');
        return;
      }
      const taken = await isPasswordTakenByOtherOperator(
        opPassword,
        operators,
        effectiveExistingOp?.id
      );
      if (taken) {
        setOpError('This password is already used by another person. Please choose a unique password.');
        return;
      }
    }

    const now = new Date().toISOString();
    let passwordHash = effectiveExistingOp?.passwordHash ?? '';
    let passwordSalt = effectiveExistingOp?.passwordSalt ?? '';

    if (isChangingOrCreatingPassword) {
      const hashed = await hashOperatorPassword(opPassword);
      passwordHash = hashed.hash;
      passwordSalt = hashed.salt;
    }

    let nextOperators: OperatorProfile[];
    const nextActiveId = activeOperatorId ?? protectedAdminOp?.id;

    const effectivePermissions: DepartmentKey[] = isProtectedTarget
      ? [...ALL_DEPARTMENTS]
      : opPermissions.length > 0
      ? opPermissions
      : ['diagnostic'];

    if (effectiveExistingOp) {
      nextOperators = operators.map((o) =>
        o.id === effectiveExistingOp.id
          ? {
              ...o,
              username: cleanUsername,
              displayName: cleanDisplayName,
              role: opRole.trim() || o.role,
              phone: opPhone.trim(),
              details: opDetails.trim(),
              passwordHash,
              passwordSalt,
              recoveryEmail: opRecoveryEmail.trim(),
              recoveryPhone: opRecoveryPhone.trim(),
              permissions: effectivePermissions,
              active: isProtectedTarget ? true : opActive,
              updatedAt: now,
            }
          : o
      );
    } else {
      const created: OperatorProfile = {
        id: `op-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        username: cleanUsername,
        displayName: cleanDisplayName,
        role: opRole.trim(),
        phone: opPhone.trim(),
        details: opDetails.trim(),
        passwordHash,
        passwordSalt,
        recoveryEmail: opRecoveryEmail.trim(),
        recoveryPhone: opRecoveryPhone.trim(),
        permissions: effectivePermissions,
        active: opActive,
        createdAt: now,
        updatedAt: now,
      };
      nextOperators = [...operators, created];
    }

    await onSaveOperators(nextOperators, nextActiveId, requireOperatorLogin);
    setOpFeedback(
      effectiveExistingOp
        ? `Updated "${cleanDisplayName}" (@${cleanUsername}).`
        : `Added "${cleanDisplayName}" (@${cleanUsername}) with a unique password.`
    );
    resetOperatorForm();
  };

  const handleDeleteOperator = async (op: OperatorProfile) => {
    setOpError('');
    setOpFeedback('');
    if (!isDefaultAdmin) {
      setOpError(`Only the Default ID (${DEFAULT_ADMIN_DISPLAY_NAME} · @${DEFAULT_ADMIN_USERNAME}) can delete staff accounts.`);
      return;
    }
    if (isProtectedDefaultOperator(op)) {
      setOpError(`Default ID ${DEFAULT_ADMIN_DISPLAY_NAME} (@${DEFAULT_ADMIN_USERNAME}) is protected and can never be deleted.`);
      return;
    }
    if (operators.length <= 1) {
      setOpError('At least one operator account must remain.');
      return;
    }
    const nextOps = operators.filter((o) => o.id !== op.id);
    const nextActive =
      activeOperatorId === op.id
        ? (protectedAdminOp?.id ?? (nextOps.find((o) => o.active) ?? nextOps[0]).id)
        : activeOperatorId;
    await onSaveOperators(nextOps, nextActive, requireOperatorLogin);
    if (editingOpId === op.id) {
      resetOperatorForm();
    }
    setOpFeedback(`Removed operator "${op.displayName}".`);
  };

  const handleToggleRequireLogin = async (checked: boolean) => {
    setOpError('');
    if (!isDefaultAdmin) return;
    const hasAnyPassword = operators.some((o) => o.active && Boolean(o.passwordHash));
    if (checked && !hasAnyPassword) {
      setOpError('Set a unique password on at least one active operator first.');
      return;
    }
    await onSaveOperators(operators, activeOperatorId, checked);
    setOpFeedback(
      checked
        ? 'Startup Operator Login enabled. Staff will sign in with User ID & unique password.'
        : 'Startup Operator Login disabled.'
    );
  };

  const handlePassphraseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setFeedback('');
    if (passphrase.length < 4) {
      setErrorMsg('Passphrase must be at least 4 characters.');
      return;
    }
    if (passphrase !== confirmPass) {
      setErrorMsg('Passphrases do not match.');
      return;
    }
    await onSetPassphrase(passphrase, lockOnStartup);
    setPassphrase('');
    setConfirmPass('');
    setFeedback('Vault re-encrypted with your custom AES-256-GCM passphrase.');
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setFeedback('');
    try {
      const text = await file.text();
      await onImportEncryptedBackup(text, importPass || undefined);
      setFeedback('Encrypted backup restored successfully.');
    } catch {
      setErrorMsg('Could not decrypt backup file. Check the backup passphrase and try again.');
    } finally {
      e.target.value = '';
    }
  };

  const activeOperator = operators.find((o) => o.id === activeOperatorId) ?? operators[0];

  return (
    <div className="space-y-6">
      {!isDefaultAdmin && activeOperator && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-xs font-medium text-amber-900 dark:text-amber-200">
            Signed in as <span className="font-semibold">{activeOperator.displayName}</span> (@{activeOperator.username}). Editing or deleting Operator Accounts, Clinic Branding, Vault Security, Services, or Saved Memos is restricted to the Default ID ({DEFAULT_ADMIN_DISPLAY_NAME} · @{DEFAULT_ADMIN_USERNAME}).
          </p>
          <button
            type="button"
            onClick={onSwitchOperatorRequest}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500 whitespace-nowrap"
          >
            <LogIn className="w-3.5 h-3.5" />
            Sign In as Default ID
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Clinic & Print Header Settings */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Clinic Branding &amp; Print Defaults
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
            Saved permanently in your offline encrypted vault and applied to all memos &amp; PDFs
          </p>

          <form onSubmit={handleSettingsSubmit} className="space-y-3.5">
            <fieldset disabled={!isDefaultAdmin} className="space-y-3.5 disabled:opacity-75">
            <div>
              <label htmlFor="set-clinic" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Clinic Name
              </label>
              <input
                id="set-clinic"
                type="text"
                value={form.clinicName}
                onChange={(e) => {
                  setForm({ ...form, clinicName: e.target.value });
                  setBrandingFeedback('');
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="set-exp" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Experience Line
              </label>
              <input
                id="set-exp"
                type="text"
                value={form.experienceLabel}
                onChange={(e) => {
                  setForm({ ...form, experienceLabel: e.target.value });
                  setBrandingFeedback('');
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="set-sub" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Tagline / Subtitle
              </label>
              <input
                id="set-sub"
                type="text"
                value={form.subtitle}
                onChange={(e) => {
                  setForm({ ...form, subtitle: e.target.value });
                  setBrandingFeedback('');
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="set-addr" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Address
                </label>
                <input
                  id="set-addr"
                  type="text"
                  value={form.address}
                  onChange={(e) => {
                    setForm({ ...form, address: e.target.value });
                    setBrandingFeedback('');
                  }}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="set-phone" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Phone
                </label>
                <input
                  id="set-phone"
                  type="text"
                  value={form.phone}
                  onChange={(e) => {
                    setForm({ ...form, phone: e.target.value });
                    setBrandingFeedback('');
                  }}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="set-op" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Default Operator (Printed By)
                </label>
                <input
                  id="set-op"
                  type="text"
                  readOnly={Boolean(activePersonalLogin)}
                  value={activePersonalLogin ? activePersonalLogin.displayName : form.defaultOperator}
                  onChange={(e) => {
                    if (activePersonalLogin) return;
                    setForm({ ...form, defaultOperator: e.target.value });
                    setBrandingFeedback('');
                  }}
                  className={`w-full rounded-lg border px-3 py-2 text-sm ${
                    activePersonalLogin
                      ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/70 text-slate-800 dark:text-slate-200 font-semibold cursor-not-allowed'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100'
                  }`}
                />
                {activePersonalLogin && (
                  <p className="mt-1 text-[11px] text-sky-700 dark:text-sky-400">
                    Locked to active Personal Login (@{activePersonalLogin.username})
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="set-paper" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Default Paper Size
                </label>
                <select
                  id="set-paper"
                  value={form.defaultPaperSize}
                  onChange={(e) => {
                    setForm({ ...form, defaultPaperSize: e.target.value as PaperSize });
                    setBrandingFeedback('');
                  }}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="A5">A5 (Half Sheet)</option>
                  <option value="A4">A4 (Full Sheet)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={!isDefaultAdmin}
                className="rounded-lg bg-slate-900 dark:bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Save Clinic Settings
              </button>
              {brandingFeedback && (
                <span role="status" className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {brandingFeedback}
                </span>
              )}
            </div>
            </fieldset>
          </form>
        </section>

        {/* Local AES-256-GCM Encryption & Offline Backup */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Local AES-256-GCM Encrypted Vault
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {vaultMeta.hasCustomPassphrase
                  ? 'Custom Passphrase Protection Active · PBKDF2-SHA256'
                  : 'Auto Device Key Active · Encrypted in Local PC Storage'}
              </p>
            </div>
            {vaultMeta.hasCustomPassphrase && (
              <button
                type="button"
                onClick={onLockNow}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Lock className="w-3.5 h-3.5" />
                Lock Vault
              </button>
            )}
          </div>

          <form onSubmit={handlePassphraseSubmit} className="space-y-3">
            <fieldset disabled={!isDefaultAdmin} className="space-y-3 disabled:opacity-70">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="vault-pass" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    {vaultMeta.hasCustomPassphrase ? 'New Passphrase' : 'Set Vault Passphrase'}
                  </label>
                  <input
                    id="vault-pass"
                    type="password"
                    placeholder="Enter passphrase"
                    value={passphrase}
                    onChange={(e) => setPassphrase(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="vault-pass-confirm" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Confirm Passphrase
                  </label>
                  <input
                    id="vault-pass-confirm"
                    type="password"
                    placeholder="Repeat passphrase"
                    value={confirmPass}
                    onChange={(e) => setConfirmPass(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={lockOnStartup}
                  onChange={(e) => setLockOnStartup(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700"
                />
                Require master vault passphrase unlock when opening the app
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-40"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Encrypt With Passphrase
                </button>
                {vaultMeta.hasCustomPassphrase && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onClearPassphrase();
                      setFeedback('Switched back to device-key encryption.');
                    }}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    Remove Passphrase Lock
                  </button>
                )}
              </div>
            </fieldset>
          </form>

          {/* Encrypted Backup Export / Restore */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Encrypted PC Backup &amp; Restore
            </h3>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onExportEncryptedBackup}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" />
                Export Encrypted Backup (.pongu)
              </button>

              {isDefaultAdmin && (
                <>
                  <input
                    type="password"
                    aria-label="Backup decryption passphrase if set"
                    placeholder="Backup passphrase (if set)"
                    value={importPass}
                    onChange={(e) => setImportPass(e.target.value)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs w-44 text-slate-900 dark:text-slate-100"
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,.pongu"
                    onChange={handleFileImport}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Restore Backup
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Reset Catalog */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Restore Default PONGU Service List
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Re-seeds the 16-Dec-2026 catalog without deleting your saved memos
              </p>
            </div>
            <button
              type="button"
              disabled={!isDefaultAdmin}
              onClick={() => setShowResetConfirm(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restore Defaults
            </button>
          </div>

          {feedback && (
            <p role="status" className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {feedback}
            </p>
          )}
          {errorMsg && (
            <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
              {errorMsg}
            </p>
          )}
        </section>
      </div>

      {/* Staff / Operator Accounts & Unique Passwords */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Users className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              Operator Accounts &amp; Personal Logins ({operators.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Add or edit staff members (e.g. GM RUHIES) with personal details and a unique password so each person logs in and works from their own ID
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {activeOperator && (
              <span className="text-xs text-slate-600 dark:text-slate-300">
                Active ID:{' '}
                <span className="font-semibold text-slate-900 dark:text-white">
                  {activeOperator.displayName}
                </span>{' '}
                <span className="font-mono text-slate-500">(@{activeOperator.username})</span>
              </span>
            )}
            <button
              type="button"
              onClick={onSwitchOperatorRequest}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <LogIn className="w-3.5 h-3.5" />
              Log In / Switch User
            </button>
          </div>
        </div>

        {/* Shareable Web Browser Login Link */}
        <div className="rounded-lg border border-sky-200 dark:border-sky-900 bg-sky-50/60 dark:bg-sky-950/25 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-900 dark:text-sky-200">
              <Globe className="w-3.5 h-3.5" />
              Web Browser Login Link (Open in Browser &amp; Sign In with Staff ID)
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                readOnly
                aria-label="Browser login link"
                value={
                  typeof window !== 'undefined'
                    ? `${window.location.origin}/?login=1${linkDept ? `&dept=${linkDept}` : ''}`
                    : `/?login=1${linkDept ? `&dept=${linkDept}` : ''}`
                }
                className="flex-1 min-w-[240px] rounded border border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-950 px-2.5 py-1 text-xs font-mono text-slate-800 dark:text-slate-200"
              />
              <select
                aria-label="Target department for browser login link"
                value={linkDept}
                onChange={(e) => {
                  setLinkDept(e.target.value);
                  setLinkCopied(false);
                }}
                className="rounded border border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-950 px-2 py-1 text-xs"
              >
                <option value="">Auto (Permitted Desk)</option>
                <option value="appointments">Doctor Appointment &amp; Visit</option>
                {ALL_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {DEPARTMENT_META[d].shortLabel}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const url =
                    typeof window !== 'undefined'
                      ? `${window.location.origin}/?login=1${linkDept ? `&dept=${linkDept}` : ''}`
                      : `/?login=1${linkDept ? `&dept=${linkDept}` : ''}`;
                  void navigator.clipboard?.writeText(url);
                  setLinkCopied(true);
                }}
                className="inline-flex items-center gap-1 rounded bg-sky-700 hover:bg-sky-600 px-3 py-1 text-xs font-semibold text-white"
              >
                <Copy className="w-3 h-3" />
                {linkCopied ? 'Copied Link' : 'Copy Link'}
              </button>
            </div>
          </div>
        </div>

        {isDefaultAdmin ? (
          <>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={requireOperatorLogin}
                onChange={(e) => void handleToggleRequireLogin(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-700"
              />
              Require Operator User ID &amp; unique password login when opening the app
            </label>

            {/* Add / Edit Operator Form (Default ID Only) */}
            <form
              onSubmit={handleSaveOperatorSubmit}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5" />
                  {editingOpId ? 'Edit Operator Profile' : 'Add New Operator / Printed By Person'}
                </h3>
                {editingOpId && (
                  <button
                    type="button"
                    onClick={resetOperatorForm}
                    className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white underline"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="op-display-name" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Printed By / Full Name *
                  </label>
                  <input
                    id="op-display-name"
                    type="text"
                    placeholder={`e.g. ${DEFAULT_ADMIN_DISPLAY_NAME}`}
                    value={opDisplayName}
                    onChange={(e) => setOpDisplayName(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="op-username" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Unique User ID (Login) *
                  </label>
                  <input
                    id="op-username"
                    type="text"
                    readOnly={editingIsProtectedDefault}
                    placeholder={`e.g. ${DEFAULT_ADMIN_USERNAME}`}
                    value={editingIsProtectedDefault ? DEFAULT_ADMIN_USERNAME : opUsername}
                    onChange={(e) => {
                      if (editingIsProtectedDefault) return;
                      setOpUsername(e.target.value);
                    }}
                    className={`w-full rounded-lg border px-3 py-2 text-sm font-mono ${
                      editingIsProtectedDefault
                        ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 cursor-not-allowed'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100'
                    }`}
                  />
                </div>

                <div>
                  <label htmlFor="op-role" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Role / Designation
                  </label>
                  <input
                    id="op-role"
                    type="text"
                    placeholder="e.g. Billing Officer"
                    value={opRole}
                    onChange={(e) => setOpRole(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="op-phone" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Phone / Mobile
                  </label>
                  <input
                    id="op-phone"
                    type="text"
                    placeholder="017XX-XXXXXX"
                    value={opPhone}
                    onChange={(e) => setOpPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="op-details" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Personal Details / Desk Note
                  </label>
                  <input
                    id="op-details"
                    type="text"
                    placeholder="e.g. Morning Desk · Pathology & Trauma Counter"
                    value={opDetails}
                    onChange={(e) => setOpDetails(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="op-rec-email" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Recovery Email (পাসওয়ার্ড উদ্ধার)
                  </label>
                  <input
                    id="op-rec-email"
                    type="email"
                    placeholder="admin@gmail.com"
                    value={opRecoveryEmail}
                    onChange={(e) => setOpRecoveryEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="op-rec-phone" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Recovery Phone / SMS (মোবাইল নম্বর)
                  </label>
                  <input
                    id="op-rec-phone"
                    type="tel"
                    placeholder="017XX-XXXXXX"
                    value={opRecoveryPhone}
                    onChange={(e) => setOpRecoveryPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="op-pass" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    {editingOpId && editingTargetOp?.passwordHash ? 'New Unique Password (optional)' : 'Unique Password *'}
                  </label>
                  <input
                    id="op-pass"
                    type="password"
                    placeholder={editingOpId && editingTargetOp?.passwordHash ? 'Leave blank to keep current' : 'Min 4 chars'}
                    value={opPassword}
                    onChange={(e) => setOpPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="op-pass-confirm" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Confirm Password
                  </label>
                  <input
                    id="op-pass-confirm"
                    type="password"
                    placeholder="Repeat password"
                    value={opConfirmPassword}
                    onChange={(e) => setOpConfirmPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {/* Department Permissions Selector */}
              <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Allowed Departments (Staff ID can work only inside checked sections)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {ALL_DEPARTMENTS.map((dept) => {
                    const checked = editingIsProtectedDefault || opPermissions.includes(dept);
                    return (
                      <label
                        key={dept}
                        className="flex items-center gap-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={editingIsProtectedDefault}
                          onChange={(e) => {
                            if (editingIsProtectedDefault) return;
                            setOpPermissions((prev) =>
                              e.target.checked
                                ? Array.from(new Set([...prev, dept]))
                                : prev.filter((item) => item !== dept)
                            );
                          }}
                        />
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {DEPARTMENT_META[dept].shortLabel}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingIsProtectedDefault ? true : opActive}
                    disabled={editingIsProtectedDefault}
                    onChange={(e) => setOpActive(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700 disabled:opacity-60"
                  />
                  {editingIsProtectedDefault
                    ? 'Protected Default ID (always active)'
                    : 'Account Active (can log in & print memos)'}
                </label>

                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {editingOpId ? 'Save Operator Changes' : 'Add Operator Account'}
                </button>
              </div>

              {opError && (
                <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                  {opError}
                </p>
              )}
              {opFeedback && (
                <p role="status" className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {opFeedback}
                </p>
              )}
            </form>
          </>
        ) : (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-4 py-3 text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              Operator Accounts &amp; Personal Logins are read-only while signed in as a secondary staff ID. Only the Default ID (<span className="font-semibold text-slate-900 dark:text-slate-200">{DEFAULT_ADMIN_DISPLAY_NAME} · @{DEFAULT_ADMIN_USERNAME}</span>) can add, edit, or delete accounts.
            </span>
          </div>
        )}

        {/* Registered Operators Table */}
        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400">
                <th className="py-2.5 px-3">Printed By Name</th>
                <th className="py-2.5 px-3">User ID</th>
                <th className="py-2.5 px-3">Role &amp; Personal Details</th>
                <th className="py-2.5 px-3">Password</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {operators.map((op) => {
                const isCurrent = op.id === activeOperatorId;
                const isProtected = isProtectedDefaultOperator(op);
                return (
                  <tr key={op.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {op.displayName}
                        </span>
                        {isProtected && (
                          <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300">
                            Default ID
                          </span>
                        )}
                      </div>
                      {isCurrent && (
                        <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                          Currently Signed In
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-slate-700 dark:text-slate-300">
                      @{op.username}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-slate-400">
                      <div>{[op.role, op.phone].filter(Boolean).join(' · ') || '—'}</div>
                      {op.details && <div className="text-[11px] text-slate-500">{op.details}</div>}
                      <div className="mt-1 flex flex-wrap gap-1">
                        {(isProtected ? ALL_DEPARTMENTS : op.permissions ?? ['diagnostic', 'hospital', 'services']).map(
                          (d) => (
                            <span
                              key={d}
                              className="inline-block rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 dark:text-slate-300"
                            >
                              {DEPARTMENT_META[d]?.shortLabel ?? d}
                            </span>
                          )
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-xs">
                      {op.passwordHash ? (
                        <span className="font-medium text-emerald-700 dark:text-emerald-400">
                          Unique Password Set
                        </span>
                      ) : (
                        <span className="text-amber-700 dark:text-amber-400">
                          No Password Set
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-xs font-medium">
                      <span
                        className={
                          op.active
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-400'
                        }
                      >
                        {op.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        {!isCurrent && op.active && op.passwordHash && (
                          <button
                            type="button"
                            onClick={onSwitchOperatorRequest}
                            aria-label={`Log in as ${op.displayName}`}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-sky-700 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40 whitespace-nowrap"
                          >
                            <LogIn className="w-3.5 h-3.5" />
                            Log In
                          </button>
                        )}
                        {isDefaultAdmin ? (
                          <>
                            <button
                              type="button"
                              onClick={() => startEditOperator(op)}
                              aria-label={`Edit operator ${op.displayName}`}
                              className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            {isProtected ? (
                              <span
                                title="Protected Default ID can never be deleted"
                                aria-label={`Protected Default ID ${op.displayName}`}
                                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-slate-400 dark:text-slate-500 select-none"
                              >
                                <Lock className="w-3 h-3" />
                                Protected
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void handleDeleteOperator(op)}
                                aria-label={`Delete operator ${op.displayName}`}
                                className="p-1.5 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-slate-400">
                            <Lock className="w-3 h-3" />
                            Locked
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {showResetConfirm && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-xl">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              সতর্কতা: সার্ভিস ক্যাটালগ রিসেট করতে চান?
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              আপনি যদি কোনো টেস্টের নাম বা দাম কাস্টমাইজ বা এডিট করে থাকেন, তবে 'Restore Defaults' করলে আপনার সেই কাস্টম এডিটগুলো মুছে গিয়ে ১৬ই ডিসেম্বরের ডিফল্ট লিস্টে ফিরে যাবে। আপনি কি নিশ্চিত?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                বাতিল (Cancel)
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetDefaultServices();
                  setFeedback('Default service catalog restored.');
                  setShowResetConfirm(false);
                }}
                className="rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-500"
              >
                হ্যাঁ, রিসেট করুন (Reset)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

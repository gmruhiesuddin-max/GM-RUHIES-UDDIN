import type { OperatorProfile, VaultState } from '../types/memo';

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function normalizeUsername(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[^a-z0-9._-]/g, '');
}

export async function hashOperatorPassword(
  password: string,
  existingSalt?: string
): Promise<{ hash: string; salt: string }> {
  const saltBytes = existingSalt
    ? fromBase64(existingSalt)
    : (() => {
        const buf = new Uint8Array(16);
        crypto.getRandomValues(buf);
        return buf;
      })();

  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer.slice(
        saltBytes.byteOffset,
        saltBytes.byteOffset + saltBytes.byteLength
      ) as ArrayBuffer,
      iterations: 60000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );

  return {
    hash: toBase64(new Uint8Array(derivedBits)),
    salt: toBase64(saltBytes),
  };
}

export async function verifyOperatorPassword(
  password: string,
  operator: Pick<OperatorProfile, 'passwordHash' | 'passwordSalt'>
): Promise<boolean> {
  if (!operator.passwordHash || !operator.passwordSalt) {
    return false;
  }
  const candidate = await hashOperatorPassword(password, operator.passwordSalt);
  const a = fromBase64(candidate.hash);
  const b = fromBase64(operator.passwordHash);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function isPasswordTakenByOtherOperator(
  password: string,
  operators: OperatorProfile[],
  excludeOperatorId?: string
): Promise<boolean> {
  for (const op of operators) {
    if (excludeOperatorId && op.id === excludeOperatorId) continue;
    if (!op.passwordHash || !op.passwordSalt) continue;
    if (await verifyOperatorPassword(password, op)) {
      return true;
    }
  }
  return false;
}

export async function authenticateOperator(
  operators: OperatorProfile[],
  userIdOrName: string,
  password: string
): Promise<OperatorProfile | null> {
  const normalized = normalizeUsername(userIdOrName);
  const rawTrimmed = userIdOrName.trim().toLowerCase();
  if (!normalized && !rawTrimmed) return null;

  const target = operators.find(
    (op) =>
      op.active &&
      (op.username.toLowerCase() === normalized ||
        op.displayName.trim().toLowerCase() === rawTrimmed)
  );
  if (!target) return null;

  if (!target.passwordHash) {
    return null;
  }

  const ok = await verifyOperatorPassword(password, target);
  return ok ? target : null;
}

export const DEFAULT_ADMIN_ID = 'op-default-1';
export const DEFAULT_ADMIN_USERNAME = 'gmruhies';
export const DEFAULT_ADMIN_DISPLAY_NAME = 'GM RUHIES UDDIN';

export function isProtectedDefaultOperator(
  op?: Pick<OperatorProfile, 'id' | 'username'> | null
): boolean {
  if (!op) return false;
  return (
    op.id === DEFAULT_ADMIN_ID ||
    op.username.trim().toLowerCase() === DEFAULT_ADMIN_USERNAME
  );
}

export function isDefaultAdminSignedIn(
  activeOp?: Pick<OperatorProfile, 'id' | 'username'> | null
): boolean {
  return isProtectedDefaultOperator(activeOp);
}

export function canDeleteOperator(
  actorOp: Pick<OperatorProfile, 'id' | 'username'> | null | undefined,
  targetOp: Pick<OperatorProfile, 'id' | 'username'> | null | undefined
): boolean {
  return isDefaultAdminSignedIn(actorOp) && !isProtectedDefaultOperator(targetOp);
}

export function canEditOperator(
  actorOp: Pick<OperatorProfile, 'id' | 'username'> | null | undefined
): boolean {
  return isDefaultAdminSignedIn(actorOp);
}

export function getActivePersonalLoginOperator(
  operators: OperatorProfile[],
  activeOperatorId?: string
): OperatorProfile | undefined {
  const passwordedActive = operators.filter((o) => o.active && Boolean(o.passwordHash));
  if (passwordedActive.length === 0) return undefined;
  return (
    passwordedActive.find((o) => o.id === activeOperatorId) ??
    passwordedActive[0]
  );
}

export function resolveActiveOperator(
  vault: Pick<VaultState, 'operators' | 'activeOperatorId'>
): OperatorProfile | undefined {
  const ops = vault.operators ?? [];
  const personalLoginOp = getActivePersonalLoginOperator(ops, vault.activeOperatorId);
  if (personalLoginOp) {
    return personalLoginOp;
  }
  const activeOps = ops.filter((o) => o.active);
  return (
    activeOps.find((o) => o.id === vault.activeOperatorId) ??
    activeOps[0] ??
    ops[0]
  );
}

export function ensureVaultOperators(vault: VaultState): VaultState {
  const rawExisting = Array.isArray(vault.operators) ? vault.operators : [];
  if (rawExisting.length > 0) {
    const normalizedOps = rawExisting.map((op) => {
      if (
        op.id === DEFAULT_ADMIN_ID &&
        !op.passwordHash &&
        op.username.toLowerCase() === 'ruhies'
      ) {
        return {
          ...op,
          username: DEFAULT_ADMIN_USERNAME,
          displayName: DEFAULT_ADMIN_DISPLAY_NAME,
          active: true,
        };
      }
      if (isProtectedDefaultOperator(op)) {
        return {
          ...op,
          username: DEFAULT_ADMIN_USERNAME,
          active: true,
        };
      }
      return op;
    });

    const resolved = resolveActiveOperator({
      operators: normalizedOps,
      activeOperatorId: vault.activeOperatorId,
    });
    const hasPersonalLogin = Boolean(resolved?.passwordHash);
    const shouldUpgradeDefaultName =
      vault.settings.defaultOperator.trim().toLowerCase() === 'ruhies' &&
      resolved?.displayName === DEFAULT_ADMIN_DISPLAY_NAME;

    return {
      ...vault,
      operators: normalizedOps,
      activeOperatorId: resolved?.id,
      settings:
        (hasPersonalLogin || shouldUpgradeDefaultName) && resolved
          ? { ...vault.settings, defaultOperator: resolved.displayName }
          : vault.settings,
      requireOperatorLogin: Boolean(vault.requireOperatorLogin),
    };
  }

  const now = new Date().toISOString();
  const initialOp: OperatorProfile = {
    id: DEFAULT_ADMIN_ID,
    username: DEFAULT_ADMIN_USERNAME,
    displayName: DEFAULT_ADMIN_DISPLAY_NAME,
    role: 'Primary Admin Operator',
    phone: '',
    details: 'Protected Default Clinic Account',
    passwordHash: '',
    passwordSalt: '',
    active: true,
    createdAt: now,
    updatedAt: now,
  };

  return {
    ...vault,
    operators: [initialOp],
    activeOperatorId: initialOp.id,
    settings: {
      ...vault.settings,
      defaultOperator: DEFAULT_ADMIN_DISPLAY_NAME,
    },
    requireOperatorLogin: false,
  };
}


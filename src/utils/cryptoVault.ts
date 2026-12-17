import type { VaultState } from '../types/memo';
import { createInitialVaultState } from '../data/initialServices';

const VAULT_STORAGE_KEY = 'pongu_encrypted_vault_v1';
const DEVICE_SECRET_KEY = 'pongu_device_vault_secret_v1';
const VAULT_META_KEY = 'pongu_vault_meta_v1';

export interface VaultMeta {
  hasCustomPassphrase: boolean;
  lockOnStartup: boolean;
  lastEncryptedAt: string;
}

interface EncryptedEnvelope {
  v: 1;
  alg: 'AES-GCM';
  salt: string; // base64
  iv: string; // base64
  ciphertext: string; // base64
}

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

function getOrCreateDeviceSecret(): string {
  let secret = localStorage.getItem(DEVICE_SECRET_KEY);
  if (!secret) {
    const randomBytes = new Uint8Array(32);
    crypto.getRandomValues(randomBytes);
    secret = toBase64(randomBytes);
    localStorage.setItem(DEVICE_SECRET_KEY, secret);
  }
  return secret;
}

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt.buffer.slice(salt.byteOffset, salt.byteOffset + salt.byteLength) as ArrayBuffer,
      iterations: 120000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptPayload(data: unknown, passphrase: string): Promise<string> {
  const salt = new Uint8Array(16);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(salt);
  crypto.getRandomValues(iv);

  const key = await deriveAesKey(passphrase, salt);
  const encoded = new TextEncoder().encode(JSON.stringify(data));
  const encryptedBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    key,
    encoded
  );

  const envelope: EncryptedEnvelope = {
    v: 1,
    alg: 'AES-GCM',
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(encryptedBuf)),
  };
  return JSON.stringify(envelope);
}

export async function decryptPayload<T>(rawEnvelope: string, passphrase: string): Promise<T> {
  const envelope = JSON.parse(rawEnvelope) as EncryptedEnvelope;
  if (!envelope || envelope.v !== 1 || envelope.alg !== 'AES-GCM') {
    throw new Error('Unsupported encrypted vault format');
  }
  const salt = fromBase64(envelope.salt);
  const iv = fromBase64(envelope.iv);
  const ciphertext = fromBase64(envelope.ciphertext);

  const key = await deriveAesKey(passphrase, salt);
  const decryptedBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv.buffer.slice(iv.byteOffset, iv.byteOffset + iv.byteLength) as ArrayBuffer },
    key,
    ciphertext.buffer.slice(ciphertext.byteOffset, ciphertext.byteOffset + ciphertext.byteLength) as ArrayBuffer
  );
  const decoded = new TextDecoder().decode(decryptedBuf);
  return JSON.parse(decoded) as T;
}

export function getVaultMeta(): VaultMeta {
  try {
    const raw = localStorage.getItem(VAULT_META_KEY);
    if (raw) {
      return JSON.parse(raw) as VaultMeta;
    }
  } catch {
    // ignore
  }
  return {
    hasCustomPassphrase: false,
    lockOnStartup: false,
    lastEncryptedAt: new Date().toISOString(),
  };
}

export function saveVaultMeta(meta: VaultMeta): void {
  localStorage.setItem(VAULT_META_KEY, JSON.stringify(meta));
}

export function hasStoredVault(): boolean {
  return Boolean(localStorage.getItem(VAULT_STORAGE_KEY));
}

export async function loadVaultWithPassphrase(passphrase?: string): Promise<VaultState> {
  const raw = localStorage.getItem(VAULT_STORAGE_KEY);
  const activePass = passphrase ?? getOrCreateDeviceSecret();
  if (!raw) {
    const initial = createInitialVaultState();
    await saveEncryptedVault(initial, activePass, getVaultMeta().hasCustomPassphrase);
    return initial;
  }
  return decryptPayload<VaultState>(raw, activePass);
}

export async function saveEncryptedVault(
  state: VaultState,
  passphrase?: string,
  hasCustomPassphrase?: boolean
): Promise<void> {
  const meta = getVaultMeta();
  const isCustom = hasCustomPassphrase ?? meta.hasCustomPassphrase;
  const activePass = passphrase ?? getOrCreateDeviceSecret();
  const encrypted = await encryptPayload(state, activePass);
  localStorage.setItem(VAULT_STORAGE_KEY, encrypted);
  saveVaultMeta({
    ...meta,
    hasCustomPassphrase: isCustom,
    lastEncryptedAt: new Date().toISOString(),
  });
}

export function getActiveDeviceSecret(): string {
  return getOrCreateDeviceSecret();
}

import {
  CLIENT_IDB_MAX_JSON_BYTES,
  CLIENT_IDB_SKIP_DECRYPT_CHARS,
} from '@/gradian-ui/shared/utils/client-storage-budget';
import { base64ToArrayBuffer, arrayBufferToBase64 } from './base64';

const AES_ALGO = 'AES-GCM';
const IV_LENGTH = 12;

const textEncoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
const textDecoder = typeof TextDecoder !== 'undefined' ? new TextDecoder() : null;

let cryptoKeyPromise: Promise<CryptoKey | null> | null = null;

function hasWebCrypto(): boolean {
  return typeof window !== 'undefined' && typeof window.crypto !== 'undefined' && typeof window.crypto.subtle !== 'undefined';
}

function getRawKeyMaterial(): ArrayBuffer {
  const keySource = process.env.NEXT_PUBLIC_ENCRYPTION_KEY || '';

  if (!keySource) {
    throw new Error('NEXT_PUBLIC_ENCRYPTION_KEY is not defined');
  }

  const sanitized = keySource.trim();
  const isHexString = /^[0-9a-fA-F]+$/.test(sanitized) && sanitized.length % 2 === 0;

  if (isHexString) {
    const bytes = new Uint8Array(sanitized.length / 2);
    for (let i = 0; i < sanitized.length; i += 2) {
      bytes[i / 2] = parseInt(sanitized.slice(i, i + 2), 16);
    }
    return bytes.buffer;
  }

  if (!textEncoder) {
    throw new Error('TextEncoder is not available');
  }

  return textEncoder.encode(sanitized).buffer;
}

async function importCryptoKey(): Promise<CryptoKey | null> {
  if (!hasWebCrypto()) {
    return null;
  }

  const subtle = window.crypto.subtle;
  const rawMaterial = getRawKeyMaterial();
  const hashedMaterial = await subtle.digest('SHA-256', rawMaterial);

  return subtle.importKey('raw', hashedMaterial, AES_ALGO, false, ['encrypt', 'decrypt']);
}

async function getCryptoKey(): Promise<CryptoKey | null> {
  if (!cryptoKeyPromise) {
    cryptoKeyPromise = importCryptoKey().catch((error) => {
      console.warn('[schema-cache] Failed to import crypto key:', error);
      return null;
    });
  }

  return cryptoKeyPromise;
}

export interface EncryptedPayload {
  ciphertext: string;
  iv: string;
}

export async function encryptPayload<T>(payload: T): Promise<EncryptedPayload | null> {
  if (!hasWebCrypto() || !textEncoder) {
    return null;
  }

  const key = await getCryptoKey();
  if (!key) {
    return null;
  }

  const iv = window.crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const encoded = textEncoder.encode(JSON.stringify(payload));
  if (encoded.byteLength > CLIENT_IDB_MAX_JSON_BYTES) {
    console.warn(
      `[indexdb] Skipping encrypt: payload ${encoded.byteLength} bytes exceeds ${CLIENT_IDB_MAX_JSON_BYTES}`,
    );
    return null;
  }

  const encryptedBuffer = await window.crypto.subtle.encrypt(
    {
      name: AES_ALGO,
      iv,
    },
    key,
    encoded
  );

  return {
    ciphertext: arrayBufferToBase64(encryptedBuffer),
    iv: arrayBufferToBase64(iv.buffer),
  };
}

/**
 * Encrypt a plain string the same way server `encryptSensitiveValue` does
 * (raw UTF-8 AES-256-GCM → `{ ciphertext, iv }` JSON payload).
 * Used by API-key simulate-save and other sensitive-field previews.
 */
export async function encryptSensitiveString(value: string): Promise<EncryptedPayload | null> {
  if (!value || typeof value !== 'string' || !hasWebCrypto() || !textEncoder) {
    return null;
  }

  const key = await getCryptoKey();
  if (!key) {
    return null;
  }

  const iv = window.crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const encoded = textEncoder.encode(value);

  const encryptedBuffer = await window.crypto.subtle.encrypt(
    {
      name: AES_ALGO,
      iv,
    },
    key,
    encoded
  );

  return {
    ciphertext: arrayBufferToBase64(encryptedBuffer),
    iv: arrayBufferToBase64(iv.buffer),
  };
}

export async function decryptPayload<T>(encrypted: EncryptedPayload): Promise<T | null> {
  if (!hasWebCrypto() || !textDecoder) {
    return null;
  }

  const key = await getCryptoKey();
  if (!key) {
    return null;
  }

  if (
    typeof encrypted.ciphertext === 'string' &&
    encrypted.ciphertext.length >= CLIENT_IDB_SKIP_DECRYPT_CHARS
  ) {
    return null;
  }

  const ivBuffer = base64ToArrayBuffer(encrypted.iv);
  const cipherBuffer = base64ToArrayBuffer(encrypted.ciphertext);

  const decrypted = await window.crypto.subtle.decrypt(
    {
      name: AES_ALGO,
      iv: new Uint8Array(ivBuffer),
    },
    key,
    cipherBuffer
  );

  return JSON.parse(textDecoder.decode(decrypted)) as T;
}

export function isEncryptionAvailable(): boolean {
  return hasWebCrypto();
}

/** True when NEXT_PUBLIC_ENCRYPTION_KEY is present in the client bundle (inlined at build time). */
export function hasEncryptionKeyConfigured(): boolean {
  const key = process.env.NEXT_PUBLIC_ENCRYPTION_KEY;
  return typeof key === 'string' && key.trim().length > 0;
}

/**
 * Whether IndexedDB / Zustand encrypted storage should encrypt at runtime.
 * Must be called from the browser (or inside async handlers), never at module top-level
 * during `next build` — there is no `window` in the build container, which would freeze `plain:` mode.
 */
export function isClientStorageEncryptionEnabled(): boolean {
  if (!hasEncryptionKeyConfigured()) {
    return false;
  }
  return isEncryptionAvailable();
}



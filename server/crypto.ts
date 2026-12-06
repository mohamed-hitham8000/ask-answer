/**
 * Cryptographic helpers: scrypt password/code hashing, HMAC-SHA256 session tokens,
 * AES-256-GCM encryption for admin-viewable return codes, and rate-limiting.
 */
import crypto from 'node:crypto';

// Pre-computed salted scrypt hash for initial admin bootstrap (no plaintext in source)
export const DEFAULT_ADMIN_USERNAME = process.env.ADMIN_USERNAME?.trim() || 'mohamed';
export const DEFAULT_ADMIN_PASSWORD_HASH =
  process.env.ADMIN_PASSWORD_HASH?.trim() ||
  'f6c020c3815446b3145b121589df454b:4525f44f957072d525315c928f42f909acf3469f3625d43ca8a6fe0bc4819bfa9a916e4db2645b3af6e78b9dd74cfdde4e48732cde470f69606a8a76feaa2b8e';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Excludes O/0/I/1 for clarity

export function generateSessionCode(): string {
  let code = '';
  for (let i = 0; i < 5; i += 1) {
    code += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  }
  return code;
}

export function generateReturnCode(): string {
  return crypto.randomInt(1000, 10000).toString();
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${crypto.randomBytes(10).toString('hex')}`;
}

export function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(secret: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(secret, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function deriveAesKey(signingKey: string): Buffer {
  return crypto.createHash('sha256').update(`aes:${signingKey}`).digest();
}

export function encryptForAdmin(plainText: string, signingKey: string): string {
  const key = deriveAesKey(signingKey);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptForAdmin(cipherText: string, signingKey: string): string {
  try {
    const parts = cipherText.split(':');
    if (parts.length !== 3) return '----';
    const [ivHex, tagHex, dataHex] = parts;
    const key = deriveAesKey(signingKey);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const plain = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
    return plain.toString('utf8');
  } catch {
    return '----';
  }
}

export interface SignedTokenPayload {
  role: 'player' | 'admin';
  sessionCode?: string;
  playerId?: string;
  username: string;
  jti: string;
  iat: number;
  exp: number;
}

export function signToken(payload: SignedTokenPayload, signingKey: string): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', signingKey).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyToken(token: string, signingKey: string): SignedTokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    if (!encoded || !sig) return null;
    const expectedSig = crypto.createHmac('sha256', signingKey).update(encoded).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SignedTokenPayload;
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

// Sliding-window / lockout rate limiter for wrong codes & login attempts
interface AttemptEntry {
  failures: number;
  lockedUntil: number;
  lastAttemptAt: number;
}

export class AttemptRateLimiter {
  private entries = new Map<string, AttemptEntry>();
  private maxAttempts: number;
  private lockDurationMs: number;

  constructor(maxAttempts = 5, lockDurationMs = 10 * 60 * 1000) {
    this.maxAttempts = maxAttempts;
    this.lockDurationMs = lockDurationMs;
  }

  check(key: string): { allowed: boolean; remainingAttempts: number; retryAfterSeconds: number } {
    const now = Date.now();
    const entry = this.entries.get(key);
    if (!entry) {
      return { allowed: true, remainingAttempts: this.maxAttempts, retryAfterSeconds: 0 };
    }
    if (entry.lockedUntil > now) {
      return {
        allowed: false,
        remainingAttempts: 0,
        retryAfterSeconds: Math.ceil((entry.lockedUntil - now) / 1000),
      };
    }
    // Reset expired lock
    if (entry.lockedUntil > 0 && entry.lockedUntil <= now) {
      this.entries.delete(key);
      return { allowed: true, remainingAttempts: this.maxAttempts, retryAfterSeconds: 0 };
    }
    return {
      allowed: true,
      remainingAttempts: Math.max(0, this.maxAttempts - entry.failures),
      retryAfterSeconds: 0,
    };
  }

  recordFailure(key: string): { locked: boolean; remainingAttempts: number; retryAfterSeconds: number } {
    const now = Date.now();
    const prev = this.entries.get(key);
    const failures = (prev && prev.lockedUntil <= now ? prev.failures : 0) + 1;
    if (failures >= this.maxAttempts) {
      const lockedUntil = now + this.lockDurationMs;
      this.entries.set(key, { failures, lockedUntil, lastAttemptAt: now });
      return {
        locked: true,
        remainingAttempts: 0,
        retryAfterSeconds: Math.ceil(this.lockDurationMs / 1000),
      };
    }
    this.entries.set(key, { failures, lockedUntil: 0, lastAttemptAt: now });
    return {
      locked: false,
      remainingAttempts: this.maxAttempts - failures,
      retryAfterSeconds: 0,
    };
  }

  clear(key: string): void {
    this.entries.delete(key);
  }
}

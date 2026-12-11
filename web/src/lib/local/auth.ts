/**
 * Local demo authentication.
 *
 * Credentials never leave the browser: passwords are PBKDF2-SHA-256 hashed and
 * stored in IndexedDB, and the session lives in localStorage. This is a demo
 * convenience, not production-grade account security (anyone with access to
 * the browser profile can inspect or reset local data).
 */
const ITERATIONS = 120_000;
const SESSION_KEY = 'souq_local_session';
const SESSION_DAYS = 30;

export const DEMO_PASSWORD = 'Souq!Demo2026';

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<string> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as unknown as BufferSource, iterations, hash: 'SHA-256' },
    material,
    256,
  );
  return toBase64(new Uint8Array(bits));
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await derive(password, salt, ITERATIONS);
  return `pbkdf2$${ITERATIONS}$${toBase64(salt)}$${hash}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iterationsRaw, saltRaw, expected] = stored.split('$');
  if (scheme !== 'pbkdf2' || !saltRaw || !expected) return false;
  const iterations = Number(iterationsRaw) || ITERATIONS;
  const actual = await derive(password, fromBase64(saltRaw), iterations);
  if (actual.length !== expected.length) return false;
  let mismatch = 0;
  for (let i = 0; i < actual.length; i++) mismatch |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return mismatch === 0;
}

export function passwordIssues(password: string): string[] {
  const issues: string[] = [];
  if (password.length < 8) issues.push('8 caractères minimum');
  if (!/[A-Za-z]/.test(password)) issues.push('au moins une lettre');
  if (!/\d/.test(password)) issues.push('au moins un chiffre');
  return issues;
}

export function randomToken(bytes = 24): string {
  return Array.from(randomBytes(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

interface LocalSession {
  token: string;
  userId: string;
  expiresAt: string;
}

export function readSession(): LocalSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as LocalSession;
    if (!session.userId || new Date(session.expiresAt).getTime() <= Date.now()) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function writeSession(input: { token: string; userId: string }): LocalSession {
  const session: LocalSession = {
    token: input.token,
    userId: input.userId,
    expiresAt: new Date(Date.now() + SESSION_DAYS * 86_400_000).toISOString(),
  };
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    /* private mode: the session stays valid for this tab only */
  }
  return session;
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

export function sha256(value: string): Promise<string> {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)).then((bits) => toBase64(new Uint8Array(bits)));
}

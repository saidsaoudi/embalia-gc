import crypto from 'node:crypto';
import type { Request } from 'express';
import type { BackofficeUser, UserRole } from '../types/order.ts';
import {
  getOrCreateSessionSecret,
  isSessionTokenRevoked,
  persistRevokedSessionToken,
} from './db.ts';

export const SESSION_COOKIE_NAME = 'embalia_session';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const SESSION_TTL_SECONDS = Math.floor(SESSION_TTL_MS / 1000);
let signingKey: Buffer | null = null;

export async function initializeAuth(): Promise<void> {
  const configured = process.env['SESSION_SECRET'];
  const secret =
    configured && configured.length >= 16
      ? configured
      : await getOrCreateSessionSecret();
  signingKey = crypto.createHash('sha256').update(secret).digest();
}

function getSigningKey(): Buffer {
  if (!signingKey) {
    throw new Error('Session authentication has not been initialized.');
  }
  return signingKey;
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string') {
    return proto.split(',')[0].trim() === 'https';
  }
  return false;
}

export function buildSessionCookieHeader(req: Request, token: string): string {
  const https = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${SESSION_TTL_SECONDS}`,
    https ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (https) attrs.push('Secure');
  return attrs.join('; ');
}

export function buildClearSessionCookieHeader(req: Request): string {
  const https = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    https ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (https) attrs.push('Secure');
  return attrs.join('; ');
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const actualBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function getEnvAdminPassword(): string {
  return (process.env['ADMIN_PASSWORD'] ?? '').trim();
}

export function verifyEnvAdminPassword(candidate: string): boolean {
  const expected = getEnvAdminPassword();
  if (!expected) return false;
  const expectedDigest = crypto.createHash('sha256').update(expected).digest();
  const actualDigest = crypto.createHash('sha256').update(candidate).digest();
  return crypto.timingSafeEqual(expectedDigest, actualDigest);
}

interface SessionPayload {
  uid: number;
  role: UserRole;
  jti: string;
  iat: number;
  exp: number;
}

export function signSessionToken(user: BackofficeUser): string {
  const now = Date.now();
  const payload: SessionPayload = {
    uid: user.id,
    role: user.role,
    jti: crypto.randomBytes(12).toString('hex'),
    iat: now,
    exp: now + SESSION_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSigningKey())
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${signature}`;
}

export async function verifySessionToken(
  token: string,
): Promise<{ uid: number; role: UserRole; jti: string; exp: number } | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, signatureB64] = parts;
  if (!payloadB64 || !signatureB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningKey())
    .update(payloadB64)
    .digest();
  const actualSig = Buffer.from(signatureB64, 'base64url');

  if (expectedSig.length !== actualSig.length) return null;
  if (!crypto.timingSafeEqual(expectedSig, actualSig)) return null;

  let parsed: SessionPayload;
  try {
    parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8'),
    ) as SessionPayload;
  } catch {
    return null;
  }

  if (
    typeof parsed.uid !== 'number' ||
    typeof parsed.exp !== 'number' ||
    typeof parsed.jti !== 'string'
  ) {
    return null;
  }
  if (parsed.exp <= Date.now()) return null;
  if (await isSessionTokenRevoked(parsed.jti)) return null;
  return {
    uid: parsed.uid,
    role: parsed.role,
    jti: parsed.jti,
    exp: parsed.exp,
  };
}

export async function revokeSessionToken(token: string): Promise<void> {
  const verified = await verifySessionToken(token);
  if (verified) {
    await persistRevokedSessionToken(verified.jti, verified.exp);
  }
}

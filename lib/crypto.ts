import argon2 from 'argon2';
import crypto from 'node:crypto';

export async function hashPassword(plainPassword: string): Promise<string> {
  return argon2.hash(plainPassword, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
}

export async function verifyPassword(hash: string, plainPassword: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plainPassword);
  } catch {
    return false;
  }
}

export function generateToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function signValue(value: string): string {
  const secret = process.env.AUTH_SECRET || 'otikon-dev-fallback-secret-do-not-use-in-prod';
  const sig = crypto.createHmac('sha256', secret).update(value).digest('hex');
  return `${value}.${sig}`;
}

export function verifySignedValue(signed: string): string | null {
  const dot = signed.lastIndexOf('.');
  if (dot <= 0) return null;
  const value = signed.slice(0, dot);
  const expected = signValue(value);
  const a = Buffer.from(signed);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return null;
  return crypto.timingSafeEqual(a, b) ? value : null;
}

export function hashAnalyticsKey(rawInput: string): string {
  const salt = process.env.ANALYTICS_SALT || process.env.AUTH_SECRET || 'otikon-analytics-salt';
  const dayBucket = new Date().toISOString().slice(0, 10);
  return crypto
    .createHmac('sha256', `${salt}:${dayBucket}`)
    .update(rawInput)
    .digest('hex')
    .slice(0, 32);
}

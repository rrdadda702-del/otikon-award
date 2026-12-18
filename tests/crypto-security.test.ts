import { describe, expect, it } from 'vitest';
import { hashAnalyticsKey, hashPassword, signValue, verifyPassword, verifySignedValue } from '@/lib/crypto';
import { parseMalThemeText } from '@/lib/mal';

describe('Security, Argon2id, and Helpers', () => {
  it('hashes and verifies passwords with Argon2id', async () => {
    const hash = await hashPassword('StrongPass2026!');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword(hash, 'StrongPass2026!')).toBe(true);
    expect(await verifyPassword(hash, 'WrongPassword')).toBe(false);
  });

  it('detects tampered signed cookies', () => {
    const signed = signValue('session-token-123');
    expect(verifySignedValue(signed)).toBe('session-token-123');
    expect(verifySignedValue(`${signed}x`)).toBeNull();
    expect(verifySignedValue('tampered.value')).toBeNull();
  });

  it('produces non-PII fixed-length analytics hashes', () => {
    const h1 = hashAnalyticsKey('192.168.1.1:UA');
    const h2 = hashAnalyticsKey('192.168.1.1:UA');
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(32);
    expect(h1).not.toContain('192.168');
  });

  it('parses MAL theme strings cleanly', () => {
    const parsed = parseMalThemeText('#1: "Idol" by YOASOBI (eps 1-11)');
    expect(parsed).toEqual({
      title: 'Idol',
      artist: 'YOASOBI',
      episodesNote: 'eps 1-11',
    });
  });
});

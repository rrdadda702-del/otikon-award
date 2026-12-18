import { describe, expect, it } from 'vitest';
import {
  hasPermission,
  hashPassword,
  hashToken,
  isAdminRole,
  verifyPassword,
} from '../lib/admin/auth';
import {
  getEligibilityDisplayStatus,
  normalizeEligibilityStatus,
} from '../lib/admin/eligibility';
import { buildMissingReport } from '../lib/admin/import';
import { resolveSafeBackupFile } from '../lib/admin/backup';
import { OTIKON_2026_DEFAULT_CATEGORIES } from '../lib/admin/awards';

describe('OTIKON Admin Security & RBAC', () => {
  it('hashes and verifies passwords with Argon2id', async () => {
    const hash = await hashPassword('StrongOtikonPass2026!');
    expect(hash).toContain('$argon2id$');
    expect(await verifyPassword(hash, 'StrongOtikonPass2026!')).toBe(true);
    expect(await verifyPassword(hash, 'WrongPass!')).toBe(false);
  });

  it('produces deterministic HMAC token hashes without exposing raw tokens', () => {
    const raw = 'a'.repeat(64);
    const hashed = hashToken(raw);
    expect(hashed).toHaveLength(64);
    expect(hashed).not.toBe(raw);
    expect(hashToken(raw)).toBe(hashed);
  });

  it('enforces role-based permissions between USER, ADMIN, and SUPER_ADMIN', () => {
    expect(isAdminRole('USER')).toBe(false);
    expect(isAdminRole('ADMIN')).toBe(true);
    expect(isAdminRole('SUPER_ADMIN')).toBe(true);

    expect(hasPermission('USER', 'dashboard:read')).toBe(false);
    expect(hasPermission('ADMIN', 'anime:write')).toBe(true);
    expect(hasPermission('ADMIN', 'eligibility:review')).toBe(true);
    expect(hasPermission('ADMIN', 'backups:restore')).toBe(false);
    expect(hasPermission('ADMIN', 'anime:bulk_delete')).toBe(false);
    expect(hasPermission('ADMIN', 'admins:manage')).toBe(false);

    expect(hasPermission('SUPER_ADMIN', 'backups:restore')).toBe(true);
    expect(hasPermission('SUPER_ADMIN', 'anime:bulk_delete')).toBe(true);
    expect(hasPermission('SUPER_ADMIN', 'admins:manage')).toBe(true);
    expect(hasPermission('SUPER_ADMIN', 'results:publish')).toBe(true);
  });
});

describe('Eligibility Normalization & Mapping', () => {
  it('normalizes APPROVED/REJECTED and preserves existing EligibilityStatus values', () => {
    expect(normalizeEligibilityStatus('APPROVED')).toBe('ELIGIBLE');
    expect(normalizeEligibilityStatus('ELIGIBLE')).toBe('ELIGIBLE');
    expect(normalizeEligibilityStatus('REJECTED')).toBe('INELIGIBLE');
    expect(normalizeEligibilityStatus('INELIGIBLE')).toBe('INELIGIBLE');
    expect(normalizeEligibilityStatus('NEEDS_REVIEW')).toBe('NEEDS_REVIEW');
    expect(normalizeEligibilityStatus('PROVISIONAL')).toBe('PROVISIONAL');
    expect(normalizeEligibilityStatus('DELAYED')).toBe('DELAYED');
  });

  it('maps database statuses back to clear display labels', () => {
    expect(getEligibilityDisplayStatus('ELIGIBLE')).toBe('APPROVED');
    expect(getEligibilityDisplayStatus('INELIGIBLE')).toBe('REJECTED');
    expect(getEligibilityDisplayStatus('NEEDS_REVIEW')).toBe('NEEDS_REVIEW');
    expect(getEligibilityDisplayStatus(null)).toBe('NEEDS_REVIEW');
  });
});

describe('Import Missing-Data Report & Backup Path Safety', () => {
  it('computes missing fields accurately', () => {
    const report = buildMissingReport([
      {
        id: 1,
        title: { english: null, romaji: 'Show A', native: null },
        description: null,
        format: null,
        seasonYear: null,
        genres: [],
        coverImage: {},
      },
      {
        id: 2,
        title: { english: 'Show B', romaji: 'Show B', native: 'B' },
        description: 'Synopsis',
        format: 'TV',
        seasonYear: 2026,
        genres: ['Action'],
        coverImage: { large: 'https://s4.anilist.co/cover.jpg' },
      },
    ]);
    expect(report).toEqual({
      title: 0,
      coverImage: 1,
      format: 1,
      releaseYear: 1,
      genres: 1,
      synopsis: 1,
    });
  });

  it('blocks path traversal in backup filenames', () => {
    expect(() => resolveSafeBackupFile('../.env')).toThrow();
    expect(() => resolveSafeBackupFile('subdir/backup.json')).toThrow();
    const safe = resolveSafeBackupFile('otikon-backup-2026.json');
    expect(safe.endsWith('otikon-backup-2026.json')).toBe(true);
    expect(safe).not.toContain('public');
  });

  it('defines all 57 OTIKON 2026 categories', () => {
    expect(OTIKON_2026_DEFAULT_CATEGORIES).toHaveLength(57);
  });
});

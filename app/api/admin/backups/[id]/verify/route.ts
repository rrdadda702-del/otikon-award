import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/admin/auth';
import { extractRequestMeta } from '@/lib/admin/audit';
import { verifyDatabaseBackup } from '@/lib/admin/backup';

export const runtime = 'nodejs';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApi('backups:read');
  if (guard.errorResponse) return guard.errorResponse;

  const { id } = await context.params;
  const { ipAddress, userAgent } = extractRequestMeta(request);

  try {
    const result = await verifyDatabaseBackup({
      backupId: id,
      adminId: guard.auth.user.id,
      ipAddress,
      userAgent,
    });
    return NextResponse.json({
      verified: true,
      backup: result.backup,
    });
  } catch (error) {
    return NextResponse.json(
      { verified: false, error: error instanceof Error ? error.message : 'Verification failed.' },
      { status: 400 }
    );
  }
}

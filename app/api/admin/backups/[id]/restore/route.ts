import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminApi, verifyPassword } from '@/lib/admin/auth';
import { extractRequestMeta } from '@/lib/admin/audit';
import { restoreDatabaseBackup } from '@/lib/admin/backup';
import { backupRestoreSchema } from '@/lib/admin/validation';

export const runtime = 'nodejs';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApi('backups:restore');
  if (guard.errorResponse) return guard.errorResponse;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = backupRestoreSchema.safeParse({ ...body, backupId: id });
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Explicit confirmation text and your Super Admin password are required.' },
      { status: 400 }
    );
  }

  const expectedCode = `RESTORE ${id.slice(0, 8).toUpperCase()}`;
  if (parsed.data.confirmationText.toUpperCase() !== expectedCode) {
    return NextResponse.json(
      { error: `Invalid confirmation phrase. Type "${expectedCode}" to confirm restoration.` },
      { status: 400 }
    );
  }

  const adminUser = await prisma.user.findUnique({
    where: { id: guard.auth.user.id },
    select: { passwordHash: true },
  });
  if (!adminUser || !(await verifyPassword(adminUser.passwordHash, parsed.data.password))) {
    return NextResponse.json(
      { error: 'Password verification failed. Restoration aborted.' },
      { status: 403 }
    );
  }

  const { ipAddress, userAgent } = extractRequestMeta(request);
  try {
    const result = await restoreDatabaseBackup({
      backupId: id,
      adminId: guard.auth.user.id,
      ipAddress,
      userAgent,
    });
    return NextResponse.json({
      restored: true,
      backup: result.restored,
      preRestoreBackup: result.preRestoreBackup,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Database restoration failed.' },
      { status: 400 }
    );
  }
}

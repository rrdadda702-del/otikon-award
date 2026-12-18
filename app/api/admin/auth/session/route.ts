import { NextResponse } from 'next/server';
import { getAdminSession, hasPermission } from '@/lib/admin/auth';

export const runtime = 'nodejs';

export async function GET() {
  const auth = await getAdminSession();
  if (!auth) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({
    authenticated: true,
    user: auth.user,
    permissions: {
      canBulkDeleteAnime: hasPermission(auth.user.role, 'anime:bulk_delete'),
      canPublishResults: hasPermission(auth.user.role, 'results:publish'),
      canRestoreBackups: hasPermission(auth.user.role, 'backups:restore'),
      canScheduleBackups: hasPermission(auth.user.role, 'backups:schedule'),
      canManageAdmins: hasPermission(auth.user.role, 'admins:manage'),
    },
  });
}

import '../admin.css';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/admin/auth';
import AdminLoginClient from '@/components/admin/AdminLoginClient';

export const dynamic = 'force-dynamic';

export default async function AdminLoginPage() {
  const session = await getAdminSession();
  if (session) {
    redirect('/admin');
  }

  const adminCount = await prisma.user.count({
    where: {
      deletedAt: null,
      role: { in: ['ADMIN', 'SUPER_ADMIN'] },
    },
  });

  return <AdminLoginClient hasAdmins={adminCount > 0} />;
}

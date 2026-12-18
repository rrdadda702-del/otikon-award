import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminUser } from '@/lib/auth';

export const runtime = 'nodejs';

export async function GET() {
  const auth = await requireAdminUser();
  if (auth.error) return auth.error;

  const jobs = await prisma.importJob.findMany({
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  return NextResponse.json({ jobs });
}

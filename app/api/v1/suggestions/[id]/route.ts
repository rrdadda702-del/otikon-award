import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuthenticatedUser } from '@/lib/auth';
import { verifyCsrfOrigin } from '@/lib/csrf';

export const runtime = 'nodejs';

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const csrfError = verifyCsrfOrigin(request);
  if (csrfError) return csrfError;

  const auth = await requireAuthenticatedUser();
  if (auth.error) return auth.error;

  const { id } = await params;
  const suggestion = await prisma.nominationSuggestion.findUnique({ where: { id } });
  if (!suggestion || suggestion.userId !== auth.user.id) {
    return NextResponse.json({ error: 'Suggestion not found' }, { status: 404 });
  }
  if (suggestion.status !== 'PENDING') {
    return NextResponse.json({ error: 'Only pending suggestions can be withdrawn.' }, { status: 400 });
  }

  await prisma.nominationSuggestion.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

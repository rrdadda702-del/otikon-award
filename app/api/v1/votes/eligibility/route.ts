import { NextResponse } from 'next/server';
import { getSessionUser, getVotingStatus } from '@/lib/auth';

export const runtime = 'nodejs';

export async function GET() {
  const [user, status] = await Promise.all([getSessionUser(), getVotingStatus()]);

  const canVote =
    Boolean(user) &&
    Boolean(user?.emailVerifiedAt) &&
    !user?.suspendedAt &&
    status.isOpen;

  let reason: string | null = null;
  if (!user) reason = 'Login required to vote.';
  else if (!user.emailVerifiedAt) reason = 'Email verification is required before voting.';
  else if (status.isAfterDeadline) reason = 'Voting closed at the January 25, 2027 11:59 PM IST deadline.';
  else if (status.isManuallyClosed) reason = 'Voting is currently closed by an administrator.';
  else if (status.isBeforeOpen) reason = 'Voting has not opened yet.';

  return NextResponse.json({
    canVote,
    reason,
    authenticated: Boolean(user),
    emailVerified: Boolean(user?.emailVerifiedAt),
    votingWindow: {
      isOpen: status.isOpen,
      opensAt: status.edition.votingOpensAt,
      closesAt: status.edition.votingClosesAt,
      isManuallyClosed: status.isManuallyClosed,
      isAfterDeadline: status.isAfterDeadline,
    },
  });
}

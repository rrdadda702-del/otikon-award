'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/primitives';

const adminNav = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/analytics', label: 'Analytics & Charts' },
  { href: '/admin/users', label: 'Users' },
  { href: '/admin/anime', label: 'Anime Database' },
  { href: '/admin/eligibility', label: 'Eligibility Review' },
  { href: '/admin/characters', label: 'Characters' },
  { href: '/admin/voice-actors', label: 'Voice Actors' },
  { href: '/admin/music', label: 'Music Tracks' },
  { href: '/admin/studios', label: 'Studios & Staff' },
  { href: '/admin/suggestions', label: 'Suggestions' },
  { href: '/admin/nominations', label: 'Nominations' },
  { href: '/admin/voting', label: 'Voting Control' },
  { href: '/admin/results', label: 'Results & Publish' },
  { href: '/admin/import', label: 'Import Jobs' },
  { href: '/admin/verification', label: 'Data Verification' },
  { href: '/admin/audit-logs', label: 'Audit Logs & Backup' },
  { href: '/admin/settings', label: 'Categories & Settings' },
];

export default function AdminShell({
  username,
  role,
  children,
}: {
  username: string;
  role: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-8 grid lg:grid-cols-[240px_1fr] gap-8 items-start">
      <aside className="bg-[#111116] border border-[#28262b] rounded-sm p-4 space-y-4 lg:sticky lg:top-24">
        <div className="pb-3 border-b border-white/10 space-y-1">
          <div className="text-[10px] tracking-[0.22em] text-[#d8b76a] font-semibold uppercase">
            ADMIN CONSOLE
          </div>
          <div className="text-sm font-semibold">{username}</div>
          <Badge tone="gold">{role}</Badge>
        </div>

        <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0">
          {adminNav.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'px-3 py-2 text-xs rounded-sm whitespace-nowrap transition-colors',
                  active
                    ? 'bg-[#d8b76a]/15 text-[#d8b76a] border border-[#d8b76a]/40 font-semibold'
                    : 'text-[#c5c0ba] hover:bg-white/5'
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="min-w-0 space-y-8">{children}</div>
    </div>
  );
}

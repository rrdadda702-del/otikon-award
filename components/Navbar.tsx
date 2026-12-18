'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, X, Shield, User, LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';

type SessionUser = {
  id: string;
  username: string;
  role: 'USER' | 'ADMIN' | 'SUPER_ADMIN';
  emailVerified: boolean;
} | null;

const navLinks = [
  { href: '/', label: 'Home' },
  { href: '/anime', label: 'Anime' },
  { href: '/characters', label: 'Characters' },
  { href: '/music', label: 'Music' },
  { href: '/studios', label: 'Studios' },
  { href: '/awards', label: 'Awards' },
  { href: '/vote', label: 'Vote' },
  { href: '/winners', label: 'Winners' },
  { href: '/statistics', label: 'Statistics' },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    fetch('/api/v1/auth/session')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setUser(d?.authenticated ? d.user : null))
      .catch(() => {});
  }, [pathname]);

  async function handleLogout() {
    await fetch('/api/v1/auth/logout', { method: 'POST' });
    setUser(null);
    setOpen(false);
    router.push('/');
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#09090d]/95 backdrop-blur-md">
      <div className="max-w-[1440px] mx-auto px-4 lg:px-8 h-18 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3 shrink-0">
          <span className="w-9 h-9 rounded-full border border-[#d8b76a] text-[#d8b76a] grid place-items-center font-serif text-xl">
            O
          </span>
          <span className="leading-tight">
            <span className="text-sm font-semibold tracking-[0.18em] block">
              OTIKON <strong className="text-[#d8b76a]">AWARD</strong>
            </span>
            <small className="block text-[9px] tracking-[0.26em] text-[#8c878a]">2026 EDITION</small>
          </span>
        </Link>

        <nav className="hidden xl:flex items-center gap-6 text-[13px] text-[#c5c0ba]">
          {navLinks.map((link) => {
            const active = link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'hover:text-[#d8b76a] transition-colors py-1',
                  active && 'text-[#d8b76a] font-semibold border-b border-[#d8b76a]'
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-3 shrink-0">
          {user ? (
            <>
              {(user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[#d8b76a]/50 text-[#d8b76a] hover:bg-[#d8b76a]/10 rounded-sm"
                >
                  <Shield className="w-3.5 h-3.5" /> Admin
                </Link>
              )}
              <Link
                href="/profile"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-sm text-[#f4f0e8]"
              >
                <User className="w-3.5 h-3.5 text-[#d8b76a]" /> {user.username}
              </Link>
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#a19da0] hover:text-white cursor-pointer"
                title="Log out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="text-xs text-[#c5c0ba] hover:text-[#d8b76a] px-2 py-1.5">
                Login
              </Link>
              <Link
                href="/register"
                className="px-4 py-2 bg-[#d8b76a] text-[#17130c] font-semibold text-xs tracking-wide hover:bg-[#efd28c] transition-colors rounded-sm"
              >
                Register
              </Link>
            </>
          )}
        </div>

        <button
          onClick={() => setOpen((v) => !v)}
          className="xl:hidden p-2 text-[#f4f0e8] hover:text-[#d8b76a] cursor-pointer"
          aria-label="Toggle navigation menu"
        >
          {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {open && (
        <div className="xl:hidden border-t border-white/10 bg-[#0d0d12] px-5 py-4 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className={cn(
                  'px-3 py-2 text-xs rounded-sm border border-white/5 hover:border-[#d8b76a]/40',
                  pathname === link.href ? 'text-[#d8b76a] bg-[#d8b76a]/10' : 'text-[#d4cfc8]'
                )}
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/suggestions"
              onClick={() => setOpen(false)}
              className="px-3 py-2 text-xs rounded-sm border border-white/5 text-[#d4cfc8] hover:border-[#d8b76a]/40"
            >
              Suggestions
            </Link>
          </div>
          <div className="pt-3 border-t border-white/10 flex flex-wrap gap-2">
            {user ? (
              <>
                <Link
                  href="/profile"
                  onClick={() => setOpen(false)}
                  className="px-3 py-2 text-xs bg-white/5 border border-white/10 rounded-sm"
                >
                  Profile ({user.username})
                </Link>
                {(user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') && (
                  <Link
                    href="/admin"
                    onClick={() => setOpen(false)}
                    className="px-3 py-2 text-xs border border-[#d8b76a]/50 text-[#d8b76a] rounded-sm"
                  >
                    Admin Dashboard
                  </Link>
                )}
                <button
                  onClick={handleLogout}
                  className="px-3 py-2 text-xs text-red-300 border border-red-900/50 rounded-sm"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="px-4 py-2 text-xs border border-white/15 rounded-sm"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  onClick={() => setOpen(false)}
                  className="px-4 py-2 text-xs bg-[#d8b76a] text-[#17130c] font-semibold rounded-sm"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

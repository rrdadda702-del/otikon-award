'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Navbar from '@/components/Navbar';
import AnalyticsTracker from '@/components/AnalyticsTracker';

export default function LayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith('/admin');

  if (isAdmin) {
    return <>{children}</>;
  }

  return (
    <>
      <Navbar />
      <AnalyticsTracker />
      <main className="min-h-[calc(100vh-180px)]">{children}</main>
      <footer className="border-t border-white/10 mt-16 py-8 px-6 lg:px-12 text-xs text-[#8c878a]">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <span>OTIKON AWARD © 2026 · Public Anime Awards &amp; Database · Images belong to their respective owners.</span>
          <div className="flex flex-wrap gap-5">
            <Link href="/about" className="hover:text-[#d8b76a]">About</Link>
            <Link href="/awards" className="hover:text-[#d8b76a]">Categories</Link>
            <Link href="/vote" className="hover:text-[#d8b76a]">Vote</Link>
            <Link href="/winners" className="hover:text-[#d8b76a]">Winners</Link>
            <Link href="/privacy" className="hover:text-[#d8b76a]">Privacy</Link>
            <Link href="/terms" className="hover:text-[#d8b76a]">Terms</Link>
            <Link href="/admin" className="hover:text-[#d8b76a]">Admin</Link>
          </div>
        </div>
      </footer>
    </>
  );
}

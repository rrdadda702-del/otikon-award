import type { Metadata } from 'next';
import './globals.css';
import './admin/admin.css';
import LayoutShell from '@/components/LayoutShell';

export const metadata: Metadata = {
  title: 'OTIKON AWARD 2026',
  description: 'Discover anime. Celebrate the best. Vote for legends.',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <LayoutShell>{children}</LayoutShell>
      </body>
    </html>
  );
}

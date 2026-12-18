'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  Award,
  Bell,
  ChevronLeft,
  ChevronRight,
  DatabaseBackup,
  DownloadCloud,
  Film,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  Users,
  Vote,
  X,
} from 'lucide-react';

export interface AdminShellUser {
  id: string;
  username: string;
  email: string;
  role: 'USER' | 'ADMIN' | 'SUPER_ADMIN';
  displayName: string | null;
}

interface NotificationItem {
  id: string;
  severity: 'info' | 'warning' | 'error';
  title: string;
  detail: string;
  href: string;
}

const NAV_ITEMS = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, group: 'Overview' },
  { href: '/admin/analytics', label: 'Analytics & Charts', icon: Activity, group: 'Overview' },
  { href: '/admin/anime', label: 'Anime Catalogue', icon: Film, group: 'Catalogue' },
  { href: '/admin/eligibility', label: 'Eligibility Review', icon: ShieldCheck, group: 'Catalogue' },
  { href: '/admin/characters', label: 'Characters', icon: Users, group: 'Catalogue' },
  { href: '/admin/voice-actors', label: 'Voice Actors', icon: Users, group: 'Catalogue' },
  { href: '/admin/music', label: 'Music Tracks', icon: Film, group: 'Catalogue' },
  { href: '/admin/studios', label: 'Studios & Staff', icon: Film, group: 'Catalogue' },
  { href: '/admin/awards', label: 'Awards & Nominees', icon: Award, group: 'Awards' },
  { href: '/admin/nominations', label: 'Ballot Nominations', icon: Award, group: 'Awards' },
  { href: '/admin/suggestions', label: 'Suggestions', icon: Award, group: 'Awards' },
  { href: '/admin/voting', label: 'Voting Management', icon: Vote, group: 'Awards' },
  { href: '/admin/results', label: 'Results & Publish', icon: Award, group: 'Awards' },
  { href: '/admin/import', label: 'Import Centre', icon: DownloadCloud, group: 'Operations' },
  { href: '/admin/verification', label: 'Data Verification', icon: ShieldCheck, group: 'Operations' },
  { href: '/admin/logs', label: 'Activity Logs', icon: Activity, group: 'Operations' },
  { href: '/admin/backups', label: 'Backups & Recovery', icon: DatabaseBackup, group: 'Operations' },
  { href: '/admin/users', label: 'Public Users', icon: Users, group: 'Security' },
  { href: '/admin/settings', label: 'Site Settings', icon: ShieldCheck, group: 'Security' },
  { href: '/admin/team', label: 'Admin Team', icon: Users, group: 'Security', superAdminOnly: true },
];

const BREADCRUMB_TITLES: Record<string, string> = {
  '/admin': 'Dashboard',
  '/admin/analytics': 'Analytics & Charts',
  '/admin/anime': 'Anime Management',
  '/admin/eligibility': 'Eligibility Management',
  '/admin/characters': 'Characters',
  '/admin/voice-actors': 'Voice Actors',
  '/admin/music': 'Music Tracks',
  '/admin/studios': 'Studios & Staff',
  '/admin/awards': 'Awards & Nominations',
  '/admin/nominations': 'Ballot Nominations',
  '/admin/suggestions': 'Community Suggestions',
  '/admin/voting': 'Voting Management',
  '/admin/results': 'Results & Publication',
  '/admin/import': 'Import Centre',
  '/admin/verification': 'Data Verification',
  '/admin/logs': 'Admin Activity Logs',
  '/admin/backups': 'Database Backups & Recovery',
  '/admin/users': 'User Accounts',
  '/admin/settings': 'Categories & Settings',
  '/admin/team': 'Administrator Accounts',
};

export default function AdminShell({
  user,
  children,
}: {
  user: AdminShellUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
    setNotificationsOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/notifications')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.items) setNotifications(data.items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  function handleQuickSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    router.push(`/admin/anime?search=${encodeURIComponent(q)}`);
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch('/api/admin/auth/logout', { method: 'POST' });
    } finally {
      router.push('/admin/login');
      router.refresh();
    }
  }

  const pageTitle = BREADCRUMB_TITLES[pathname || '/admin'] || 'Administration';
  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.superAdminOnly || user.role === 'SUPER_ADMIN'
  );

  const groups = ['Overview', 'Catalogue', 'Awards', 'Operations', 'Security'];

  return (
    <div className="admin-root">
      <div
        className={`admin-mobile-overlay ${mobileOpen ? 'open' : ''}`}
        onClick={() => setMobileOpen(false)}
      />

      <aside
        className={`admin-sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}
      >
        <div className="admin-sidebar-header">
          <Link href="/admin" className="admin-brand">
            <span className="admin-brand-mark">O</span>
            <div className="admin-brand-text">
              <strong>
                OTIKON <b>ADMIN</b>
              </strong>
              <span>2026 CONSOLE</span>
            </div>
          </Link>
          <button
            type="button"
            className="admin-collapse-btn"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>
        </div>

        <nav className="admin-nav" aria-label="Admin navigation">
          {groups.map((groupName) => {
            const items = visibleNav.filter((i) => i.group === groupName);
            if (items.length === 0) return null;
            return (
              <div key={groupName}>
                <div className="admin-nav-section">{groupName}</div>
                {items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === '/admin'
                      ? pathname === '/admin'
                      : pathname?.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`admin-nav-link ${active ? 'active' : ''}`}
                      title={item.label}
                    >
                      <Icon size={17} />
                      <span className="admin-nav-label">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="admin-sidebar-footer">
          <Link href="/" className="admin-nav-link" title="View Public Site">
            <Film size={16} />
            <span className="admin-nav-label">Public Website ↗</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="admin-nav-link"
            style={{ background: 'transparent', cursor: 'pointer', textAlign: 'left', width: '100%' }}
            title="Sign out"
          >
            <LogOut size={16} />
            <span className="admin-nav-label">{loggingOut ? 'Signing out…' : 'Sign out'}</span>
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="admin-mobile-menu-btn"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <div className="admin-breadcrumbs">
              <Link href="/admin">OTIKON 2026</Link>
              <span>/</span>
              <b>{pageTitle}</b>
            </div>
          </div>

          <div className="admin-topbar-right">
            <form className="admin-quick-search" onSubmit={handleQuickSearch}>
              <Search size={14} />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search anime, AniList or MAL ID…"
                aria-label="Quick search anime"
              />
            </form>

            <div className="admin-dropdown-wrap">
              <button
                type="button"
                className="admin-icon-btn"
                onClick={() => {
                  setNotificationsOpen((v) => !v);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
              >
                <Bell size={16} />
                {notifications.length > 0 && (
                  <span className="admin-badge-dot">{notifications.length}</span>
                )}
              </button>

              {notificationsOpen && (
                <div className="admin-dropdown">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <strong style={{ fontSize: 12 }}>System Notifications</strong>
                    <span className="muted">{notifications.length} active</span>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="muted" style={{ margin: '8px 0' }}>
                      All systems clear. No pending alerts.
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {notifications.map((n) => (
                        <Link
                          key={n.id}
                          href={n.href}
                          style={{
                            padding: 10,
                            borderRadius: 8,
                            border: '1px solid #2b2930',
                            background: '#0d0d12',
                            display: 'block',
                          }}
                        >
                          <div style={{ fontSize: 12, fontWeight: 600, color: '#d8b76a' }}>
                            {n.title}
                          </div>
                          <div style={{ fontSize: 11, color: '#a19da0', marginTop: 3 }}>
                            {n.detail}
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="admin-dropdown-wrap">
              <button
                type="button"
                className="admin-profile-btn"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotificationsOpen(false);
                }}
              >
                <span>{user.displayName || user.username}</span>
                <span className="admin-role-pill">
                  {user.role === 'SUPER_ADMIN' ? 'Super Admin' : 'Admin'}
                </span>
              </button>

              {profileOpen && (
                <div className="admin-dropdown" style={{ width: 240 }}>
                  <div style={{ paddingBottom: 10, borderBottom: '1px solid #2b2930', marginBottom: 10 }}>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{user.username}</div>
                    <div style={{ fontSize: 11, color: '#9b969c' }}>{user.email}</div>
                    <div style={{ marginTop: 6 }}>
                      <span className="admin-role-pill">{user.role}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <Link href="/admin/logs" className="admin-btn admin-btn-outline admin-btn-sm">
                      View My Activity
                    </Link>
                    {user.role === 'SUPER_ADMIN' && (
                      <Link href="/admin/team" className="admin-btn admin-btn-outline admin-btn-sm">
                        Manage Admin Team
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={handleLogout}
                      disabled={loggingOut}
                      className="admin-btn admin-btn-danger admin-btn-sm"
                    >
                      {loggingOut ? 'Signing out…' : 'Sign out'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}

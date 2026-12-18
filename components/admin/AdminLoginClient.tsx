'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock, Shield } from 'lucide-react';

export default function AdminLoginClient({ hasAdmins }: { hasAdmins: boolean }) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed.');
        return;
      }
      router.push('/admin');
      router.refresh();
    } catch {
      setError('Unable to reach authentication server.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="admin-login-shell">
      <div className="admin-login-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
          <span className="admin-brand-mark">O</span>
          <div>
            <div className="eyebrow">OTIKON 2026 · RESTRICTED</div>
            <h1
              style={{
                fontFamily: "'Playfair Display', Georgia, serif",
                fontSize: 28,
                margin: '4px 0 0',
              }}
            >
              Admin <em style={{ color: '#d8b76a' }}>Console</em>
            </h1>
          </div>
        </div>

        <p style={{ color: '#a19da0', fontSize: 13, lineHeight: 1.7, marginBottom: 22 }}>
          Sign in with your OTIKON Administrator or Super Administrator credentials. All sessions
          and actions are audited.
        </p>

        {!hasAdmins && (
          <div className="admin-alert admin-alert-info" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
            <strong>No administrator accounts exist yet</strong>
            <span style={{ fontSize: 12 }}>
              For security, no default credentials are created. Provision your first Super Admin via CLI:
            </span>
            <code
              style={{
                fontSize: 11,
                background: '#09090d',
                padding: '8px 10px',
                borderRadius: 6,
                width: '100%',
                overflowX: 'auto',
                color: '#d8b76a',
              }}
            >
              npm run admin:create -- --email=&quot;...&quot; --username=&quot;...&quot; --password=&quot;...&quot;
            </code>
          </div>
        )}

        {error && (
          <div className="admin-alert admin-alert-error" role="alert">
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="admin-field">
            <label htmlFor="admin-identifier">Username or Email</label>
            <input
              id="admin-identifier"
              className="admin-input"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              autoComplete="username"
              required
              placeholder="admin@yourdomain.com"
            />
          </div>

          <div className="admin-field">
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              type="password"
              className="admin-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              placeholder="••••••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="admin-btn admin-btn-gold"
            style={{ marginTop: 8, padding: '12px 18px' }}
          >
            <Lock size={15} />
            {loading ? 'Verifying credentials…' : 'Sign in to Admin Console'}
          </button>
        </form>

        <div
          style={{
            marginTop: 22,
            paddingTop: 16,
            borderTop: '1px solid #28262b',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 12,
            color: '#8f8a90',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Shield size={13} color="#d8b76a" /> Argon2id + HttpOnly Session
          </span>
          <Link href="/" style={{ color: '#d8b76a' }}>
            ← Back to site
          </Link>
        </div>
      </div>
    </div>
  );
}

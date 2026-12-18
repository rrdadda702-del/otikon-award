'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, Card, Input } from '@/components/ui/primitives';

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [resendMsg, setResendMsg] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setUnverifiedEmail('');
    setResendMsg('');

    const res = await fetch('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error || 'Login failed.');
      if (data.code === 'EMAIL_NOT_VERIFIED' && data.email) {
        setUnverifiedEmail(data.email);
      }
      return;
    }

    if (data.user?.role === 'ADMIN' || data.user?.role === 'SUPER_ADMIN') {
      router.push('/admin');
    } else {
      router.push('/vote');
    }
    router.refresh();
  }

  async function resendVerification() {
    if (!unverifiedEmail) return;
    const res = await fetch('/api/v1/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resend: true, email: unverifiedEmail }),
    });
    const data = await res.json();
    setResendMsg(data.message || 'Verification email sent.');
  }

  return (
    <section className="max-w-md mx-auto px-6 py-14 space-y-6">
      <div>
        <div className="text-[10px] tracking-[0.26em] text-[#d8b76a] font-semibold uppercase mb-2">WELCOME BACK</div>
        <h1 className="font-display text-4xl font-semibold">
          Log <em className="text-[#d8b76a] italic font-medium">in</em>
        </h1>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[#a19da0] mb-1.5">
              Username or Email
            </label>
            <Input
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="username or email@example.com"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[#a19da0] mb-1.5">Password</label>
            <Input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}
          {unverifiedEmail && (
            <div className="text-xs space-y-1">
              <button type="button" onClick={resendVerification} className="text-[#d8b76a] underline cursor-pointer">
                Resend verification email
              </button>
              {resendMsg && <p className="text-emerald-400">{resendMsg}</p>}
            </div>
          )}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Signing in...' : 'Log In'}
          </Button>
        </form>
      </Card>

      <div className="flex items-center justify-between text-xs text-[#a19da0]">
        <Link href="/forgot-password" className="hover:text-[#d8b76a]">
          Forgot password?
        </Link>
        <Link href="/register" className="text-[#d8b76a] hover:underline">
          Create an account →
        </Link>
      </div>
    </section>
  );
}

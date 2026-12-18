'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button, Card, Input } from '@/components/ui/primitives';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [devToken, setDevToken] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch('/api/v1/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    setLoading(false);
    setMessage(data.message || 'Check your inbox.');
    if (data.devResetToken) setDevToken(data.devResetToken);
  }

  return (
    <section className="max-w-md mx-auto px-6 py-14 space-y-6">
      <div>
        <div className="text-[10px] tracking-[0.26em] text-[#d8b76a] font-semibold uppercase mb-2">
          PASSWORD RECOVERY
        </div>
        <h1 className="font-display text-4xl font-semibold">Forgot password</h1>
      </div>

      <Card className="p-6 space-y-4">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[#a19da0] mb-1.5">Email Address</label>
            <Input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Sending...' : 'Send Reset Link'}
          </Button>
        </form>
        {message && <p className="text-xs text-emerald-300">{message}</p>}
        {devToken && (
          <Link href={`/reset-password?token=${devToken}`} className="block text-xs text-[#d8b76a] underline">
            Dev reset link →
          </Link>
        )}
      </Card>
    </section>
  );
}

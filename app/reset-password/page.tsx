'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Button, Card, Input } from '@/components/ui/primitives';

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    const res = await fetch('/api/v1/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password, confirmPassword }),
    });
    const data = await res.json();
    if (!res.ok) setError(data.error || 'Reset failed.');
    else setMessage(data.message);
  }

  return (
    <section className="max-w-md mx-auto px-6 py-14 space-y-6">
      <h1 className="font-display text-4xl font-semibold">Reset password</h1>
      <Card className="p-6 space-y-4">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[#a19da0] mb-1.5">Reset Token</label>
            <Input required value={token} onChange={(e) => setToken(e.target.value)} />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[#a19da0] mb-1.5">New Password</label>
            <Input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[#a19da0] mb-1.5">Confirm Password</label>
            <Input required type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
          </div>
          {error && <p className="text-xs text-red-400">{error}</p>}
          {message && (
            <div className="space-y-2">
              <p className="text-xs text-emerald-300">{message}</p>
              <Link href="/login" className="text-xs text-[#d8b76a] underline">
                Log in →
              </Link>
            </div>
          )}
          <Button type="submit" className="w-full">
            Update Password
          </Button>
        </form>
      </Card>
    </section>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-[#a19da0]">Loading...</div>}>
      <ResetPasswordInner />
    </Suspense>
  );
}

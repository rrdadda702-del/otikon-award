'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Button, Card, Input } from '@/components/ui/primitives';

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const initialToken = searchParams.get('token') || '';
  const [token, setToken] = useState(initialToken);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  async function verify(tok: string) {
    if (!tok.trim()) return;
    setStatus('loading');
    const res = await fetch('/api/v1/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: tok.trim() }),
    });
    const data = await res.json();
    if (res.ok) {
      setStatus('success');
      setMessage(data.message);
    } else {
      setStatus('error');
      setMessage(data.error || 'Verification failed.');
    }
  }

  useEffect(() => {
    if (initialToken) verify(initialToken);
  }, [initialToken]);

  return (
    <section className="max-w-md mx-auto px-6 py-14 space-y-6">
      <div>
        <div className="text-[10px] tracking-[0.26em] text-[#d8b76a] font-semibold uppercase mb-2">
          ACCOUNT ACTIVATION
        </div>
        <h1 className="font-display text-4xl font-semibold">
          Email <em className="text-[#d8b76a] italic font-medium">verification</em>
        </h1>
      </div>

      <Card className="p-6 space-y-4">
        {status === 'loading' && <p className="text-xs text-[#a19da0]">Verifying your token...</p>}
        {status === 'success' && (
          <div className="space-y-3">
            <p className="text-sm text-emerald-300">{message}</p>
            <Link href="/login" className="inline-block px-4 py-2 bg-[#d8b76a] text-[#17130c] text-xs font-semibold rounded-sm">
              Log In Now →
            </Link>
          </div>
        )}
        {status === 'error' && <p className="text-xs text-red-400">{message}</p>}

        {status !== 'success' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              verify(token);
            }}
            className="space-y-3"
          >
            <label className="block text-[10px] uppercase tracking-wider text-[#a19da0]">Verification Token</label>
            <Input value={token} onChange={(e) => setToken(e.target.value)} placeholder="Paste token from email..." />
            <Button type="submit" className="w-full" disabled={!token.trim()}>
              Verify Email
            </Button>
          </form>
        )}
      </Card>
    </section>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-[#a19da0]">Loading...</div>}>
      <VerifyEmailInner />
    </Suspense>
  );
}

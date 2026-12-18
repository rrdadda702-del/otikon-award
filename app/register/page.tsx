'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button, Card, Input } from '@/components/ui/primitives';

export default function RegisterPage() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ message: string; devVerifyUrl?: string; devVerificationToken?: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult(null);

    const res = await fetch('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, email, password, confirmPassword, termsAccepted }),
    });
    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error || 'Registration failed.');
      return;
    }
    setResult(data);
  }

  return (
    <section className="max-w-lg mx-auto px-6 py-14 space-y-6">
      <div>
        <div className="text-[10px] tracking-[0.26em] text-[#d8b76a] font-semibold uppercase mb-2">
          JOIN OTIKON AWARD 2026
        </div>
        <h1 className="font-display text-4xl font-semibold">
          Create <em className="text-[#d8b76a] italic font-medium">account</em>
        </h1>
        <p className="text-xs text-[#a19da0] mt-2">
          Only a username, email for verification, and password are required. Your email is never shown publicly.
        </p>
      </div>

      <Card className="p-6">
        {result ? (
          <div className="space-y-4">
            <p className="text-sm text-emerald-300">{result.message}</p>
            {result.devVerifyUrl && (
              <div className="p-3 bg-[#0b0b10] border border-[#d8b76a]/40 rounded-sm text-xs space-y-2">
                <div className="text-[#d8b76a] font-semibold">Development Verification Link</div>
                <Link href={`/verify-email?token=${result.devVerificationToken}`} className="text-[#d8b76a] underline break-all block">
                  Click here to verify your email now →
                </Link>
              </div>
            )}
            <Link href="/login" className="inline-block text-xs text-[#d8b76a] hover:underline">
              Proceed to Login →
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-[#a19da0] mb-1.5">Username</label>
              <Input
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="anime_fan_2026"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-[#a19da0] mb-1.5">Email</label>
              <Input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-[#a19da0] mb-1.5">
                Password (8+ chars, letters &amp; numbers)
              </label>
              <Input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-[#a19da0] mb-1.5">Confirm Password</label>
              <Input
                required
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#c5c0ba] cursor-pointer">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                I agree to the{' '}
                <Link href="/terms" className="text-[#d8b76a] underline">
                  Terms of Service
                </Link>{' '}
                and{' '}
                <Link href="/privacy" className="text-[#d8b76a] underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>

            {error && <p className="text-xs text-red-400">{error}</p>}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Creating account...' : 'Register Account'}
            </Button>
          </form>
        )}
      </Card>

      <p className="text-xs text-[#a19da0] text-center">
        Already registered?{' '}
        <Link href="/login" className="text-[#d8b76a] hover:underline">
          Log in here
        </Link>
      </p>
    </section>
  );
}

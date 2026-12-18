'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Badge, Button, Card, Input, Textarea } from '@/components/ui/primitives';

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [votes, setVotes] = useState<any[]>([]);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    Promise.all([
      fetch('/api/v1/auth/profile').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/v1/votes/my-votes').then((r) => (r.ok ? r.json() : { votes: [] })),
      fetch('/api/v1/suggestions/mine').then((r) => (r.ok ? r.json() : { suggestions: [] })),
    ]).then(([p, v, s]) => {
      if (!p?.user) {
        router.push('/login');
        return;
      }
      setUser(p.user);
      setDisplayName(p.user.profile?.displayName || p.user.username);
      setBio(p.user.profile?.bio || '');
      setVotes(v?.votes || []);
      setSuggestions(s?.suggestions || []);
    });
  }, [router]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    setErr('');
    const res = await fetch('/api/v1/auth/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName, bio }),
    });
    if (res.ok) setMsg('Profile updated.');
    else setErr('Unable to update profile.');
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    setErr('');
    const res = await fetch('/api/v1/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
    });
    const d = await res.json();
    if (res.ok) {
      setMsg(d.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } else {
      setErr(d.error || 'Password change failed.');
    }
  }

  async function deleteAccount() {
    if (!confirm('Permanently delete your OTIKON AWARD account? This cannot be undone.')) return;
    const res = await fetch('/api/v1/auth/profile', { method: 'DELETE' });
    if (res.ok) {
      router.push('/');
      router.refresh();
    }
  }

  if (!user) return <div className="p-12 text-center text-xs text-[#a19da0]">Loading account...</div>;

  return (
    <section className="max-w-6xl mx-auto px-6 py-12 space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#28262b] pb-6">
        <div>
          <div className="text-[10px] tracking-[0.26em] text-[#d8b76a] font-semibold uppercase mb-1">USER ACCOUNT</div>
          <h1 className="font-display text-4xl font-semibold">{user.username}</h1>
          <p className="text-xs text-[#a19da0] mt-1">
            Role: <Badge tone="gold">{user.role}</Badge> · Verified:{' '}
            <Badge tone="green">{user.emailVerifiedAt ? 'Yes' : 'No'}</Badge>
          </p>
        </div>
        {(user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') && (
          <Link href="/admin" className="px-4 py-2.5 bg-[#d8b76a] text-[#17130c] text-xs font-semibold rounded-sm">
            Open Admin Dashboard →
          </Link>
        )}
      </div>

      {msg && <p className="text-xs text-emerald-400">{msg}</p>}
      {err && <p className="text-xs text-red-400">{err}</p>}

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold">Profile &amp; Settings</h2>
          <form onSubmit={saveProfile} className="space-y-4">
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-[#a19da0] mb-1.5">Display Name</label>
              <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-[#a19da0] mb-1.5">Bio</label>
              <Textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} />
            </div>
            <Button type="submit">Save Profile</Button>
          </form>
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold">Change Password</h2>
          <form onSubmit={changePassword} className="space-y-3">
            <Input
              type="password"
              placeholder="Current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
            <Input
              type="password"
              placeholder="New password (8+ chars, letters & numbers)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Input
              type="password"
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            <Button type="submit" variant="outline">
              Update Password
            </Button>
          </form>
          <div className="pt-4 border-t border-white/10">
            <Button type="button" variant="danger" size="sm" onClick={deleteAccount}>
              Delete My Account
            </Button>
          </div>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold">Voting History ({votes.length})</h2>
          {votes.length === 0 ? (
            <p className="text-xs text-[#8f8a8e]">No votes cast yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-96 overflow-y-auto">
              {votes.map((v) => (
                <div key={v.id} className="p-3 bg-[#0b0b10] border border-white/10 rounded-sm flex items-center gap-3">
                  {v.nomination.imageUrl && (
                    <img src={v.nomination.imageUrl} alt="" className="w-10 h-12 object-cover rounded-sm" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{v.nomination.nomineeLabel}</div>
                    <div className="text-[10px] text-[#d8b76a]">{v.category.name}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold">Nomination Suggestions ({suggestions.length})</h2>
          {suggestions.length === 0 ? (
            <p className="text-xs text-[#8f8a8e]">No suggestions submitted yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-96 overflow-y-auto">
              {suggestions.map((s) => (
                <div key={s.id} className="p-3 bg-[#0b0b10] border border-white/10 rounded-sm flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold">{s.nomineeLabel}</div>
                    <div className="text-[10px] text-[#a19da0]">{s.category.name}</div>
                  </div>
                  <Badge tone={s.status === 'APPROVED' ? 'green' : s.status === 'REJECTED' ? 'red' : 'amber'}>
                    {s.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </section>
  );
}

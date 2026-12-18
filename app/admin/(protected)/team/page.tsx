'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Shield, Unlock, UserCheck, UserX, X } from 'lucide-react';

interface AdminAccount {
  id: string;
  username: string;
  email: string;
  role: 'ADMIN' | 'SUPER_ADMIN';
  suspendedAt: string | null;
  suspensionReason: string | null;
  failedLoginAttempts: number;
  lockedUntil: string | null;
  createdAt: string;
  profile: { displayName: string | null } | null;
}

export default function AdminTeamPage() {
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    role: 'ADMIN' as 'ADMIN' | 'SUPER_ADMIN',
    displayName: '',
  });

  const loadAdmins = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/users');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Unable to load administrators');
      setAdmins(json.admins || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Super Admin access required');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins]);

  async function handleCreateAdmin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to create admin');
      setModalOpen(false);
      setForm({ username: '', email: '', password: '', role: 'ADMIN', displayName: '' });
      setNotice(`Created ${json.admin.role} account "${json.admin.username}".`);
      loadAdmins();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to create administrator');
    }
  }

  async function updateAdmin(payload: {
    userId: string;
    role?: 'ADMIN' | 'SUPER_ADMIN';
    suspended?: boolean;
    unlock?: boolean;
  }) {
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Update failed');
      setNotice(`Updated administrator "${json.admin.username}".`);
      loadAdmins();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Update failed');
    }
  }

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <div className="eyebrow">SUPER ADMIN SECURITY · RBAC</div>
          <h1>
            Admin <em>Team</em>
          </h1>
          <p>
            Manage Super Admin and Admin accounts, role privileges, account suspensions, and login
            lockouts.
          </p>
        </div>
        <button type="button" className="admin-btn admin-btn-gold" onClick={() => setModalOpen(true)}>
          <Plus size={14} /> Add Administrator
        </button>
      </div>

      {error && (
        <div className="admin-alert admin-alert-error" role="alert">
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="admin-alert admin-alert-success">
          <span>{notice}</span>
        </div>
      )}

      <section className="admin-card">
        {loading ? (
          <p className="muted">Loading administrator accounts…</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Security Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {admins.map((ad) => (
                  <tr key={ad.id}>
                    <td>
                      <strong>{ad.username}</strong>
                      {ad.profile?.displayName && (
                        <div className="muted" style={{ fontSize: 11 }}>
                          {ad.profile.displayName}
                        </div>
                      )}
                    </td>
                    <td>{ad.email}</td>
                    <td>
                      <span className="admin-role-pill">
                        <Shield size={10} /> {ad.role}
                      </span>
                    </td>
                    <td>
                      {ad.suspendedAt ? (
                        <span className="status-pill status-rejected">Suspended</span>
                      ) : ad.lockedUntil && new Date(ad.lockedUntil) > new Date() ? (
                        <span className="status-pill status-review">
                          Locked ({ad.failedLoginAttempts} failures)
                        </span>
                      ) : (
                        <span className="status-pill status-approved">Active</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="admin-btn admin-btn-outline admin-btn-sm"
                          onClick={() =>
                            updateAdmin({
                              userId: ad.id,
                              role: ad.role === 'SUPER_ADMIN' ? 'ADMIN' : 'SUPER_ADMIN',
                            })
                          }
                        >
                          Switch to {ad.role === 'SUPER_ADMIN' ? 'ADMIN' : 'SUPER_ADMIN'}
                        </button>
                        {ad.lockedUntil && (
                          <button
                            type="button"
                            className="admin-btn admin-btn-outline admin-btn-sm"
                            onClick={() => updateAdmin({ userId: ad.id, unlock: true })}
                          >
                            <Unlock size={12} /> Unlock
                          </button>
                        )}
                        <button
                          type="button"
                          className={`admin-btn admin-btn-sm ${
                            ad.suspendedAt ? 'admin-btn-success' : 'admin-btn-danger'
                          }`}
                          onClick={() =>
                            updateAdmin({ userId: ad.id, suspended: !ad.suspendedAt })
                          }
                        >
                          {ad.suspendedAt ? (
                            <>
                              <UserCheck size={12} /> Reactivate
                            </>
                          ) : (
                            <>
                              <UserX size={12} /> Suspend
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="admin-modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-card-header">
              <h2>Create Administrator Account</h2>
              <button type="button" className="admin-icon-btn" onClick={() => setModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateAdmin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="admin-field">
                <label>Username *</label>
                <input
                  className="admin-input"
                  required
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                />
              </div>
              <div className="admin-field">
                <label>Email *</label>
                <input
                  type="email"
                  className="admin-input"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="admin-field">
                <label>Display Name</label>
                <input
                  className="admin-input"
                  value={form.displayName}
                  onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                />
              </div>
              <div className="admin-field">
                <label>Role *</label>
                <select
                  className="admin-select"
                  value={form.role}
                  onChange={(e) =>
                    setForm({ ...form, role: e.target.value as 'ADMIN' | 'SUPER_ADMIN' })
                  }
                >
                  <option value="ADMIN">ADMIN (Standard Operations)</option>
                  <option value="SUPER_ADMIN">SUPER_ADMIN (Full Security & Recovery)</option>
                </select>
              </div>
              <div className="admin-field">
                <label>Password (min 12 chars, upper, lower, number) *</label>
                <input
                  type="password"
                  className="admin-input"
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>
              <div className="admin-actions-row" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="admin-btn admin-btn-outline"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="admin-btn admin-btn-gold">
                  Create Administrator
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

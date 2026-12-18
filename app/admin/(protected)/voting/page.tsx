'use client';

import { useCallback, useEffect, useState } from 'react';
import { Lock, Play, ShieldCheck, Square, Unlock } from 'lucide-react';

interface VotingEdition {
  id: string;
  year: number;
  name: string;
  votingOpensAt: string | null;
  votingClosesAt: string;
  votingManuallyClosed: boolean;
  resultsPublishedAt: string | null;
  votingState: { isOpen: boolean; reason: string };
}

interface CategoryResult {
  id: string;
  name: string;
  groupName: string;
  active: boolean;
  totalVotes: number;
  nominees: {
    id: string;
    nomineeLabel: string;
    nomineeSubtitle: string | null;
    imageUrl: string | null;
    voteCount: number;
    percentage: number;
    rank: number;
  }[];
}

interface AnimeVoteTotal {
  animeId: string;
  title: string;
  coverImageUrl: string | null;
  totalVotes: number;
  nominationCount: number;
}

export default function AdminVotingPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [summary, setSummary] = useState({ totalVotes: 0, uniqueVoters: 0, categoriesWithVotes: 0 });
  const [editions, setEditions] = useState<VotingEdition[]>([]);
  const [categoryResults, setCategoryResults] = useState<CategoryResult[]>([]);
  const [animeTotals, setAnimeTotals] = useState<AnimeVoteTotal[]>([]);
  const [recentVoteLogs, setRecentVoteLogs] = useState<
    { id: string; action: string; changedAt: string; actor: { username: string } }[]
  >([]);
  const [adminVotingLogs, setAdminVotingLogs] = useState<
    { id: string; action: string; metadata: { summary?: string } | null; createdAt: string }[]
  >([]);
  const [canPublish, setCanPublish] = useState(false);

  const [opensAt, setOpensAt] = useState('');
  const [closesAt, setClosesAt] = useState('');

  const loadVoting = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [voteRes, sessRes] = await Promise.all([
        fetch('/api/admin/voting'),
        fetch('/api/admin/auth/session'),
      ]);
      const json = await voteRes.json();
      if (!voteRes.ok) throw new Error(json.error || 'Failed to load voting data');
      const sess = sessRes.ok ? await sessRes.json() : null;
      setCanPublish(Boolean(sess?.permissions?.canPublishResults));

      setSummary(json.summary);
      setEditions(json.editions || []);
      setCategoryResults(json.categoryResults || []);
      setAnimeTotals(json.animeTotals || []);
      setRecentVoteLogs(json.recentVoteLogs || []);
      setAdminVotingLogs(json.adminVotingLogs || []);

      const activeEd = json.editions?.[0] as VotingEdition | undefined;
      if (activeEd) {
        setOpensAt(activeEd.votingOpensAt ? activeEd.votingOpensAt.slice(0, 16) : '');
        setClosesAt(activeEd.votingClosesAt.slice(0, 16));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to fetch voting data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVoting();
  }, [loadVoting]);

  async function runVotingAction(
    editionId: string,
    action: 'UPDATE_SCHEDULE' | 'OPEN_VOTING' | 'CLOSE_VOTING' | 'PUBLISH_RESULTS' | 'UNPUBLISH_RESULTS'
  ) {
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/admin/voting', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          editionId,
          action,
          votingOpensAt: opensAt ? new Date(opensAt).toISOString() : null,
          votingClosesAt: closesAt ? new Date(closesAt).toISOString() : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Voting update failed');
      setNotice(`Voting action "${action}" applied and audited.`);
      loadVoting();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed');
    }
  }

  const activeEdition = editions[0];

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <div className="eyebrow">VOTE INTEGRITY & AUDITABILITY</div>
          <h1>
            Voting <em>Management</em>
          </h1>
          <p>
            Monitor live vote totals, configure voting windows, and publish official snapshots. User
            votes cannot be altered or fabricated by administrators.
          </p>
        </div>
      </div>

      {error && (
        <div className="admin-alert admin-alert-error" role="alert">
          <span>{error}</span>
          <button type="button" className="admin-btn admin-btn-sm admin-btn-outline" onClick={() => setError('')}>
            Dismiss
          </button>
        </div>
      )}
      {notice && (
        <div className="admin-alert admin-alert-success">
          <span>{notice}</span>
          <button type="button" className="admin-btn admin-btn-sm admin-btn-outline" onClick={() => setNotice('')}>
            Dismiss
          </button>
        </div>
      )}

      <div className="admin-stats-grid">
        <div className="admin-stat-card">
          <span>Total Votes Cast</span>
          <strong>{summary.totalVotes.toLocaleString()}</strong>
          <small>Immutable user ballots</small>
        </div>
        <div className="admin-stat-card">
          <span>Active Voters</span>
          <strong>{summary.uniqueVoters.toLocaleString()}</strong>
          <small>Verified participating accounts</small>
        </div>
        <div className="admin-stat-card">
          <span>Categories With Votes</span>
          <strong>{summary.categoriesWithVotes}</strong>
          <small>Across {categoryResults.length} categories</small>
        </div>
        <div className="admin-stat-card">
          <span>Voting Window Status</span>
          <strong style={{ fontSize: 20 }}>
            {activeEdition ? (activeEdition.votingState.isOpen ? 'OPEN' : 'CLOSED') : 'NO EDITION'}
          </strong>
          <small>{activeEdition?.votingState.reason || 'Initialize 2026 edition first'}</small>
        </div>
      </div>

      {loading ? (
        <div className="admin-card">
          <p className="muted">Loading voting telemetry…</p>
        </div>
      ) : (
        <>
          {activeEdition && (
            <section className="admin-card">
              <div className="admin-card-header">
                <h2>{activeEdition.name} — Availability & Schedule</h2>
                <span
                  className={`status-pill ${activeEdition.votingState.isOpen ? 'status-approved' : 'status-review'}`}
                >
                  {activeEdition.votingState.isOpen ? (
                    <>
                      <Unlock size={12} /> Voting Open
                    </>
                  ) : (
                    <>
                      <Lock size={12} /> {activeEdition.votingState.reason}
                    </>
                  )}
                </span>
              </div>

              <div className="admin-filters-bar">
                <div className="admin-field">
                  <label>Voting Opens At</label>
                  <input
                    type="datetime-local"
                    className="admin-input"
                    value={opensAt}
                    onChange={(e) => setOpensAt(e.target.value)}
                  />
                </div>
                <div className="admin-field">
                  <label>Voting Closes At</label>
                  <input
                    type="datetime-local"
                    className="admin-input"
                    value={closesAt}
                    onChange={(e) => setClosesAt(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="admin-btn admin-btn-outline"
                  onClick={() => runVotingAction(activeEdition.id, 'UPDATE_SCHEDULE')}
                >
                  Save Schedule
                </button>
                <button
                  type="button"
                  className="admin-btn admin-btn-success"
                  onClick={() => runVotingAction(activeEdition.id, 'OPEN_VOTING')}
                >
                  <Play size={13} /> Open Voting
                </button>
                <button
                  type="button"
                  className="admin-btn admin-btn-danger"
                  onClick={() => runVotingAction(activeEdition.id, 'CLOSE_VOTING')}
                >
                  <Square size={13} /> Close Voting
                </button>
                {canPublish && (
                  <button
                    type="button"
                    className="admin-btn admin-btn-gold"
                    onClick={() =>
                      runVotingAction(
                        activeEdition.id,
                        activeEdition.resultsPublishedAt ? 'UNPUBLISH_RESULTS' : 'PUBLISH_RESULTS'
                      )
                    }
                  >
                    <ShieldCheck size={13} />
                    {activeEdition.resultsPublishedAt ? 'Unpublish Results' : 'Publish Official Results'}
                  </button>
                )}
              </div>
            </section>
          )}

          <div className="admin-grid-2">
            {/* Anime-wise Vote Totals */}
            <section className="admin-card">
              <div className="admin-card-header">
                <h2>Anime-wise Vote Totals</h2>
              </div>
              {animeTotals.length === 0 ? (
                <p className="muted">No votes or anime nominations recorded yet.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Anime</th>
                        <th>Nominations</th>
                        <th>Total Votes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {animeTotals.map((a) => (
                        <tr key={a.animeId}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              {a.coverImageUrl ? (
                                <img src={a.coverImageUrl} alt="" className="admin-thumb" />
                              ) : (
                                <div className="admin-thumb-placeholder">O</div>
                              )}
                              <strong>{a.title}</strong>
                            </div>
                          </td>
                          <td>{a.nominationCount}</td>
                          <td style={{ color: '#d8b76a', fontWeight: 700 }}>{a.totalVotes}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Recent Voting & Admin Changes */}
            <section className="admin-card">
              <div className="admin-card-header">
                <h2>Voting Activity & Audit Trail</h2>
              </div>
              <h3 style={{ fontSize: 13, color: '#d8b76a', marginTop: 0 }}>
                Recent Administrative Changes
              </h3>
              {adminVotingLogs.length === 0 ? (
                <p className="muted">No voting configuration changes recorded yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 18 }}>
                  {adminVotingLogs.slice(0, 8).map((l) => (
                    <div key={l.id} style={{ fontSize: 12, padding: 8, background: '#0d0d12', borderRadius: 6 }}>
                      <strong style={{ color: '#d8b76a' }}>{l.action}</strong> —{' '}
                      {l.metadata?.summary || 'Updated'} ({new Date(l.createdAt).toLocaleString()})
                    </div>
                  ))}
                </div>
              )}

              <h3 style={{ fontSize: 13, color: '#d8b76a' }}>Recent Ballot Audit Events</h3>
              {recentVoteLogs.length === 0 ? (
                <p className="muted">No user ballots cast yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {recentVoteLogs.slice(0, 10).map((v) => (
                    <div key={v.id} style={{ fontSize: 12, color: '#cbc6be' }}>
                      {v.actor.username} · {v.action} · {new Date(v.changedAt).toLocaleString()}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Category-wise Results */}
          <section className="admin-card">
            <div className="admin-card-header">
              <h2>Category-wise Vote Tallies</h2>
            </div>
            {categoryResults.length === 0 ? (
              <p className="muted">No categories created yet.</p>
            ) : (
              <div className="admin-grid-2">
                {categoryResults.map((cat) => (
                  <div
                    key={cat.id}
                    style={{
                      padding: 16,
                      borderRadius: 8,
                      border: '1px solid #28262b',
                      background: '#0d0d12',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                      <div>
                        <strong>{cat.name}</strong>
                        <div className="muted" style={{ fontSize: 11 }}>
                          {cat.groupName}
                        </div>
                      </div>
                      <span className="status-pill">{cat.totalVotes} votes</span>
                    </div>
                    {cat.nominees.length === 0 ? (
                      <p className="muted" style={{ fontSize: 12 }}>
                        No active nominees yet.
                      </p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {cat.nominees.map((nom) => (
                          <div
                            key={nom.id}
                            style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12 }}
                          >
                            {nom.imageUrl ? (
                              <img
                                src={nom.imageUrl}
                                alt=""
                                style={{ width: 28, height: 38, objectFit: 'cover', borderRadius: 4 }}
                              />
                            ) : null}
                            <div style={{ flex: 1 }}>
                              <div>
                                #{nom.rank} {nom.nomineeLabel}
                              </div>
                              <div className="admin-bar-track" style={{ marginTop: 4, height: 6 }}>
                                <div
                                  className="admin-bar-fill"
                                  style={{ width: `${nom.percentage}%` }}
                                />
                              </div>
                            </div>
                            <strong style={{ color: '#d8b76a' }}>
                              {nom.voteCount} ({nom.percentage}%)
                            </strong>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

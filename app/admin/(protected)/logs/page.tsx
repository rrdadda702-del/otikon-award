'use client';

import { useCallback, useEffect, useState } from 'react';
import { Download, Eye, Shield, X } from 'lucide-react';

interface LogRow {
  id: string;
  adminId: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  admin: { id: string; username: string; role: string };
}

export default function AdminLogsPage() {
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [adminId, setAdminId] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [filters, setFilters] = useState<{
    actions: string[];
    entityTypes: string[];
    admins: { id: string; username: string; role: string }[];
  }>({ actions: [], entityTypes: [], admins: [] });

  const [inspectedLog, setInspectedLog] = useState<LogRow | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const q = new URLSearchParams({ page: String(page), pageSize: '30' });
      if (action) q.set('action', action);
      if (entityType) q.set('entityType', entityType);
      if (adminId) q.set('adminId', adminId);
      if (search.trim()) q.set('search', search.trim());

      const res = await fetch(`/api/admin/logs?${q.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load audit logs');
      setLogs(json.logs || []);
      setFilters(json.filters || { actions: [], entityTypes: [], admins: [] });
      setTotal(json.pagination.total);
      setTotalPages(json.pagination.totalPages);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to fetch audit logs');
    } finally {
      setLoading(false);
    }
  }, [page, action, entityType, adminId, search]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <div className="eyebrow">IMMUTABLE SECURITY TRAIL</div>
          <h1>
            Admin <em>Activity Logs</em>
          </h1>
          <p>
            Append-only audit trail covering logins, anime edits, eligibility decisions, awards,
            voting changes, imports, and database backups.
          </p>
        </div>
        <div className="admin-actions-row">
          <a href="/api/admin/logs?format=csv" className="admin-btn admin-btn-outline">
            <Download size={14} /> Export CSV
          </a>
        </div>
      </div>

      {error && (
        <div className="admin-alert admin-alert-error" role="alert">
          <span>{error}</span>
        </div>
      )}

      <section className="admin-card">
        <div className="admin-alert admin-alert-info" style={{ marginBottom: 16 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Shield size={15} /> Audit logs are strictly read-only and cannot be edited or deleted via
            any admin endpoint.
          </span>
        </div>

        <div className="admin-filters-bar">
          <div className="admin-field" style={{ flex: '2 1 200px' }}>
            <label>Search Action / Entity / ID</label>
            <input
              className="admin-input"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search…"
            />
          </div>
          <div className="admin-field">
            <label>Action</label>
            <select
              className="admin-select"
              value={action}
              onChange={(e) => {
                setAction(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Actions</option>
              {filters.actions.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
          <div className="admin-field">
            <label>Entity Type</label>
            <select
              className="admin-select"
              value={entityType}
              onChange={(e) => {
                setEntityType(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Entities</option>
              {filters.entityTypes.map((et) => (
                <option key={et} value={et}>
                  {et}
                </option>
              ))}
            </select>
          </div>
          <div className="admin-field">
            <label>Administrator</label>
            <select
              className="admin-select"
              value={adminId}
              onChange={(e) => {
                setAdminId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Admins</option>
              {filters.admins.map((ad) => (
                <option key={ad.id} value={ad.id}>
                  {ad.username} ({ad.role})
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <p className="muted">Loading audit logs…</p>
        ) : logs.length === 0 ? (
          <p className="muted">No audit log entries match your filter.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Administrator</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Summary</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12 }}>
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td>
                      <strong>{log.admin.username}</strong>
                      <div className="muted" style={{ fontSize: 10 }}>
                        {log.admin.role}
                      </div>
                    </td>
                    <td>
                      <span className="status-pill status-info">{log.action}</span>
                    </td>
                    <td style={{ fontSize: 12 }}>
                      <div>{log.entityType}</div>
                      {log.entityId && (
                        <div className="muted" style={{ fontSize: 10 }}>
                          {log.entityId}
                        </div>
                      )}
                    </td>
                    <td style={{ maxWidth: 340, fontSize: 12 }}>
                      {String(log.metadata?.summary || '—')}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="admin-btn admin-btn-outline admin-btn-sm"
                        onClick={() => setInspectedLog(log)}
                      >
                        <Eye size={13} /> Diff
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="admin-pagination">
          <span>
            Page {page} of {totalPages} ({total.toLocaleString()} log entries)
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="admin-btn admin-btn-outline admin-btn-sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </button>
            <button
              type="button"
              className="admin-btn admin-btn-outline admin-btn-sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {inspectedLog && (
        <div className="admin-modal-backdrop" onClick={() => setInspectedLog(null)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-card-header">
              <h2>Audit Entry: {inspectedLog.action}</h2>
              <button
                type="button"
                className="admin-icon-btn"
                onClick={() => setInspectedLog(null)}
              >
                <X size={16} />
              </button>
            </div>
            <pre
              style={{
                background: '#09090d',
                border: '1px solid #28262b',
                padding: 16,
                borderRadius: 8,
                overflowX: 'auto',
                fontSize: 12,
                color: '#d8b76a',
              }}
            >
              {JSON.stringify(inspectedLog, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

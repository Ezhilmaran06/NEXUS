import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { CheckCircle2, Download, Eye, MessageSquare, Plus, Save, Search, Trash2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocketEvent } from '../context/SocketContext';
import { Empty, ErrorState, Modal, PageHead, Severity } from '../components/UI';

const SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];
const STATUSES = ['Open', 'Investigating', 'Identified', 'Resolved', 'Closed'];

function escapeCsv(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function InvestigationNotesForm({ incident, onSave }) {
  const [rootCause, setRootCause] = useState(incident.rootCause || '');
  const [resolutionNotes, setResolutionNotes] = useState(incident.resolutionNotes || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(incident._id, {
        rootCause: rootCause.trim(),
        resolutionNotes: resolutionNotes.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="form-grid" style={{ marginBottom: 16 }} onSubmit={handleSave}>
      <label>
        Root cause
        <input
          value={rootCause}
          onChange={(e) => setRootCause(e.target.value)}
          placeholder="Document root cause..."
        />
      </label>
      <label>
        Resolution notes
        <input
          value={resolutionNotes}
          onChange={(e) => setResolutionNotes(e.target.value)}
          placeholder="Document mitigation..."
        />
      </label>
      <div className="modal-actions span-2">
        <button type="submit" className="secondary small-btn" disabled={saving}>
          <Save size={13} /> {saving ? 'Saving...' : 'Save investigation notes'}
        </button>
      </div>
    </form>
  );
}

export default function IncidentsPage() {
  const { user } = useAuth();
  const canMutate = ['Admin', 'DevOps Engineer', 'Developer'].includes(user?.role);
  const canDelete = ['Admin', 'DevOps Engineer'].includes(user?.role);

  const [searchParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [severity, setSeverity] = useState('');
  const [status, setStatus] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [services, setServices] = useState([]);
  const [team, setTeam] = useState([]);
  const [selected, setSelected] = useState(null);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    service: '',
    severity: 'High',
    status: 'Open',
    assignedTo: '',
  });

  const loadIncidents = useCallback(() => {
    setError('');
    api
      .get('/incidents', { params: { search, severity, status } })
      .then((res) => setItems(res.data.data || []))
      .catch((err) => setError(err.response?.data?.message || 'Unable to load incidents'))
      .finally(() => setLoading(false));
  }, [search, severity, status]);

  useEffect(() => {
    const timer = setTimeout(loadIncidents, 200);
    return () => clearTimeout(timer);
  }, [loadIncidents]);

  useEffect(() => {
    Promise.all([api.get('/services'), api.get('/team')])
      .then(([svcRes, teamRes]) => {
        setServices(svcRes.data.data || []);
        setTeam(teamRes.data.data || []);
      })
      .catch(() => {});
  }, []);

  const refreshSelectedIfOpen = useCallback(
    (payload) => {
      loadIncidents();
      const updatedId = payload?.incident?._id;
      if (selected && updatedId === selected._id) {
        setSelected(payload.incident);
      }
      if (selected && payload?.incidentId === selected._id) {
        setSelected(null);
      }
    },
    [loadIncidents, selected]
  );

  useSocketEvent('incident.created', loadIncidents);
  useSocketEvent('incident.updated', refreshSelectedIfOpen);
  useSocketEvent('incident.resolved', refreshSelectedIfOpen);
  useSocketEvent('incident.deleted', refreshSelectedIfOpen);

  const submitCreate = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim() || !form.service) {
      toast.error('Please fill in title, description, and service');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
      };
      if (!payload.assignedTo) delete payload.assignedTo;
      await api.post('/incidents', payload);
      toast.success('Incident created');
      setShowCreate(false);
      setForm({
        title: '',
        description: '',
        service: '',
        severity: 'High',
        status: 'Open',
        assignedTo: '',
      });
      loadIncidents();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not create incident');
    } finally {
      setSubmitting(false);
    }
  };

  const updateIncident = async (id, patch) => {
    try {
      const res = await api.put(`/incidents/${id}`, patch);
      toast.success('Incident updated');
      if (selected?._id === id) {
        setSelected(res.data.data);
      }
      loadIncidents();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update incident');
    }
  };

  const deleteIncident = async (id) => {
    if (!window.confirm('Delete this incident permanently?')) return;
    try {
      await api.delete(`/incidents/${id}`);
      toast.success('Incident deleted');
      if (selected?._id === id) setSelected(null);
      loadIncidents();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not delete incident');
    }
  };

  const openDetail = async (id) => {
    try {
      const res = await api.get(`/incidents/${id}`);
      setSelected(res.data.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to load incident details');
    }
  };

  const submitComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || !selected) return;
    try {
      const res = await api.post(`/incidents/${selected._id}/comments`, {
        body: commentText.trim(),
      });
      setSelected(res.data.data);
      setCommentText('');
      toast.success('Comment added');
      loadIncidents();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not add comment');
    }
  };

  const exportCsv = () => {
    if (!items.length) {
      toast.error('No incidents to export');
      return;
    }
    const headers = [
      'ID',
      'Title',
      'Service',
      'Severity',
      'Status',
      'Assignee',
      'RootCause',
      'ResolutionNotes',
      'UpdatedAt',
    ];
    const rows = items.map((i) =>
      [
        i._id,
        i.title,
        i.service?.name || 'Platform',
        i.severity,
        i.status,
        i.assignedTo?.name || 'Unassigned',
        i.rootCause || '',
        i.resolutionNotes || '',
        new Date(i.updatedAt).toISOString(),
      ]
        .map(escapeCsv)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexus-incidents-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${items.length} incident(s) to CSV`);
  };

  return (
    <>
      <PageHead
        title="Incidents"
        caption="Detect, investigate and resolve operational events"
        action={
          <div className="row-actions">
            <button type="button" className="secondary" onClick={exportCsv}>
              <Download size={15} /> Export CSV
            </button>
            {canMutate && (
              <button type="button" className="primary" onClick={() => setShowCreate(true)}>
                <Plus size={16} /> Create incident
              </button>
            )}
          </div>
        }
      />

      <div className="toolbar">
        <label className="global-search">
          <Search size={16} />
          <input
            value={search}
            placeholder="Search incidents..."
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
          <option value="">All severity</option>
          {SEVERITIES.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All status</option>
          {STATUSES.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </div>

      {error && <ErrorState message={error} onRetry={loadIncidents} />}

      <div className="table-card">
        <table>
          <thead>
            <tr>
              <th>Incident</th>
              <th>Service</th>
              <th>Severity</th>
              <th>Status</th>
              <th>Assigned</th>
              <th>Updated</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {!loading &&
              items.map((i) => (
                <tr key={i._id}>
                  <td>
                    <button
                      type="button"
                      className="table-link"
                      onClick={() => openDetail(i._id)}
                    >
                      <b>{i.title}</b>
                      <small>
                        #{i._id.slice(-6).toUpperCase()} · {i.comments?.length || 0} comments
                      </small>
                    </button>
                  </td>
                  <td>{i.service?.name || '—'}</td>
                  <td>
                    {canMutate ? (
                      <select
                        className="inline-select"
                        value={i.severity}
                        onChange={(e) => updateIncident(i._id, { severity: e.target.value })}
                      >
                        {SEVERITIES.map((sev) => (
                          <option key={sev}>{sev}</option>
                        ))}
                      </select>
                    ) : (
                      <Severity value={i.severity} />
                    )}
                  </td>
                  <td>
                    {canMutate ? (
                      <select
                        className="inline-select"
                        value={i.status}
                        onChange={(e) => updateIncident(i._id, { status: e.target.value })}
                      >
                        {STATUSES.map((st) => (
                          <option key={st}>{st}</option>
                        ))}
                      </select>
                    ) : (
                      i.status
                    )}
                  </td>
                  <td>
                    <div className="assignee">
                      <span>{i.assignedTo?.name?.charAt(0) || '—'}</span>
                      {canMutate ? (
                        <select
                          className="inline-select"
                          value={i.assignedTo?._id || ''}
                          onChange={(e) => updateIncident(i._id, { assignedTo: e.target.value })}
                        >
                          <option value="">Unassigned</option>
                          {team.map((u) => (
                            <option key={u._id} value={u._id}>
                              {u.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        i.assignedTo?.name || 'Unassigned'
                      )}
                    </div>
                  </td>
                  <td>{new Date(i.updatedAt).toLocaleDateString()}</td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="icon-btn small"
                        onClick={() => openDetail(i._id)}
                        title="Inspect & comment"
                      >
                        <Eye size={14} />
                      </button>
                      {canMutate && i.status !== 'Resolved' && (
                        <button
                          type="button"
                          className="icon-btn small"
                          onClick={() => updateIncident(i._id, { status: 'Resolved' })}
                          title="Mark resolved"
                        >
                          <CheckCircle2 size={14} />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          className="icon-btn small"
                          onClick={() => deleteIncident(i._id)}
                          title="Delete incident"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        {!loading && !items.length && <Empty label="No incidents match your filters" />}
      </div>

      {showCreate && (
        <Modal title="Create incident" onClose={() => setShowCreate(false)}>
          <form className="form-grid" onSubmit={submitCreate}>
            <label className="span-2">
              Incident title
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </label>
            <label className="span-2">
              Description
              <textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                required
              />
            </label>
            <label>
              Service
              <select
                value={form.service}
                onChange={(e) => setForm({ ...form, service: e.target.value })}
                required
              >
                <option value="">Select service</option>
                {services.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Severity
              <select
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
              >
                {SEVERITIES.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label className="span-2">
              Assigned engineer
              <select
                value={form.assignedTo}
                onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
              >
                <option value="">Unassigned</option>
                {team.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </label>
            <div className="modal-actions span-2">
              <button type="button" className="secondary" onClick={() => setShowCreate(false)}>
                Cancel
              </button>
              <button type="submit" className="primary" disabled={submitting}>
                {submitting ? 'Creating...' : 'Create incident'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {selected && (
        <Modal title={selected.title} onClose={() => setSelected(null)} wide>
          <div className="detail-meta-row">
            <Severity value={selected.severity} />
            <span>{selected.status}</span>
            <span>{selected.service?.name || 'Platform'}</span>
            <span>Assignee: {selected.assignedTo?.name || 'Unassigned'}</span>
          </div>

          <p className="muted" style={{ marginBottom: 14 }}>
            {selected.description}
          </p>

          {canMutate && (
            <InvestigationNotesForm
              key={`inv-${selected._id}-${selected.updatedAt}`}
              incident={selected}
              onSave={updateIncident}
            />
          )}

          <div className="comments-section">
            <h4>
              <MessageSquare size={15} /> Investigation timeline ({selected.comments?.length || 0})
            </h4>
            <div className="comments-list">
              {(selected.comments || []).map((c, idx) => (
                <div className="comment-item" key={c._id || idx}>
                  <div className="comment-head">
                    <b>{c.author?.name || 'Engineer'}</b>
                    <span>{new Date(c.createdAt).toLocaleString()}</span>
                  </div>
                  <p>{c.body}</p>
                </div>
              ))}
              {!selected.comments?.length && <p className="muted">No comments recorded yet.</p>}
            </div>

            {canMutate && (
              <form className="comment-form" onSubmit={submitComment}>
                <input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Add investigation note or comment..."
                />
                <button type="submit" className="primary">
                  Post
                </button>
              </form>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}

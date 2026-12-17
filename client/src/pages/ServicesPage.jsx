import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'react-hot-toast';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Database, Edit3, Globe2, Plus, Search, ServerCog, Trash2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocketEvent } from '../context/SocketContext';
import { Empty, ErrorState, Modal, PageHead, Status } from '../components/UI';

const SERVICE_TYPES = [
  'Frontend',
  'API',
  'Database',
  'Cache',
  'Authentication',
  'Worker',
  'Gateway',
  'Payment',
  'Notification',
];
const SERVICE_STATUSES = ['Healthy', 'Degraded', 'Down', 'Maintenance'];
const ENVIRONMENTS = ['Production', 'Staging', 'Development'];

const INITIAL_FORM = {
  name: '',
  description: '',
  type: 'API',
  environment: 'Production',
  endpoint: '',
  status: 'Healthy',
  version: '1.0.0',
};

export default function ServicesPage() {
  const { user } = useAuth();
  const canEdit = user?.role === 'Admin' || user?.role === 'DevOps Engineer';
  const canDelete = user?.role === 'Admin';

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [environment, setEnvironment] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detail, setDetail] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);

  const loadServices = useCallback(() => {
    setError('');
    api
      .get('/services', { params: { search, status, environment } })
      .then((res) => setItems(res.data.data || []))
      .catch((err) => setError(err.response?.data?.message || 'Unable to load services'))
      .finally(() => setLoading(false));
  }, [search, status, environment]);

  useEffect(() => {
    const timer = setTimeout(loadServices, 200);
    return () => clearTimeout(timer);
  }, [loadServices]);

  useSocketEvent('service.status.changed', loadServices);
  useSocketEvent('service.deleted', loadServices);
  useSocketEvent('telemetry.updated', loadServices);

  const openCreate = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    setShowModal(true);
  };

  const openEdit = (svc, e) => {
    e.stopPropagation();
    setEditing(svc);
    setForm({
      name: svc.name || '',
      description: svc.description || '',
      type: svc.type || 'API',
      environment: svc.environment || 'Production',
      endpoint: svc.endpoint || '',
      status: svc.status || 'Healthy',
      version: svc.version || '1.0.0',
    });
    setShowModal(true);
  };

  const openDetail = async (id) => {
    try {
      const res = await api.get(`/services/${id}`);
      setDetail(res.data.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not load service details');
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Service name is required');
      return;
    }
    setSubmitting(true);
    try {
      if (editing) {
        await api.put(`/services/${editing._id}`, form);
        toast.success('Service updated');
      } else {
        await api.post('/services', form);
        toast.success('Service registered');
      }
      setShowModal(false);
      loadServices();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save service');
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Delete this service and its metrics?')) return;
    try {
      await api.delete(`/services/${id}`);
      toast.success('Service deleted');
      if (detail?._id === id) setDetail(null);
      loadServices();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not delete service');
    }
  };

  return (
    <>
      <PageHead
        title="Services"
        caption="Monitor and manage registered infrastructure"
        action={
          canEdit && (
            <button type="button" className="primary" onClick={openCreate}>
              <Plus size={16} /> Register service
            </button>
          )
        }
      />

      <div className="toolbar">
        <label className="global-search">
          <Search size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search services..."
          />
        </label>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {SERVICE_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select value={environment} onChange={(e) => setEnvironment(e.target.value)}>
          <option value="">All environments</option>
          {ENVIRONMENTS.map((env) => (
            <option key={env}>{env}</option>
          ))}
        </select>
      </div>

      {error && <ErrorState message={error} onRetry={loadServices} />}

      {loading ? (
        <div className="service-grid">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="service-card skeleton" style={{ height: 205 }} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="panel">
          <Empty label="No services match your filters" />
        </div>
      ) : (
        <div className="service-grid">
          {items.map((s, i) => {
            const sparkData =
              s.recentMetrics?.length > 0
                ? s.recentMetrics.map((m, idx) => ({ i: idx, v: Math.round(m.responseTime || 0) }))
                : [{ i: 0, v: 0 }, { i: 1, v: 0 }];
            const strokeColor =
              s.status === 'Healthy' ? '#22C55E' : s.status === 'Down' ? '#EF4444' : '#F59E0B';

            return (
              <motion.article
                className="service-card clickable"
                key={s._id}
                onClick={() => openDetail(s._id)}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
              >
                <div className="service-card-head">
                  <div className="service-logo">
                    {s.type === 'Database' ? (
                      <Database />
                    ) : s.type === 'Frontend' ? (
                      <Globe2 />
                    ) : (
                      <ServerCog />
                    )}
                  </div>
                  <Status value={s.status} />
                  {canEdit && (
                    <button
                      type="button"
                      className="icon-btn small"
                      onClick={(e) => openEdit(s, e)}
                      title="Edit service"
                    >
                      <Edit3 size={14} />
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      className="icon-btn small"
                      onClick={(e) => remove(s._id, e)}
                      title="Delete service"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>

                <h3>{s.name}</h3>
                <p>{s.description || 'No description provided'}</p>
                <div className="service-meta">
                  <span>{s.environment}</span>
                  <span>{s.type}</span>
                  {s.version && <span>v{s.version}</span>}
                </div>

                <div className="spark">
                  <ResponsiveContainer width="100%" height={44}>
                    <AreaChart data={sparkData}>
                      <Area
                        type="monotone"
                        dataKey="v"
                        stroke={strokeColor}
                        fill={`${strokeColor}22`}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {showModal && (
        <Modal
          title={editing ? `Edit ${editing.name}` : 'Register service'}
          onClose={() => setShowModal(false)}
        >
          <form className="form-grid" onSubmit={submit}>
            <label>
              Service name
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </label>
            <label>
              Service type
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {SERVICE_TYPES.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label className="span-2">
              Description
              <textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </label>
            <label>
              Environment
              <select
                value={form.environment}
                onChange={(e) => setForm({ ...form, environment: e.target.value })}
              >
                {ENVIRONMENTS.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Status
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {SERVICE_STATUSES.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Endpoint
              <input
                value={form.endpoint}
                onChange={(e) => setForm({ ...form, endpoint: e.target.value })}
                placeholder="https://service.nexus.app"
              />
            </label>
            <label>
              Version
              <input
                value={form.version}
                onChange={(e) => setForm({ ...form, version: e.target.value })}
                placeholder="1.0.0"
              />
            </label>
            <div className="modal-actions span-2">
              <button type="button" className="secondary" onClick={() => setShowModal(false)}>
                Cancel
              </button>
              <button type="submit" className="primary" disabled={submitting}>
                {submitting ? 'Saving...' : editing ? 'Save changes' : 'Register service'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {detail && (
        <Modal title={detail.name} onClose={() => setDetail(null)} wide>
          <div className="detail-meta-row">
            <Status value={detail.status} />
            <span>{detail.environment}</span>
            <span>{detail.type}</span>
            <span>v{detail.version || '1.0.0'}</span>
          </div>
          <p className="muted">{detail.description || 'No description provided'}</p>
          {detail.endpoint && (
            <p className="detail-endpoint">
              Endpoint: <code>{detail.endpoint}</code>
            </p>
          )}
          <div style={{ height: 220, marginTop: 14 }}>
            {detail.metrics?.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={detail.metrics.map((m) => ({
                    time: new Date(m.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    }),
                    latency: Math.round(m.responseTime || 0),
                    cpu: Math.round(m.cpu || 0),
                  }))}
                >
                  <XAxis dataKey="time" stroke="#64748b" />
                  <YAxis stroke="#64748b" />
                  <Tooltip
                    contentStyle={{
                      background: '#111827',
                      border: '1px solid #263248',
                      borderRadius: 10,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="latency"
                    name="Latency (ms)"
                    stroke="#06B6D4"
                    fill="#06B6D422"
                  />
                  <Area
                    type="monotone"
                    dataKey="cpu"
                    name="CPU (%)"
                    stroke="#8B5CF6"
                    fill="#8B5CF622"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <Empty label="No telemetry recorded for this service yet" />
            )}
          </div>
        </Modal>
      )}
    </>
  );
}

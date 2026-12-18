import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'react-hot-toast';
import { CheckCircle2, Clock3, FileText, Plus, Rocket, RotateCcw, XCircle } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocketEvent } from '../context/SocketContext';
import { Empty, ErrorState, Modal, PageHead, Status } from '../components/UI';

const DEPLOY_STATUSES = ['Queued', 'Running', 'Successful', 'Failed', 'Rolled Back'];
const ENVIRONMENTS = ['Production', 'Staging', 'Development'];

export default function DeploymentsPage() {
  const { user } = useAuth();
  const canManage = user?.role === 'Admin' || user?.role === 'DevOps Engineer';

  const [items, setItems] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [envFilter, setEnvFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [selected, setSelected] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    service: '',
    version: '2026.12.9',
    environment: 'Production',
    status: 'Queued',
  });

  const loadDeployments = useCallback(() => {
    api
      .get('/deployments', { params: { status: statusFilter, environment: envFilter } })
      .then((res) => {
        setError('');
        setItems(res.data.data || []);
      })
      .catch((err) => setError(err.response?.data?.message || 'Unable to load deployments'))
      .finally(() => setLoading(false));
  }, [statusFilter, envFilter]);

  useEffect(() => {
    loadDeployments();
  }, [loadDeployments]);

  useEffect(() => {
    api
      .get('/services')
      .then((res) => setServices(res.data.data || []))
      .catch(() => {});
  }, []);

  useSocketEvent('deployment.status.changed', loadDeployments);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.service || !form.version.trim()) {
      toast.error('Service and version are required');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/deployments', form);
      toast.success('Deployment queued');
      setShowCreate(false);
      loadDeployments();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not create deployment');
    } finally {
      setSubmitting(false);
    }
  };

  const updateStatus = async (id, nextStatus) => {
    try {
      const res = await api.put(`/deployments/${id}`, { status: nextStatus });
      toast.success('Deployment status updated');
      if (selected?._id === id) {
        setSelected(res.data.data);
      }
      loadDeployments();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update deployment');
    }
  };

  const triggerRollback = async (deployment) => {
    if (!window.confirm(`Roll back ${deployment.service?.name || 'service'} v${deployment.version}?`)) {
      return;
    }
    try {
      await api.post(`/deployments/${deployment._id}/rollback`);
      toast.success(`Rollback created for v${deployment.version}`);
      loadDeployments();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not roll back deployment');
    }
  };

  return (
    <>
      <PageHead
        title="Deployments"
        caption="Track pipeline progress and releases"
        action={
          canManage && (
            <button type="button" className="primary" onClick={() => setShowCreate(true)}>
              <Plus size={16} /> New deployment
            </button>
          )
        }
      />

      <div className="toolbar">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All statuses</option>
          {DEPLOY_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select value={envFilter} onChange={(e) => setEnvFilter(e.target.value)}>
          <option value="">All environments</option>
          {ENVIRONMENTS.map((env) => (
            <option key={env}>{env}</option>
          ))}
        </select>
      </div>

      {error && <ErrorState message={error} onRetry={loadDeployments} />}

      {!loading && !items.length ? (
        <div className="panel">
          <Empty label="No deployments match your filters" />
        </div>
      ) : (
        <div className="deployment-list">
          {items.map((d, i) => (
            <motion.article
              className="deployment-card"
              key={d._id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.04 }}
            >
              <div className="deployment-main">
                <div className="deploy-icon">
                  <Rocket size={18} />
                </div>
                <div>
                  <h3>{d.service?.name || 'Service'}</h3>
                  <p>
                    v{d.version} · {d.environment} · {d.initiator?.name || 'System'}
                    {d.rollbackOf?.version ? ` · Rollback of v${d.rollbackOf.version}` : ''}
                  </p>
                </div>
                <Status value={d.status} />
              </div>

              <div className="pipeline">
                {(d.stages || []).map((stage, j) => (
                  <div className={`stage ${stage.status?.toLowerCase()}`} key={`${d._id}-${stage.name}-${j}`}>
                    <div className="stage-dot">
                      {stage.status === 'Complete' ? (
                        <CheckCircle2 size={14} />
                      ) : stage.status === 'Failed' ? (
                        <XCircle size={14} />
                      ) : (
                        j + 1
                      )}
                    </div>
                    <span>{stage.name}</span>
                    {j < (d.stages?.length || 5) - 1 && <div className="stage-line" />}
                  </div>
                ))}
              </div>

              <div className="deployment-foot">
                <span>
                  <Clock3 size={14} /> {new Date(d.createdAt).toLocaleString()}
                </span>
                <div className="row-actions">
                  <button
                    type="button"
                    className="secondary small-btn"
                    onClick={() => setSelected(d)}
                  >
                    <FileText size={13} /> Logs
                  </button>
                  {canManage && !['Rolled Back', 'Queued'].includes(d.status) && !d.rollbackOf && (
                    <button
                      type="button"
                      className="secondary small-btn"
                      onClick={() => triggerRollback(d)}
                      title="Record rollback deployment"
                    >
                      <RotateCcw size={13} /> Rollback
                    </button>
                  )}
                  {canManage && (
                    <select
                      className="inline-select"
                      value={d.status}
                      onChange={(e) => updateStatus(d._id, e.target.value)}
                    >
                      {DEPLOY_STATUSES.map((st) => (
                        <option key={st}>{st}</option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      )}

      {showCreate && (
        <Modal title="Create deployment" onClose={() => setShowCreate(false)}>
          <form className="form-grid" onSubmit={submit}>
            <label className="span-2">
              Service
              <select
                value={form.service}
                onChange={(e) => setForm({ ...form, service: e.target.value })}
                required
              >
                <option value="">Select service</option>
                {services.map((s) => (
                  <option value={s._id} key={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Version
              <input
                value={form.version}
                onChange={(e) => setForm({ ...form, version: e.target.value })}
                required
              />
            </label>
            <label>
              Environment
              <select
                value={form.environment}
                onChange={(e) => setForm({ ...form, environment: e.target.value })}
              >
                {ENVIRONMENTS.map((env) => (
                  <option key={env}>{env}</option>
                ))}
              </select>
            </label>
            <label className="span-2">
              Initial status
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {DEPLOY_STATUSES.map((st) => (
                  <option key={st}>{st}</option>
                ))}
              </select>
            </label>
            <div className="modal-actions span-2">
              <button type="button" className="secondary" onClick={() => setShowCreate(false)}>
                Cancel
              </button>
              <button type="submit" className="primary" disabled={submitting}>
                {submitting ? 'Queuing...' : 'Queue deployment'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {selected && (
        <Modal
          title={`${selected.service?.name || 'Service'} · v${selected.version}`}
          onClose={() => setSelected(null)}
          wide
        >
          <div className="detail-meta-row">
            <Status value={selected.status} />
            <span>{selected.environment}</span>
            <span>Initiated by {selected.initiator?.name || 'System'}</span>
          </div>
          <div className="logs-box">
            {(selected.logs || []).map((log, idx) => (
              <div className={`log-line ${log.level || 'info'}`} key={log._id || idx}>
                <span>[{new Date(log.timestamp || selected.createdAt).toLocaleTimeString()}]</span>
                <b>{(log.level || 'info').toUpperCase()}</b>
                <span>{log.message}</span>
              </div>
            ))}
            {!selected.logs?.length && <p className="muted">No deployment logs recorded.</p>}
          </div>
        </Modal>
      )}
    </>
  );
}

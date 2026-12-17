import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Activity, Search } from 'lucide-react';
import api from '../services/api';
import { useSocketEvent } from '../context/SocketContext';
import { Empty, ErrorState, PageHead } from '../components/UI';

export default function ActivityLogsPage() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [entityType, setEntityType] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadActivity = useCallback(() => {
    setError('');
    api
      .get('/activity', { params: { search, entityType } })
      .then((res) => setItems(res.data.data || []))
      .catch((err) => setError(err.response?.data?.message || 'Unable to load activity logs'))
      .finally(() => setLoading(false));
  }, [search, entityType]);

  useEffect(() => {
    const timer = setTimeout(loadActivity, 200);
    return () => clearTimeout(timer);
  }, [loadActivity]);

  useSocketEvent('incident.created', loadActivity);
  useSocketEvent('incident.updated', loadActivity);
  useSocketEvent('incident.resolved', loadActivity);
  useSocketEvent('deployment.status.changed', loadActivity);
  useSocketEvent('service.status.changed', loadActivity);

  return (
    <>
      <PageHead title="Activity Logs" caption="Immutable operational audit timeline" />
      <div className="toolbar">
        <label className="global-search">
          <Search size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search activity..."
          />
        </label>
        <select value={entityType} onChange={(e) => setEntityType(e.target.value)}>
          <option value="">All entities</option>
          <option>Service</option>
          <option>Incident</option>
          <option>Deployment</option>
          <option>User</option>
          <option>System</option>
        </select>
      </div>

      {error && <ErrorState message={error} onRetry={loadActivity} />}

      <div className="timeline panel">
        {!loading &&
          items.map((a, i) => (
            <motion.div
              className="timeline-row"
              key={a._id}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: Math.min(i * 0.02, 0.3) }}
            >
              <div className="timeline-node">
                <Activity size={15} />
              </div>
              <div>
                <b>{a.action}</b>
                <p>{a.description}</p>
              </div>
              <div className="timeline-meta">
                <b>{a.user?.name || 'System'}</b>
                <span>{new Date(a.createdAt).toLocaleString()}</span>
              </div>
            </motion.div>
          ))}
        {!loading && !items.length && <Empty label="No activity records match your query" />}
      </div>
    </>
  );
}

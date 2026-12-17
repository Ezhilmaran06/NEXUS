import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { Empty } from '../UI';

function statusClass(status) {
  if (status === 'Healthy') return 'ok';
  if (status === 'Down') return 'err';
  return 'warn';
}

export default function ServiceStatusPanel({ services = [], loading = false }) {
  return (
    <motion.section
      className="panel service-status-panel"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.05 }}
    >
      <div className="panel-title">
        <div>
          <h3>Service & Pod Status</h3>
          <p>Live service health, CPU, memory & last telemetry check</p>
        </div>
        <Link to="/services" className="panel-link">
          Manage all
        </Link>
      </div>

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="skeleton" style={{ height: 48, borderRadius: 10 }} />
          ))}
        </div>
      ) : services.length === 0 ? (
        <Empty label="No services found" />
      ) : (
        <div className="svc-status-list">
          {services.map((svc, idx) => {
            const cls = statusClass(svc.status);
            const updatedAt = svc.telemetry?.lastUpdated || svc.updatedAt;
            return (
              <motion.div
                key={svc._id}
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.03 }}
              >
                <Link to="/services" className="svc-status-row">
                  <div className="svc-status-left">
                    <span className={`svc-pulse-dot ${cls}`} />
                    <div>
                      <b>{svc.name}</b>
                      <small>
                        {svc.environment} · {svc.status}
                      </small>
                    </div>
                  </div>

                  <div className="svc-status-metrics">
                    <div>
                      <span>CPU</span>
                      <b>{svc.telemetry?.cpu ?? 0}%</b>
                    </div>
                    <div>
                      <span>MEM</span>
                      <b>{svc.telemetry?.memory ?? 0}%</b>
                    </div>
                    <div className="svc-time-col">
                      <span>Checked</span>
                      <b>
                        {updatedAt
                          ? new Date(updatedAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '—'}
                      </b>
                    </div>
                    <ChevronRight size={14} className="svc-chevron" />
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      )}
    </motion.section>
  );
}

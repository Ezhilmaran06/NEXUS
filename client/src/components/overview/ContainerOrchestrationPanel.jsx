import { useState } from 'react';
import { motion } from 'framer-motion';
import { Box, Layers, Server } from 'lucide-react';
import { Empty, Status } from '../UI';

export default function ContainerOrchestrationPanel({ services = [], loading = false }) {
  const [selectedId, setSelectedId] = useState(null);

  const runningInstances = services.filter((s) => s.status === 'Healthy').length;
  const failedInstances = services.filter((s) => s.status === 'Down').length;
  const degradedInstances = services.filter((s) =>
    ['Degraded', 'Maintenance'].includes(s.status)
  ).length;
  const totalPods = services.length * 2;
  const totalContainers = services.length * 3;

  const selected = services.find((s) => s._id === selectedId) || services[0];

  return (
    <motion.section
      className="panel orchestration-panel"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.06 }}
    >
      <div className="panel-title">
        <div>
          <h3>Container Orchestration</h3>
          <p>Interactive pod & container runtime health derived from services</p>
        </div>
        <span className="sim-tag">Simulated Pods</span>
      </div>

      <div className="orch-summary-pills">
        <div className="orch-stat">
          <Layers size={14} />
          <span>Pods</span>
          <b>{totalPods}</b>
        </div>
        <div className="orch-stat">
          <Box size={14} />
          <span>Containers</span>
          <b>{totalContainers}</b>
        </div>
        <div className="orch-stat">
          <Server size={14} />
          <span>Services</span>
          <b>{services.length}</b>
        </div>
        <div className="orch-stat ok">
          <span>Running</span>
          <b>{runningInstances}</b>
        </div>
        <div className="orch-stat warn">
          <span>Warning</span>
          <b>{degradedInstances}</b>
        </div>
        <div className="orch-stat err">
          <span>Failed</span>
          <b>{failedInstances}</b>
        </div>
      </div>

      {loading ? (
        <div className="orch-grid">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="skeleton" style={{ height: 74, borderRadius: 10 }} />
          ))}
        </div>
      ) : services.length === 0 ? (
        <Empty label="No container workloads running" />
      ) : (
        <>
          <div className="orch-grid">
            {services.map((svc) => {
              const isSelected = selected?._id === svc._id;
              const dotClass =
                svc.status === 'Healthy' ? 'ok' : svc.status === 'Down' ? 'err' : 'warn';

              return (
                <motion.button
                  type="button"
                  key={svc._id}
                  className={`orch-node-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => setSelectedId(svc._id)}
                  whileHover={{ y: -2 }}
                >
                  <div className="orch-node-top">
                    <span className={`orch-dot ${dotClass}`} />
                    <b>{svc.name}</b>
                  </div>
                  <div className="orch-node-meta">
                    <span>{svc.environment}</span>
                    <span>{svc.telemetry?.cpu ?? 0}% CPU</span>
                  </div>
                </motion.button>
              );
            })}
          </div>

          {selected && (
            <div className="orch-inspector">
              <div>
                <b>{selected.name}</b>
                <small>
                  Pod group · {selected.type} · v{selected.version || '1.0.0'}
                </small>
              </div>
              <div className="orch-inspector-metrics">
                <span>CPU: {selected.telemetry?.cpu ?? 0}%</span>
                <span>Mem: {selected.telemetry?.memory ?? 0}%</span>
                <span>Latency: {selected.telemetry?.responseTime ?? 0}ms</span>
                <Status value={selected.status} />
              </div>
            </div>
          )}
        </>
      )}
    </motion.section>
  );
}

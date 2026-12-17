import { motion } from 'framer-motion';
import { CloudCog, Database, Network } from 'lucide-react';

export default function ClusterCard({ cluster, index = 0, compact = false }) {
  const isHealthy = cluster.status === 'Healthy';
  const Icon =
    cluster.name?.includes('Database')
      ? Database
      : cluster.name?.includes('Gateway')
        ? Network
        : CloudCog;

  return (
    <motion.article
      className="cluster-card"
      initial={{ opacity: 0, x: -18 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.4, delay: index * 0.1 }}
      whileHover={{ y: -2 }}
    >
      <div className="cluster-head">
        <div className="cluster-icon">
          <Icon size={16} />
        </div>
        <div className="cluster-title">
          <h4>{cluster.name}</h4>
          <small>{cluster.subtitle}</small>
        </div>
        <span className={`cluster-pill ${isHealthy ? 'healthy' : 'warning'}`}>
          <i /> {isHealthy ? 'healthy' : 'warning'}
        </span>
      </div>

      {!compact && (
        <>
          <div className="cluster-nodes-row">
            <span>Nodes</span>
            <div className="cluster-node-pills">
              <span className="node-badge healthy">{cluster.healthyNodes} healthy</span>
              <span className="node-badge warning">{cluster.warningNodes} warn</span>
              <span className="node-badge failed">{cluster.failedNodes ?? 0} failed</span>
            </div>
          </div>

          <div className="cluster-bar-group">
            <div className="cluster-bar-label">
              <span>CPU</span>
              <b>{cluster.cpu}%</b>
            </div>
            <div className="cluster-track">
              <motion.div
                className="cluster-fill cpu"
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, Math.max(0, cluster.cpu || 0))}%` }}
                transition={{ duration: 0.85, ease: 'easeOut' }}
              />
            </div>
          </div>

          <div className="cluster-bar-group">
            <div className="cluster-bar-label">
              <span>Memory</span>
              <b>{cluster.memory}%</b>
            </div>
            <div className="cluster-track">
              <motion.div
                className="cluster-fill memory"
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, Math.max(0, cluster.memory || 0))}%` }}
                transition={{ duration: 0.95, ease: 'easeOut', delay: 0.08 }}
              />
            </div>
          </div>
        </>
      )}
    </motion.article>
  );
}

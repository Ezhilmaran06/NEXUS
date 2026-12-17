import { motion } from 'framer-motion';
import { Activity, ArrowUpRight, X } from 'lucide-react';

export function PageHead({ title, caption, action }) {
  return (
    <div className="page-heading module-head">
      <div>
        <p className="eyebrow">NEXUS OPERATIONS</p>
        <h2>{title}</h2>
        <p className="muted">{caption}</p>
      </div>
      {action}
    </div>
  );
}

export function PanelTitle({ title, caption, action }) {
  return (
    <div className="panel-title">
      <div>
        <h3>{title}</h3>
        <p>{caption}</p>
      </div>
      {action}
    </div>
  );
}

export function MetricCard({ label, value, icon: Icon, color, trend, loading }) {
  return (
    <motion.div
      className="metric-card"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4 }}
    >
      <div className="metric-top">
        <div className="metric-icon" style={{ color, background: `${color}18` }}>
          <Icon size={20} />
        </div>
        {trend && (
          <span className="trend">
            <ArrowUpRight size={12} />
            {trend}
          </span>
        )}
      </div>
      {loading ? <div className="skeleton metric-skeleton" /> : <h3>{value ?? 0}</h3>}
      <p>{label}</p>
    </motion.div>
  );
}

export function Severity({ value }) {
  return <span className={`badge ${value?.toLowerCase() || ''}`}>{value}</span>;
}

export function Status({ value }) {
  return (
    <span className={`status ${value?.toLowerCase().replace(/ /g, '-') || ''}`}>
      <i /> {value}
    </span>
  );
}

export function Modal({ title, onClose, children, wide = false }) {
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.div
        className={`modal ${wide ? 'modal-wide' : ''}`}
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 12 }}
      >
        <div className="modal-head">
          <h3>{title}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>
        {children}
      </motion.div>
    </div>
  );
}

export function Empty({ label }) {
  return (
    <div className="empty">
      <Activity size={24} />
      <p>{label}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="panel error-banner">
      <p>{message || 'Unable to load data from server.'}</p>
      {onRetry && (
        <button type="button" className="secondary" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Cpu,
  Database,
  GitBranch,
  KeyRound,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Wifi,
  Zap,
} from 'lucide-react';
import { Severity } from '../UI';

const PATTERN_ICONS = {
  auth: KeyRound,
  api: Wifi,
  database: Database,
  deployments: GitBranch,
};

export default function OverviewInsights({ metrics = {}, errorPatterns = [], loading = false }) {
  const templates = [
    {
      id: 'scaling',
      title: 'Predictive Scaling',
      description: `Scale compute nodes when avg latency (${metrics.avgResponseTime ?? 0}ms) spikes.`,
      tag: (metrics.avgResponseTime ?? 0) > 250 ? 'Recommended' : 'Standby',
      icon: Cpu,
      to: '/services',
    },
    {
      id: 'recovery',
      title: 'Incident Recovery',
      description: `Auto-triage & escalate ${metrics.activeIncidents ?? 0} active operational incident(s).`,
      tag: (metrics.activeIncidents ?? 0) > 0 ? 'Active Trigger' : 'Ready',
      icon: Zap,
      to: '/incidents',
    },
    {
      id: 'rollback',
      title: 'Deployment Rollback',
      description: `Verify release health across ${metrics.totalDeployments ?? 0} pipeline runs (${metrics.successRate ?? 100}% pass).`,
      tag: (metrics.successRate ?? 100) < 90 ? 'Attention' : 'Armed',
      icon: RotateCcw,
      to: '/deployments',
    },
    {
      id: 'optimization',
      title: 'Infrastructure Optimization',
      description: `Inspect ${metrics.warningServices ?? 0} non-healthy service node(s) in topology map.`,
      tag: (metrics.warningServices ?? 0) > 0 ? 'Actionable' : 'Optimal',
      icon: Sparkles,
      to: '/infrastructure',
    },
  ];

  const maxPatternCount = Math.max(1, ...errorPatterns.map((p) => p.count || 0));

  return (
    <div className="insights-split-grid">
      <motion.section
        className="insight-panel"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.15 }}
      >
        <div className="insight-head">
          <div>
            <h3>AI-Suggested Automation Templates</h3>
            <p className="muted">Rule-based simulated workflow suggestions from live telemetry</p>
          </div>
          <span className="sim-tag">Simulated</span>
        </div>

        <div className="template-list">
          {templates.map((tpl, idx) => {
            const Icon = tpl.icon;
            return (
              <motion.div
                key={tpl.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.18 + idx * 0.05 }}
              >
                <Link to={tpl.to} className="template-row">
                  <div className="template-icon">
                    <Icon size={16} />
                  </div>
                  <div className="template-body">
                    <div className="template-title-row">
                      <b>{tpl.title}</b>
                      <span className="template-pill">{tpl.tag}</span>
                    </div>
                    <p>{tpl.description}</p>
                  </div>
                  <ArrowUpRight size={15} className="template-arrow" />
                </Link>
              </motion.div>
            );
          })}
        </div>
      </motion.section>

      <motion.section
        className="insight-panel"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.2 }}
      >
        <div className="insight-head">
          <div>
            <h3>AI-Detected Error Patterns</h3>
            <p className="muted">Pattern breakdown across MongoDB incidents & pipeline runs</p>
          </div>
          <span className="sim-tag">Estimated</span>
        </div>

        {loading ? (
          <div className="template-list">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="skeleton" style={{ height: 64, borderRadius: 12 }} />
            ))}
          </div>
        ) : (
          <div className="template-list">
            {errorPatterns.map((pat, idx) => {
              const Icon = PATTERN_ICONS[pat.key] || ShieldAlert;
              const pct = Math.round(((pat.count || 0) / maxPatternCount) * 100);
              const targetRoute = pat.key === 'deployments' ? '/deployments' : '/incidents';

              return (
                <motion.div
                  key={pat.key}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.2 + idx * 0.05 }}
                >
                  <Link to={targetRoute} className="pattern-row">
                    <div className="pattern-top">
                      <div className="pattern-left">
                        <div className="pattern-icon">
                          <Icon size={15} />
                        </div>
                        <div>
                          <b>{pat.title}</b>
                          <small>{pat.source}</small>
                        </div>
                      </div>
                      <div className="pattern-right">
                        <Severity value={pat.severity} />
                        <span className="pattern-count">{pat.count} events</span>
                      </div>
                    </div>
                    <div className="pattern-bar-track">
                      <motion.div
                        className="pattern-bar-fill"
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.max(8, pct)}%` }}
                        transition={{ duration: 0.8, delay: 0.25 + idx * 0.06 }}
                      />
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </motion.section>
    </div>
  );
}

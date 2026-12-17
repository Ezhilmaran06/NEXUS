import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MoreVertical } from 'lucide-react';

export default function SlaGaugeCard({ sla, loading }) {
  const metSla = Number(sla?.metSla ?? 0);
  const missedSla = Number(sla?.missedSla ?? 0);
  const availability = Number(sla?.availability ?? 0);

  // Semicircle arc length (r = 86 -> pi * 86 = 270.18)
  const radius = 86;
  const semiLength = Math.PI * radius;

  // Segment proportions matching the 3-segment visual gauge in reference
  const seg1Ratio = Math.min(0.42, Math.max(0.18, (missedSla / 100) * 1.4 || 0.34));
  const seg2Ratio = Math.min(0.32, Math.max(0.18, (metSla / 100) * 0.32 || 0.25));
  const seg3Ratio = Math.max(0.2, 0.92 - seg1Ratio - seg2Ratio);

  const seg1Len = semiLength * seg1Ratio;
  const seg2Len = semiLength * seg2Ratio;
  const seg3Len = semiLength * seg3Ratio;

  const gap = 14;

  return (
    <motion.section
      className="sla-card"
      initial={{ opacity: 0, x: 18 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.45, delay: 0.1 }}
    >
      <div className="sla-head">
        <h3>SLA Compliance</h3>
        <Link to="/analytics" className="icon-btn small" title="View reliability analytics">
          <MoreVertical size={15} />
        </Link>
      </div>

      <div className="sla-gauge-wrap">
        <svg viewBox="0 0 220 132" className="sla-gauge-svg" aria-label="SLA compliance semicircular gauge">
          <defs>
            <linearGradient id="slaAmber" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#FBBF24" />
            </linearGradient>
            <linearGradient id="slaGreen" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#84CC16" />
              <stop offset="100%" stopColor="#22C55E" />
            </linearGradient>
            <linearGradient id="slaPurple" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#D946EF" />
              <stop offset="100%" stopColor="#8B5CF6" />
            </linearGradient>
          </defs>

          {/* Background track */}
          <path
            d="M 24 112 A 86 86 0 0 1 196 112"
            fill="none"
            stroke="rgba(148, 163, 184, 0.1)"
            strokeWidth="20"
            strokeLinecap="round"
          />

          {/* Segment 1 (Warning / SLA Margin) */}
          <motion.path
            d="M 24 112 A 86 86 0 0 1 196 112"
            fill="none"
            stroke="url(#slaAmber)"
            strokeWidth="20"
            strokeLinecap="round"
            strokeDasharray={`${Math.max(10, seg1Len - gap)} ${semiLength}`}
            initial={{ strokeDashoffset: seg1Len }}
            animate={{ strokeDashoffset: 0 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
          />

          {/* Segment 2 (Healthy / Availability Target) */}
          <motion.path
            d="M 24 112 A 86 86 0 0 1 196 112"
            fill="none"
            stroke="url(#slaGreen)"
            strokeWidth="20"
            strokeLinecap="round"
            strokeDasharray={`${Math.max(10, seg2Len - gap)} ${semiLength}`}
            initial={{ strokeDashoffset: semiLength }}
            animate={{ strokeDashoffset: -(seg1Len + 4) }}
            transition={{ duration: 1.0, ease: 'easeOut', delay: 0.12 }}
          />

          {/* Segment 3 (SLA Achieved / Violet Glow) */}
          <motion.path
            d="M 24 112 A 86 86 0 0 1 196 112"
            fill="none"
            stroke="url(#slaPurple)"
            strokeWidth="20"
            strokeLinecap="round"
            strokeDasharray={`${Math.max(10, seg3Len)} ${semiLength}`}
            initial={{ strokeDashoffset: semiLength }}
            animate={{ strokeDashoffset: -(seg1Len + seg2Len + 8) }}
            transition={{ duration: 1.1, ease: 'easeOut', delay: 0.22 }}
          />
        </svg>

        <div className="sla-center-readout">
          {loading ? (
            <div className="skeleton" style={{ width: 64, height: 22, borderRadius: 6 }} />
          ) : (
            <>
              <b>{metSla}%</b>
              <small>SLA Target</small>
            </>
          )}
        </div>
      </div>

      <div className="sla-breakdown">
        <div className="sla-row">
          <span>
            <i style={{ background: '#A855F7' }} /> Met SLA
          </span>
          <b>{loading ? '—' : `${metSla}%`}</b>
        </div>
        <div className="sla-row">
          <span>
            <i style={{ background: '#F59E0B' }} /> Missed SLA
          </span>
          <b>{loading ? '—' : `${missedSla}%`}</b>
        </div>
        <div className="sla-row">
          <span>
            <i style={{ background: '#22C55E' }} /> Availability
          </span>
          <b>{loading ? '—' : `${availability}%`}</b>
        </div>
      </div>
    </motion.section>
  );
}

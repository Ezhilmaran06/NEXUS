import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

function useCountUp(target, decimals = 0, duration = 850) {
  const numericTarget = Number.isFinite(Number(target)) ? Number(target) : 0;
  const [display, setDisplay] = useState(0);
  const prevRef = useRef(0);

  useEffect(() => {
    const startVal = prevRef.current;
    const startTime = performance.now();
    let rafId = 0;

    const step = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startVal + (numericTarget - startVal) * eased;
      setDisplay(Number(current.toFixed(decimals)));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        prevRef.current = numericTarget;
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [numericTarget, decimals, duration]);

  return display;
}

const MATRIX_COLS = [
  [3, 5, 4, 6, 3, 2, 5, 4, 6, 3, 5, 4, 2, 6, 4, 3, 5, 4, 6, 3, 2, 5, 4],
  [2, 4, 6, 3, 5, 4, 2, 5, 6, 4, 3, 6, 4, 2, 5, 3, 4, 6, 3, 5, 2, 4, 5],
  [4, 2, 5, 3, 6, 4, 3, 5, 2, 4, 6, 3, 5, 4, 2, 6, 3, 5, 4, 2, 4, 6, 3],
  [5, 4, 6, 5, 3, 4, 6, 5, 4, 6, 5, 3, 4, 6, 5, 4, 6, 5, 3, 4, 6, 5, 4],
];

export default function HeroMetricCard({
  title,
  value,
  suffix = '',
  decimals = 0,
  padZero = false,
  delta,
  deltaPositive = true,
  subtitle,
  icon: Icon,
  loading = false,
  index = 0,
  badge,
}) {
  const animated = useCountUp(loading ? 0 : value, decimals);
  const formatted = padZero && animated < 10 ? `0${animated}` : animated;
  const cols = MATRIX_COLS[index % MATRIX_COLS.length];

  return (
    <motion.article
      className="hero-metric-card"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.08 }}
      whileHover={{ y: -4 }}
    >
      <div className="hero-metric-top">
        <div>
          <span className="hero-metric-label">{title}</span>
          {badge && <span className="sim-tag">{badge}</span>}
        </div>
        <div className="hero-metric-icon">{Icon && <Icon size={17} />}</div>
      </div>

      {loading ? (
        <div className="skeleton" style={{ height: 38, width: '58%', marginTop: 14, borderRadius: 8 }} />
      ) : (
        <div className="hero-metric-value-row">
          <h3>
            {formatted}
            {suffix}
          </h3>
          {delta && (
            <span className={`hero-metric-delta ${deltaPositive ? 'up' : 'warn'}`}>
              {delta}
            </span>
          )}
        </div>
      )}

      <p className="hero-metric-sub">{subtitle}</p>

      <div className="dot-matrix-bars" aria-hidden="true">
        {cols.map((heightCount, cIdx) => (
          <div className="dot-col" key={cIdx}>
            {Array.from({ length: 6 }).map((_, rIdx) => {
              const active = 6 - rIdx <= heightCount;
              return (
                <span
                  key={rIdx}
                  className={active ? 'dot active' : 'dot'}
                  style={
                    active
                      ? {
                          animationDelay: `${((cIdx + rIdx) % 7) * 0.22}s`,
                        }
                      : undefined
                  }
                />
              );
            })}
          </div>
        ))}
      </div>
    </motion.article>
  );
}

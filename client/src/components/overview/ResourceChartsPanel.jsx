import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Empty } from '../UI';

const TABS = [
  { id: 'compute', label: 'CPU & Memory' },
  { id: 'network', label: 'Network I/O & Traffic' },
  { id: 'disk', label: 'Disk & Latency' },
];

const RANGES = ['1h', '6h', '24h'];

export default function ResourceChartsPanel({
  telemetrySeries = [],
  range = '24h',
  onRangeChange,
  loading = false,
}) {
  const [activeTab, setActiveTab] = useState('compute');

  return (
    <motion.section
      className="panel resource-charts-panel"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="panel-title resource-head">
        <div>
          <div className="title-with-badge">
            <h3>Resource Utilization Telemetry</h3>
            <span className="sim-tag">Simulated Telemetry</span>
          </div>
          <p>Aggregated compute, memory, network I/O, disk & traffic across services</p>
        </div>

        <div className="chart-controls">
          <div className="segmented-tabs">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={activeTab === t.id ? 'active' : ''}
                onClick={() => setActiveTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="segmented-tabs">
            {RANGES.map((r) => (
              <button
                key={r}
                type="button"
                className={range === r ? 'active' : ''}
                onClick={() => onRangeChange?.(r)}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="resource-chart-body">
        {loading ? (
          <div className="skeleton" style={{ height: 250, borderRadius: 12 }} />
        ) : telemetrySeries.length === 0 ? (
          <Empty label="No telemetry points in selected time range" />
        ) : (
          <ResponsiveContainer width="100%" height={255}>
            {activeTab === 'compute' ? (
              <AreaChart data={telemetrySeries}>
                <defs>
                  <linearGradient id="cpuGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#06B6D4" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="memGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#A855F7" stopOpacity={0.42} />
                    <stop offset="95%" stopColor="#A855F7" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
                <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} unit="%" />
                <Tooltip
                  contentStyle={{
                    background: '#0d1220',
                    border: '1px solid rgba(168,85,247,0.3)',
                    borderRadius: 10,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="cpu"
                  name="CPU Usage (%)"
                  stroke="#06B6D4"
                  strokeWidth={2.4}
                  fill="url(#cpuGrad)"
                  activeDot={{ r: 5, fill: '#22D3EE', stroke: '#fff', strokeWidth: 1.5 }}
                />
                <Area
                  type="monotone"
                  dataKey="memory"
                  name="Memory Usage (%)"
                  stroke="#A855F7"
                  strokeWidth={2.4}
                  fill="url(#memGrad)"
                  activeDot={{ r: 5, fill: '#C084FC', stroke: '#fff', strokeWidth: 1.5 }}
                />
              </AreaChart>
            ) : activeTab === 'network' ? (
              <AreaChart data={telemetrySeries}>
                <defs>
                  <linearGradient id="netInGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22C55E" stopOpacity={0.42} />
                    <stop offset="95%" stopColor="#22C55E" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="netOutGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#06B6D4" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
                <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    background: '#0d1220',
                    border: '1px solid rgba(6,182,212,0.3)',
                    borderRadius: 10,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="networkIn"
                  name="Network In (MB/s)"
                  stroke="#22C55E"
                  strokeWidth={2.2}
                  fill="url(#netInGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="networkOut"
                  name="Network Out (MB/s)"
                  stroke="#06B6D4"
                  strokeWidth={2.2}
                  fill="url(#netOutGrad)"
                />
              </AreaChart>
            ) : (
              <AreaChart data={telemetrySeries}>
                <defs>
                  <linearGradient id="diskGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#F59E0B" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="latGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
                <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    background: '#0d1220',
                    border: '1px solid rgba(245,158,11,0.3)',
                    borderRadius: 10,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="disk"
                  name="Disk Utilization (%)"
                  stroke="#F59E0B"
                  strokeWidth={2.2}
                  fill="url(#diskGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="responseTime"
                  name="Avg Response (ms)"
                  stroke="#8B5CF6"
                  strokeWidth={2.2}
                  fill="url(#latGrad)"
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        )}
      </div>
    </motion.section>
  );
}

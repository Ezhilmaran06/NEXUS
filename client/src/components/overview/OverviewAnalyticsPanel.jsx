import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../../services/api';
import { useSocketEvent } from '../../context/SocketContext';
import { Empty } from '../UI';

const DONUT_COLORS = ['#EF4444', '#F59E0B', '#06B6D4', '#A855F7'];

export default function OverviewAnalyticsPanel({
  services = [],
  sla = {},
  initialEnvironment = '',
}) {
  const [windowRange, setWindowRange] = useState('30d');
  const [environment, setEnvironment] = useState(initialEnvironment);
  const [serviceId, setServiceId] = useState('');
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(() => {
    api
      .get('/analytics', {
        params: {
          window: windowRange,
          ...(environment && { environment }),
          ...(serviceId && { service: serviceId }),
        },
      })
      .then((res) => setAnalytics(res.data.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [windowRange, environment, serviceId]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useSocketEvent('incident.created', loadAnalytics);
  useSocketEvent('incident.resolved', loadAnalytics);
  useSocketEvent('deployment.status.changed', loadAnalytics);

  const severityData = (analytics?.severity || []).filter((s) => s.value > 0);
  const donutData = severityData.length ? severityData : [{ name: 'No Incidents', value: 1 }];

  const deployments = analytics?.deployments || [];
  const deploySummary = [
    {
      name: 'Successful',
      count: deployments.filter((d) => d.status === 'Successful').length,
      fill: '#22C55E',
    },
    {
      name: 'Running',
      count: deployments.filter((d) => ['Running', 'Queued'].includes(d.status)).length,
      fill: '#06B6D4',
    },
    {
      name: 'Failed',
      count: deployments.filter((d) => d.status === 'Failed').length,
      fill: '#EF4444',
    },
    {
      name: 'Rolled Back',
      count: deployments.filter((d) => d.status === 'Rolled Back').length,
      fill: '#F59E0B',
    },
  ];

  const rawMetrics = analytics?.metrics || [];
  const step = Math.max(1, Math.floor(rawMetrics.length / 20));
  const trafficSeries = rawMetrics
    .filter((_, i) => i % step === 0)
    .map((m) => ({
      time: new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      traffic: Math.round(m.requestCount || 0),
      uptime: Number((m.uptime || 0).toFixed(2)),
    }));

  return (
    <motion.section
      className="panel analytics-command-panel"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.08 }}
    >
      <div className="panel-title analytics-head">
        <div>
          <h3>Operational Analytics</h3>
          <p>Incident frequency, SLA compliance, deployment success, MTTR & traffic</p>
        </div>

        <div className="analytics-filters">
          <select
            value={windowRange}
            onChange={(e) => setWindowRange(e.target.value)}
            aria-label="Analytics date window"
          >
            <option value="24h">Last 24h</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </select>

          <select
            value={environment}
            onChange={(e) => setEnvironment(e.target.value)}
            aria-label="Analytics environment filter"
          >
            <option value="">All environments</option>
            <option value="Production">Production</option>
            <option value="Staging">Staging</option>
            <option value="Development">Development</option>
          </select>

          <select
            value={serviceId}
            onChange={(e) => setServiceId(e.target.value)}
            aria-label="Analytics service filter"
          >
            <option value="">All services</option>
            {services.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="analytics-kpi-strip">
        <div className="kpi-chip">
          <span>SLA Compliance</span>
          <b>{sla?.metSla ?? 0}%</b>
        </div>
        <div className="kpi-chip">
          <span>Deployment Success</span>
          <b>{analytics?.successRate ?? 100}%</b>
        </div>
        <div className="kpi-chip">
          <span>Service Availability</span>
          <b>{sla?.availability ?? 100}%</b>
        </div>
        <div className="kpi-chip">
          <span>Mean Time to Recovery</span>
          <b>{analytics?.mttr ?? 0}h</b>
        </div>
        <div className="kpi-chip">
          <span>Incident Frequency</span>
          <b>{analytics?.totalIncidents ?? 0}</b>
        </div>
      </div>

      {loading ? (
        <div className="skeleton" style={{ height: 220, borderRadius: 12 }} />
      ) : (
        <div className="analytics-charts-grid">
          <div className="analytics-subcard">
            <div className="subcard-head">
              <b>Incident Severity Distribution</b>
              <div className="inline-legend">
                {donutData.map((d, i) => (
                  <span key={d.name}>
                    <i
                      style={{
                        background: severityData.length
                          ? DONUT_COLORS[i % DONUT_COLORS.length]
                          : '#22C55E',
                      }}
                    />
                    {d.name} ({severityData.length ? d.value : 0})
                  </span>
                ))}
              </div>
            </div>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={donutData}
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {donutData.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={
                        severityData.length
                          ? DONUT_COLORS[idx % DONUT_COLORS.length]
                          : '#22C55E'
                      }
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: '#0d1220',
                    border: '1px solid rgba(168,85,247,0.3)',
                    borderRadius: 10,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="analytics-subcard">
            <div className="subcard-head">
              <b>Deployment Outcomes</b>
              <small>{analytics?.frequency ?? 0} runs in window</small>
            </div>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={deploySummary}>
                <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                <YAxis allowDecimals={false} stroke="#64748b" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    background: '#0d1220',
                    border: '1px solid rgba(6,182,212,0.3)',
                    borderRadius: 10,
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {deploySummary.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="analytics-subcard">
            <div className="subcard-head">
              <b>Network Request Traffic</b>
              <span className="sim-tag">Simulated</span>
            </div>
            {trafficSeries.length ? (
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={trafficSeries}>
                  <defs>
                    <linearGradient id="trafficGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#06B6D4" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="time" stroke="#64748b" fontSize={10} />
                  <YAxis stroke="#64748b" fontSize={10} />
                  <Tooltip
                    contentStyle={{
                      background: '#0d1220',
                      border: '1px solid rgba(6,182,212,0.3)',
                      borderRadius: 10,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="traffic"
                    name="Requests / interval"
                    stroke="#06B6D4"
                    strokeWidth={2.2}
                    fill="url(#trafficGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <Empty label="No traffic samples for filter" />
            )}
          </div>
        </div>
      )}
    </motion.section>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import {
  Bar,
  BarChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, ArrowUpRight, Clock3, Rocket, TriangleAlert } from 'lucide-react';
import api from '../services/api';
import { useSocketEvent } from '../context/SocketContext';
import { ErrorState, MetricCard, PanelTitle, PageHead } from '../components/UI';

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(() => {
    api
      .get('/analytics')
      .then((res) => {
        setError('');
        setData(res.data.data);
      })
      .catch((err) => setError(err.response?.data?.message || 'Unable to load analytics'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useSocketEvent('incident.created', loadAnalytics);
  useSocketEvent('incident.resolved', loadAnalytics);
  useSocketEvent('deployment.status.changed', loadAnalytics);

  const rawMetrics = data?.metrics || [];
  const step = Math.max(1, Math.floor(rawMetrics.length / 30));
  const trend = rawMetrics
    .filter((_, i) => i % step === 0)
    .map((m) => ({
      name: new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      response: Math.round(m.responseTime || 0),
      uptime: Number((m.uptime || 0).toFixed(2)),
    }));

  const exportReport = () => {
    if (!data) {
      toast.error('No analytics data loaded to export');
      return;
    }
    const report = {
      generatedAt: new Date().toISOString(),
      summary: {
        mttrHours: data.mttr,
        deploymentSuccessRate: data.successRate,
        deploymentFrequency: data.frequency,
        totalIncidents: data.totalIncidents ?? data.incidents?.length ?? 0,
      },
      severityDistribution: data.severity,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexus-analytics-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Analytics report exported');
  };

  return (
    <>
      <PageHead
        title="Analytics"
        caption="Operational performance and reliability intelligence"
        action={
          <button type="button" className="secondary" onClick={exportReport}>
            <ArrowUpRight size={15} /> Export report
          </button>
        }
      />

      {error && <ErrorState message={error} onRetry={loadAnalytics} />}

      <div className="metrics-grid four">
        <MetricCard
          label="MTTR"
          value={`${data?.mttr ?? 0}h`}
          icon={Clock3}
          color="#8B5CF6"
          loading={loading}
        />
        <MetricCard
          label="Deployment Success"
          value={`${data?.successRate ?? 0}%`}
          icon={Rocket}
          color="#22C55E"
          loading={loading}
        />
        <MetricCard
          label="Deployment Frequency"
          value={data?.frequency ?? 0}
          icon={Activity}
          color="#06B6D4"
          loading={loading}
        />
        <MetricCard
          label="Total Incidents"
          value={data?.totalIncidents ?? data?.incidents?.length ?? 0}
          icon={TriangleAlert}
          color="#EF4444"
          loading={loading}
        />
      </div>

      <div className="dashboard-grid">
        <section className="panel span-2">
          <PanelTitle title="Response Time History" caption="Simulated service telemetry" />
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trend}>
              <XAxis dataKey="name" stroke="#64748b" />
              <YAxis stroke="#64748b" />
              <Tooltip
                contentStyle={{ background: '#111827', border: '1px solid #263248', borderRadius: 10 }}
              />
              <Line type="monotone" dataKey="response" name="Response (ms)" stroke="#8B5CF6" strokeWidth={3} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </section>

        <section className="panel">
          <PanelTitle title="Severity Distribution" caption="All recorded incidents" />
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data?.severity || []}>
              <XAxis dataKey="name" stroke="#64748b" />
              <YAxis allowDecimals={false} stroke="#64748b" />
              <Tooltip
                contentStyle={{ background: '#111827', border: '1px solid #263248', borderRadius: 10 }}
              />
              <Bar dataKey="value" fill="#06B6D4" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </section>
      </div>
    </>
  );
}

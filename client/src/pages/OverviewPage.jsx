import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ChevronRight,
  Cpu,
  Globe2,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react';
import api from '../services/api';
import { useSocketEvent } from '../context/SocketContext';
import { Empty, ErrorState, PanelTitle } from '../components/UI';
import HeroGlobe from '../components/overview/HeroGlobe';
import ClusterCard from '../components/overview/ClusterCard';
import SlaGaugeCard from '../components/overview/SlaGaugeCard';
import HeroMetricCard from '../components/overview/HeroMetricCard';
import TopologyMapPanel from '../components/overview/TopologyMapPanel';
import ServiceStatusPanel from '../components/overview/ServiceStatusPanel';
import ResourceChartsPanel from '../components/overview/ResourceChartsPanel';
import ContainerOrchestrationPanel from '../components/overview/ContainerOrchestrationPanel';
import DeploymentPipelinePanel from '../components/overview/DeploymentPipelinePanel';
import OverviewAnalyticsPanel from '../components/overview/OverviewAnalyticsPanel';
import OverviewInsights from '../components/overview/OverviewInsights';

export default function OverviewPage() {
  const [environment, setEnvironment] = useState('');
  const [range, setRange] = useState('24h');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(() => {
    api
      .get('/dashboard', {
        params: {
          ...(environment && { environment }),
          range,
        },
      })
      .then((res) => {
        setError('');
        setData(res.data.data);
      })
      .catch((err) => setError(err.response?.data?.message || 'Unable to load dashboard overview'))
      .finally(() => setLoading(false));
  }, [environment, range]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useSocketEvent('incident.created', loadDashboard);
  useSocketEvent('incident.updated', loadDashboard);
  useSocketEvent('incident.resolved', loadDashboard);
  useSocketEvent('incident.deleted', loadDashboard);
  useSocketEvent('deployment.status.changed', loadDashboard);
  useSocketEvent('service.status.changed', loadDashboard);
  useSocketEvent('service.deleted', loadDashboard);
  useSocketEvent('telemetry.updated', loadDashboard);

  const m = data?.metrics || {};
  const services = data?.services || [];
  const clusters = data?.clusters || [];
  const deployments = data?.deployments || [];
  const recentIncidents = data?.recentIncidents || [];
  const recentActivity = data?.recentActivity || [];

  return (
    <div className="overview-command-center">
      {error && <ErrorState message={error} onRetry={loadDashboard} />}

      {/* 1. Cinematic Hero Command Stage */}
      <motion.section
        className="nexus-hero"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="hero-top-bar">
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              REAL-TIME DEVOPS INTELLIGENCE
            </p>
            <h2 className="hero-title">Dashboard Overview</h2>
            <p className="hero-subtitle">
              Real-time infrastructure health, live topology, and operational intelligence
            </p>
          </div>

          <div className="hero-header-controls">
            <label className="env-selector-wrap">
              <Globe2 size={14} />
              <select
                value={environment}
                onChange={(e) => setEnvironment(e.target.value)}
                aria-label="Environment selector"
              >
                <option value="">All Environments</option>
                <option value="Production">Production</option>
                <option value="Staging">Staging</option>
                <option value="Development">Development</option>
              </select>
            </label>
            <div className="live-badge">
              <span className="pulse" /> Live · {m.avgResponseTime ?? 0}ms avg
            </div>
          </div>
        </div>

        <div className="hero-stage-grid">
          <div className="hero-clusters-col">
            {loading ? (
              <>
                <div className="cluster-card skeleton" style={{ height: 185 }} />
                <div className="cluster-card skeleton" style={{ height: 74 }} />
              </>
            ) : (
              clusters.map((cluster, idx) => (
                <ClusterCard
                  key={cluster.name}
                  cluster={cluster}
                  index={idx}
                  compact={idx === 2}
                />
              ))
            )}
          </div>

          <div className="hero-globe-col">
            <HeroGlobe services={services} />
          </div>

          <div className="hero-sla-col">
            <SlaGaugeCard sla={data?.sla} loading={loading} />
          </div>
        </div>
      </motion.section>

      {/* 2. Four Animated Metric Cards */}
      <section className="hero-metrics-row" aria-label="Primary operational metrics">
        <HeroMetricCard
          title="Production Cluster Health"
          value={m.clusterHealthPct ?? 0}
          suffix="%"
          delta={`${m.healthyServices ?? 0}/${m.totalServices ?? 0} healthy`}
          deltaPositive={(m.warningServices ?? 0) === 0 && (m.failedServices ?? 0) === 0}
          subtitle={`${m.warningServices ?? 0} warning · ${m.failedServices ?? 0} failed`}
          icon={Activity}
          loading={loading}
          index={0}
        />
        <HeroMetricCard
          title="Active Incidents"
          value={m.activeIncidents ?? 0}
          padZero
          delta={`${m.criticalIncidents ?? 0} critical`}
          deltaPositive={(m.criticalIncidents ?? 0) === 0}
          subtitle="Open & investigating events"
          icon={TriangleAlert}
          loading={loading}
          index={1}
        />
        <HeroMetricCard
          title="Predicted Failures"
          value={m.estimatedFailures ?? 0}
          padZero
          badge="Simulated"
          delta="Next 24h"
          deltaPositive={(m.estimatedFailures ?? 0) <= 2}
          subtitle="Estimated from degraded nodes"
          icon={Cpu}
          loading={loading}
          index={2}
        />
        <HeroMetricCard
          title="System Uptime"
          value={m.availability ?? 0}
          suffix="%"
          decimals={2}
          delta={`${m.successRate ?? 100}% deploy pass`}
          deltaPositive
          subtitle="Live telemetry average"
          icon={ShieldCheck}
          loading={loading}
          index={3}
        />
      </section>

      {/* 3. Interactive Topology Map + Service & Pod Status Panel */}
      <div className="command-split-topology">
        <TopologyMapPanel services={services} height={420} compactHeader />
        <ServiceStatusPanel services={services} loading={loading} />
      </div>

      {/* 4. Resource Monitoring Charts + Interactive Container Orchestration */}
      <div className="command-split-equal">
        <ResourceChartsPanel
          telemetrySeries={data?.telemetrySeries || []}
          range={range}
          onRangeChange={setRange}
          loading={loading}
        />
        <ContainerOrchestrationPanel services={services} loading={loading} />
      </div>

      {/* 5. Animated 6-Stage Deployment Pipeline Tracking */}
      <DeploymentPipelinePanel deployments={deployments} loading={loading} />

      {/* 6. Advanced Operational Analytics Panel */}
      <OverviewAnalyticsPanel
        key={environment || 'all'}
        services={services}
        sla={data?.sla}
        initialEnvironment={environment}
      />

      {/* 7. Automation Templates & Error Patterns (Simulated/Estimated) */}
      <OverviewInsights
        metrics={m}
        errorPatterns={data?.errorPatterns || []}
        loading={loading}
      />

      {/* 8. Live Incidents & Audited Activity Feed */}
      <div className="command-split-equal">
        <section className="panel">
          <PanelTitle
            title="Active Incident Feed"
            caption="Highest priority events from MongoDB"
            action={
              <Link to="/incidents" className="panel-link">
                View all
              </Link>
            }
          />
          <div className="incident-list">
            {recentIncidents.slice(0, 5).map((inc) => (
              <Link to="/incidents" className="incident-row" key={inc._id}>
                <div className={`incident-severity ${inc.severity?.toLowerCase()}`} />
                <div>
                  <b>{inc.title}</b>
                  <p>
                    {inc.service?.name || 'Platform'} · {inc.status}
                  </p>
                </div>
                <ChevronRight size={15} />
              </Link>
            ))}
            {!recentIncidents.length && <Empty label="No active incidents" />}
          </div>
        </section>

        <section className="panel">
          <PanelTitle
            title="Recent Operational Activity"
            caption="Audited system and team events"
            action={
              <Link to="/activity" className="panel-link">
                Full timeline
              </Link>
            }
          />
          <div className="overview-activity-col">
            {recentActivity.slice(0, 5).map((act) => (
              <div className="overview-activity-item" key={act._id}>
                <div className="timeline-node">
                  <Activity size={14} />
                </div>
                <div>
                  <b>{act.action}</b>
                  <p>{act.description}</p>
                </div>
                <small>{new Date(act.createdAt).toLocaleTimeString()}</small>
              </div>
            ))}
            {!recentActivity.length && <Empty label="No activity logged yet" />}
          </div>
        </section>
      </div>
    </div>
  );
}

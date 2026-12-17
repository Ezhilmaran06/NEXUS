const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const Service = require('../models/Service');
const Incident = require('../models/Incident');
const Deployment = require('../models/Deployment');
const Metric = require('../models/Metric');
const Activity = require('../models/ActivityLog');

router.use(authenticate);

function getRangeHours(range) {
  if (range === '1h') return 1;
  if (range === '6h') return 6;
  if (range === '7d') return 168;
  return 24;
}

function summarizeCluster(name, subtitle, matchedServices, latestMetrics) {
  const ids = new Set(matchedServices.map((s) => String(s._id)));
  const clusterMetrics = latestMetrics.filter((m) => ids.has(String(m.service)));
  const healthyNodes = matchedServices.filter((s) => s.status === 'Healthy').length;
  const failedNodes = matchedServices.filter((s) => s.status === 'Down').length;
  const warningNodes = matchedServices.filter((s) =>
    ['Degraded', 'Maintenance'].includes(s.status)
  ).length;

  const avgCpu = clusterMetrics.length
    ? Math.round(clusterMetrics.reduce((acc, m) => acc + (m.cpu || 0), 0) / clusterMetrics.length)
    : 0;
  const avgMemory = clusterMetrics.length
    ? Math.round(
        clusterMetrics.reduce((acc, m) => acc + (m.memory || 0), 0) / clusterMetrics.length
      )
    : 0;

  let status = 'Healthy';
  if (failedNodes > 0) {
    status = 'Critical';
  } else if (warningNodes > 0) {
    status = 'Warning';
  }

  return {
    name,
    subtitle,
    status,
    totalNodes: matchedServices.length,
    healthyNodes,
    warningNodes,
    failedNodes,
    cpu: avgCpu,
    memory: avgMemory,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const activeStatuses = ['Open', 'Investigating', 'Identified'];
    const { environment, range = '24h' } = req.query;
    const serviceQuery = environment ? { environment } : {};

    const services = await Service.find(serviceQuery).populate('owner', 'name').sort('-createdAt');
    const serviceIds = services.map((s) => s._id);

    const incidentQuery = environment ? { service: { $in: serviceIds } } : {};
    const deployQuery = environment ? { environment } : {};
    const sinceDate = new Date(Date.now() - getRangeHours(range) * 3600000);
    const metricQuery = {
      ...(environment ? { service: { $in: serviceIds } } : {}),
      timestamp: { $gte: sinceDate },
    };

    const [
      allIncidents,
      recentIncidents,
      allDeployments,
      deployments,
      recentActivity,
      rangeMetrics,
    ] = await Promise.all([
      Incident.find(incidentQuery).select('title severity status service createdAt resolvedAt'),
      Incident.find({ ...incidentQuery, status: { $in: activeStatuses } })
        .populate('service', 'name status')
        .populate('assignedTo', 'name role')
        .sort('-createdAt')
        .limit(8),
      Deployment.find(deployQuery).select('status environment createdAt'),
      Deployment.find(deployQuery)
        .populate('service', 'name type')
        .populate('initiator', 'name role')
        .sort('-createdAt')
        .limit(8),
      Activity.find().populate('user', 'name role').sort('-createdAt').limit(12),
      Metric.find(metricQuery).sort('-timestamp').limit(300),
    ]);

    const latestMetrics =
      rangeMetrics.length > 0
        ? rangeMetrics
        : await Metric.find(environment ? { service: { $in: serviceIds } } : {})
            .sort('-timestamp')
            .limit(160);

    // Map latest single metric snapshot per service for Service/Pod status panel & Topology
    const latestByService = new Map();
    for (const m of latestMetrics) {
      const key = String(m.service);
      if (!latestByService.has(key)) {
        latestByService.set(key, m);
      }
    }

    const enrichedServices = services.map((svc) => {
      const m = latestByService.get(String(svc._id));
      return {
        ...svc.toObject(),
        telemetry: {
          cpu: m ? Math.round(m.cpu || 0) : 0,
          memory: m ? Math.round(m.memory || 0) : 0,
          responseTime: m ? Math.round(m.responseTime || 0) : 0,
          requestCount: m ? Math.round(m.requestCount || 0) : 0,
          errorRate: m ? Number((m.errorRate || 0).toFixed(2)) : 0,
          uptime: m ? Number((m.uptime || 0).toFixed(2)) : svc.status === 'Down' ? 0 : 99.5,
          lastUpdated: m?.timestamp || svc.updatedAt,
          simulated: true,
        },
      };
    });

    // Build chronological aggregated telemetry series for Resource Usage charts
    const buckets = new Map();
    for (const m of latestMetrics.slice().reverse()) {
      const d = new Date(m.timestamp);
      const label =
        range === '1h'
          ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const key = `${d.getHours()}:${Math.floor(d.getMinutes() / 15)}`;
      if (!buckets.has(key)) {
        buckets.set(key, {
          time: label,
          cpuSum: 0,
          memSum: 0,
          reqSum: 0,
          rtSum: 0,
          errSum: 0,
          count: 0,
        });
      }
      const b = buckets.get(key);
      b.cpuSum += m.cpu || 0;
      b.memSum += m.memory || 0;
      b.reqSum += m.requestCount || 0;
      b.rtSum += m.responseTime || 0;
      b.errSum += m.errorRate || 0;
      b.count += 1;
    }

    const telemetrySeries = Array.from(buckets.values())
      .slice(-18)
      .map((b) => {
        const avgCpu = Math.round(b.cpuSum / b.count);
        const avgMem = Math.round(b.memSum / b.count);
        const avgRt = Math.round(b.rtSum / b.count);
        const avgReq = Math.round(b.reqSum / b.count);
        return {
          time: b.time,
          cpu: avgCpu,
          memory: avgMem,
          networkIn: Math.round(avgReq * 0.045),
          networkOut: Math.round(avgReq * 0.032),
          disk: Math.min(95, Math.round(avgMem * 0.72 + 12)),
          traffic: avgReq,
          responseTime: avgRt,
          errorRate: Number((b.errSum / b.count).toFixed(2)),
        };
      });

    const activeAll = allIncidents.filter((i) => activeStatuses.includes(i.status));
    const criticalAll = activeAll.filter((i) => i.severity === 'Critical');
    const severityDistribution = ['Critical', 'High', 'Medium', 'Low'].map((name) => ({
      name,
      value: activeAll.filter((i) => i.severity === name).length,
    }));

    const resolvedAll = allIncidents.filter((i) => i.resolvedAt);
    const mttrHours = resolvedAll.length
      ? Number(
          (
            resolvedAll.reduce(
              (acc, i) => acc + Math.max(0, new Date(i.resolvedAt) - new Date(i.createdAt)) / 3600000,
              0
            ) / resolvedAll.length
          ).toFixed(1)
        )
      : 0;

    const successfulAll = allDeployments.filter((d) => d.status === 'Successful').length;
    const failedDeploymentsAll = allDeployments.filter((d) =>
      ['Failed', 'Rolled Back'].includes(d.status)
    ).length;
    const healthyServices = services.filter((s) => s.status === 'Healthy').length;
    const failedServices = services.filter((s) => s.status === 'Down').length;
    const warningServices = services.filter((s) =>
      ['Degraded', 'Maintenance'].includes(s.status)
    ).length;

    const avgResponseTime = latestMetrics.length
      ? Math.round(
          latestMetrics.reduce((acc, m) => acc + (m.responseTime || 0), 0) / latestMetrics.length
        )
      : 0;
    const avgUptime = latestMetrics.length
      ? Number(
          (latestMetrics.reduce((acc, m) => acc + (m.uptime || 0), 0) / latestMetrics.length).toFixed(
            2
          )
        )
      : services.length
        ? Number(((healthyServices / services.length) * 100).toFixed(2))
        : 100;

    const productionServices = services.filter((s) => s.environment === 'Production');
    const databaseServices = services.filter((s) => ['Database', 'Cache'].includes(s.type));
    const gatewayServices = services.filter((s) =>
      ['Gateway', 'API', 'Authentication'].includes(s.type)
    );

    const clusters = [
      summarizeCluster(
        'Production Cluster',
        environment ? `${environment} · primary` : 'PROD · us-east-primary',
        productionServices.length ? productionServices : services,
        latestMetrics
      ),
      summarizeCluster(
        'Database Cluster',
        'DATA · MongoDB & Redis',
        databaseServices,
        latestMetrics
      ),
      summarizeCluster('API Gateway', 'EDGE · Auth & Routing', gatewayServices, latestMetrics),
    ];

    const compliantMetrics = latestMetrics.filter(
      (m) => (m.responseTime || 0) <= 320 && (m.errorRate || 0) <= 3
    ).length;
    const metSla = latestMetrics.length
      ? Number(((compliantMetrics / latestMetrics.length) * 100).toFixed(1))
      : services.length
        ? Number(((healthyServices / services.length) * 100).toFixed(1))
        : 100;
    const missedSla = Number(Math.max(0, 100 - metSla).toFixed(1));

    const clusterHealthPct = services.length
      ? Math.round((healthyServices / services.length) * 100)
      : 100;

    const estimatedFailures = Math.max(0, warningServices + failedServices + criticalAll.length);

    const authCount = allIncidents.filter((i) =>
      /auth|token|session|identity|login/i.test(i.title)
    ).length;
    const apiCount = allIncidents.filter((i) =>
      /api|gateway|5xx|latency|timeout|response|cdn/i.test(i.title)
    ).length;
    const dbCount = allIncidents.filter((i) =>
      /database|db|pool|replica|cache|mongo|redis|search/i.test(i.title)
    ).length;

    const errorPatterns = [
      {
        key: 'auth',
        title: 'Authentication Failures',
        count: authCount,
        severity: authCount > 1 ? 'High' : 'Medium',
        source: 'Incident History',
      },
      {
        key: 'api',
        title: 'API Response Errors',
        count: apiCount,
        severity: apiCount > 2 ? 'Critical' : 'High',
        source: 'Telemetry & Incidents',
      },
      {
        key: 'database',
        title: 'Database Connection Issues',
        count: dbCount,
        severity: dbCount > 1 ? 'Critical' : 'Medium',
        source: 'Cluster Diagnostics',
      },
      {
        key: 'deployments',
        title: 'Deployment Failures',
        count: failedDeploymentsAll,
        severity: failedDeploymentsAll > 0 ? 'High' : 'Low',
        source: 'Pipeline Runs',
      },
    ];

    res.json({
      success: true,
      data: {
        metrics: {
          totalServices: services.length,
          healthyServices,
          warningServices,
          failedServices,
          clusterHealthPct,
          activeIncidents: activeAll.length,
          criticalIncidents: criticalAll.length,
          successfulDeployments: successfulAll,
          totalDeployments: allDeployments.length,
          successRate: allDeployments.length
            ? Math.round((successfulAll / allDeployments.length) * 100)
            : 100,
          avgResponseTime,
          availability: avgUptime,
          mttrHours,
          estimatedFailures,
        },
        clusters,
        sla: {
          metSla,
          missedSla,
          availability: avgUptime,
        },
        telemetrySeries,
        errorPatterns,
        severityDistribution,
        services: enrichedServices,
        recentIncidents,
        deployments,
        recentActivity,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

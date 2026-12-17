const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const Incident = require('../models/Incident');
const Deployment = require('../models/Deployment');
const Metric = require('../models/Metric');
const Service = require('../models/Service');

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const { environment, service: serviceId, window = '30d' } = req.query;
    const days = window === '24h' ? 1 : window === '7d' ? 7 : 30;
    const since = new Date(Date.now() - days * 86400000);

    let serviceIds = null;
    if (environment) {
      const svcs = await Service.find({ environment }).select('_id');
      serviceIds = svcs.map((s) => s._id);
    }

    const incQuery = { createdAt: { $gte: since } };
    const depQuery = { createdAt: { $gte: since } };
    const metQuery = { timestamp: { $gte: since } };

    if (serviceId) {
      incQuery.service = serviceId;
      depQuery.service = serviceId;
      metQuery.service = serviceId;
    } else if (serviceIds) {
      incQuery.service = { $in: serviceIds };
      depQuery.environment = environment;
      metQuery.service = { $in: serviceIds };
    }

    const [incidents, deployments, metrics] = await Promise.all([
      Incident.find(incQuery).select('severity status service createdAt resolvedAt'),
      Deployment.find(depQuery).select('status service createdAt environment'),
      Metric.find(metQuery).sort('-timestamp').limit(500),
    ]);

    const severity = ['Critical', 'High', 'Medium', 'Low'].map((name) => ({
      name,
      value: incidents.filter((i) => i.severity === name).length,
    }));

    const resolved = incidents.filter((i) => i.resolvedAt);
    const mttr = resolved.length
      ? Number(
          (
            resolved.reduce(
              (acc, i) => acc + Math.max(0, new Date(i.resolvedAt) - new Date(i.createdAt)) / 3600000,
              0
            ) / resolved.length
          ).toFixed(1)
        )
      : 0;

    const successful = deployments.filter((d) => d.status === 'Successful').length;

    res.json({
      success: true,
      data: {
        severity,
        mttr,
        resolutionHours: mttr,
        successRate: deployments.length ? Math.round((successful / deployments.length) * 100) : 100,
        frequency: deployments.length,
        totalIncidents: incidents.length,
        metrics: metrics.reverse(),
        incidents,
        deployments,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

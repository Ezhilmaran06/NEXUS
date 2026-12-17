const router = require('express').Router();
const { body, validationResult } = require('express-validator');
const Service = require('../models/Service');
const Metric = require('../models/Metric');
const Activity = require('../models/ActivityLog');
const { authenticate, authorize } = require('../middleware/auth');
const sockets = require('../sockets');
const { escapeRegex, pick } = require('../utils/helpers');

const SERVICE_FIELDS = ['name', 'description', 'type', 'environment', 'endpoint', 'status', 'version'];

const validate = (req, res, next) => {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    return res.status(400).json({ success: false, message: result.array()[0].msg });
  }
  next();
};

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const { search, status, environment, type } = req.query;
    const query = {};

    if (search && search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [{ name: rx }, { description: rx }, { endpoint: rx }, { type: rx }];
    }
    if (status) query.status = status;
    if (environment) query.environment = environment;
    if (type) query.type = type;

    const items = await Service.find(query)
      .populate('owner', 'name email role')
      .sort('-createdAt');

    const serviceIds = items.map((s) => s._id);
    const metrics = serviceIds.length
      ? await Metric.find({ service: { $in: serviceIds } })
          .sort('-timestamp')
          .limit(serviceIds.length * 10)
      : [];

    const metricsByService = new Map();
    for (const metric of metrics) {
      const key = String(metric.service);
      if (!metricsByService.has(key)) {
        metricsByService.set(key, []);
      }
      const list = metricsByService.get(key);
      if (list.length < 10) {
        list.push(metric);
      }
    }

    const enriched = items.map((item) => {
      const series = (metricsByService.get(String(item._id)) || []).slice().reverse();
      return {
        ...item.toObject(),
        recentMetrics: series,
      };
    });

    res.json({ success: true, data: enriched });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  authorize('Admin', 'DevOps Engineer'),
  [
    body('name').trim().notEmpty().withMessage('Service name is required'),
    body('type').notEmpty().withMessage('Service type is required'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const payload = pick(req.body, SERVICE_FIELDS);
      const item = await Service.create({ ...payload, owner: req.user._id });
      await item.populate('owner', 'name email role');

      await Activity.create({
        user: req.user._id,
        action: 'Service Created',
        description: `${item.name} was registered`,
        entityType: 'Service',
        entityId: item._id,
      });

      sockets.emit('service.status.changed', { service: item });
      res.status(201).json({ success: true, data: { ...item.toObject(), recentMetrics: [] } });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:id', async (req, res, next) => {
  try {
    const item = await Service.findById(req.params.id).populate('owner', 'name email role');
    if (!item) {
      return res.status(404).json({ success: false, message: 'Service not found' });
    }
    const metrics = await Metric.find({ service: item._id }).sort('-timestamp').limit(50);
    res.json({ success: true, data: { ...item.toObject(), metrics: metrics.reverse() } });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authorize('Admin', 'DevOps Engineer'), async (req, res, next) => {
  try {
    const payload = pick(req.body, SERVICE_FIELDS);
    const item = await Service.findByIdAndUpdate(req.params.id, payload, {
      returnDocument: 'after',
      runValidators: true,
    }).populate('owner', 'name email role');

    if (!item) {
      return res.status(404).json({ success: false, message: 'Service not found' });
    }

    await Activity.create({
      user: req.user._id,
      action: 'Service Updated',
      description: `${item.name} was updated (${item.status})`,
      entityType: 'Service',
      entityId: item._id,
    });

    sockets.emit('service.status.changed', { service: item });
    res.json({ success: true, data: item });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authorize('Admin'), async (req, res, next) => {
  try {
    const item = await Service.findByIdAndDelete(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Service not found' });
    }

    await Metric.deleteMany({ service: item._id });
    await Activity.create({
      user: req.user._id,
      action: 'Service Deleted',
      description: `${item.name} was removed from registry`,
      entityType: 'Service',
      entityId: item._id,
    });

    sockets.emit('service.deleted', { serviceId: item._id, name: item.name });
    res.json({ success: true, message: 'Service deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

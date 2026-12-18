const router = require('express').Router();
const { body, validationResult } = require('express-validator');
const Deployment = require('../models/Deployment');
const Service = require('../models/Service');
const Activity = require('../models/ActivityLog');
const Notification = require('../models/Notification');
const { authenticate, authorize } = require('../middleware/auth');
const sockets = require('../sockets');

const STAGE_NAMES = ['Build', 'Testing', 'Staging', 'Production', 'Verification'];

const buildStagesForStatus = (status) => {
  const now = new Date();
  return STAGE_NAMES.map((name, idx) => {
    if (status === 'Successful') {
      return { name, status: 'Complete', startedAt: now, completedAt: now };
    }
    if (status === 'Running') {
      if (idx < 2) return { name, status: 'Complete', startedAt: now, completedAt: now };
      if (idx === 2) return { name, status: 'Running', startedAt: now };
      return { name, status: 'Pending' };
    }
    if (status === 'Failed') {
      if (idx < 3) return { name, status: 'Complete', startedAt: now, completedAt: now };
      if (idx === 3) return { name, status: 'Failed', startedAt: now, completedAt: now };
      return { name, status: 'Pending' };
    }
    if (status === 'Rolled Back') {
      return { name, status: idx < 4 ? 'Complete' : 'Failed', startedAt: now, completedAt: now };
    }
    return { name, status: idx === 0 ? 'Running' : 'Pending', ...(idx === 0 && { startedAt: now }) };
  });
};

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
    const query = {};
    if (req.query.status) query.status = req.query.status;
    if (req.query.environment) query.environment = req.query.environment;

    const items = await Deployment.find(query)
      .populate('service', 'name type environment')
      .populate('initiator', 'name role')
      .populate('rollbackOf', 'version status')
      .sort('-createdAt')
      .limit(50);

    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  authorize('Admin', 'DevOps Engineer'),
  [
    body('service').notEmpty().withMessage('Service is required'),
    body('version').trim().notEmpty().withMessage('Version is required'),
    body('environment')
      .isIn(['Production', 'Staging', 'Development'])
      .withMessage('Valid environment is required'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const svc = await Service.findById(req.body.service);
      if (!svc) {
        return res.status(404).json({ success: false, message: 'Service not found' });
      }

      const status = req.body.status || 'Queued';
      const stages = buildStagesForStatus(status);
      const item = await Deployment.create({
        service: svc._id,
        version: req.body.version.trim(),
        environment: req.body.environment,
        status,
        initiator: req.user._id,
        stages,
        logs: [{ message: `Deployment v${req.body.version.trim()} initialized (${status})`, level: 'info' }],
      });

      await item.populate([
        { path: 'service', select: 'name type environment' },
        { path: 'initiator', select: 'name role' },
        { path: 'rollbackOf', select: 'version status' },
      ]);

      await Activity.create({
        user: req.user._id,
        action: 'Deployment Created',
        description: `${svc.name} deployment v${item.version} (${item.environment})`,
        entityType: 'Deployment',
        entityId: item._id,
      });

      const notification = await Notification.create({
        user: req.user._id,
        title: 'Deployment queued',
        message: `${svc.name} v${item.version} -> ${item.environment}`,
        type: 'deployment',
        link: '/deployments',
      });
      sockets.emitToUser(req.user._id, 'notification.created', { notification });
      sockets.emit('deployment.status.changed', { deployment: item });

      res.status(201).json({ success: true, data: item });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:id', async (req, res, next) => {
  try {
    const item = await Deployment.findById(req.params.id)
      .populate('service', 'name type environment')
      .populate('initiator', 'name role')
      .populate('rollbackOf', 'version status');

    if (!item) {
      return res.status(404).json({ success: false, message: 'Deployment not found' });
    }
    res.json({ success: true, data: item });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authorize('Admin', 'DevOps Engineer'), async (req, res, next) => {
  try {
    const item = await Deployment.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Deployment not found' });
    }

    if (req.body.status) {
      item.status = req.body.status;
      item.stages = buildStagesForStatus(req.body.status);
      item.logs.push({
        message: `Deployment status updated to ${req.body.status} by ${req.user.name}`,
        level: req.body.status === 'Failed' ? 'error' : req.body.status === 'Rolled Back' ? 'warn' : 'info',
      });
    }
    if (req.body.environment) item.environment = req.body.environment;
    if (req.body.version) item.version = req.body.version;

    await item.save();
    await item.populate([
      { path: 'service', select: 'name type environment' },
      { path: 'initiator', select: 'name role' },
      { path: 'rollbackOf', select: 'version status' },
    ]);

    await Activity.create({
      user: req.user._id,
      action: 'Deployment Status Changed',
      description: `Deployment ${item.version} changed to ${item.status}`,
      entityType: 'Deployment',
      entityId: item._id,
    });

    sockets.emit('deployment.status.changed', { deployment: item });
    res.json({ success: true, data: item });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/rollback', authorize('Admin', 'DevOps Engineer'), async (req, res, next) => {
  try {
    const target = await Deployment.findById(req.params.id).populate('service', 'name type environment');
    if (!target) {
      return res.status(404).json({ success: false, message: 'Deployment not found' });
    }
    if (target.status === 'Rolled Back') {
      return res.status(400).json({ success: false, message: 'Deployment is already rolled back' });
    }

    target.status = 'Rolled Back';
    target.stages = buildStagesForStatus('Rolled Back');
    target.logs.push({
      message: `Rollback triggered by ${req.user.name}`,
      level: 'warn',
    });
    await target.save();

    const rollbackVersion = `${target.version}-rb`;
    const rollbackItem = await Deployment.create({
      service: target.service?._id || target.service,
      version: rollbackVersion,
      environment: target.environment,
      status: 'Successful',
      initiator: req.user._id,
      rollbackOf: target._id,
      stages: buildStagesForStatus('Successful'),
      logs: [
        { message: `Rollback deployment initiated from v${target.version}`, level: 'warn' },
        { message: `Service restored cleanly by ${req.user.name}`, level: 'info' },
      ],
    });

    await rollbackItem.populate([
      { path: 'service', select: 'name type environment' },
      { path: 'initiator', select: 'name role' },
      { path: 'rollbackOf', select: 'version status' },
    ]);

    await Activity.create({
      user: req.user._id,
      action: 'Deployment Rolled Back',
      description: `${target.service?.name || 'Service'} v${target.version} rolled back (${rollbackVersion})`,
      entityType: 'Deployment',
      entityId: rollbackItem._id,
    });

    const notification = await Notification.create({
      user: req.user._id,
      title: 'Deployment rollback completed',
      message: `${target.service?.name || 'Service'} v${target.version} -> ${rollbackVersion}`,
      type: 'deployment',
      link: '/deployments',
    });

    sockets.emitToUser(req.user._id, 'notification.created', { notification });
    sockets.emit('deployment.status.changed', { deployment: rollbackItem });

    res.status(201).json({ success: true, data: rollbackItem });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

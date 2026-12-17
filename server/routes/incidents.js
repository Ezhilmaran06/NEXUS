const router = require('express').Router();
const { body, validationResult } = require('express-validator');
const { authenticate, authorize } = require('../middleware/auth');
const Incident = require('../models/Incident');
const Service = require('../models/Service');
const User = require('../models/User');
const Comment = require('../models/Comment');
const Activity = require('../models/ActivityLog');
const Notification = require('../models/Notification');
const sockets = require('../sockets');
const { escapeRegex, pick } = require('../utils/helpers');

const INCIDENT_FIELDS = [
  'title',
  'description',
  'service',
  'severity',
  'status',
  'assignedTo',
  'rootCause',
  'resolutionNotes',
];

const validate = (req, res, next) => {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    return res.status(400).json({ success: false, message: result.array()[0].msg });
  }
  next();
};

const notifyAssignee = async (userId, title, message, incidentId) => {
  if (!userId) return;
  const notification = await Notification.create({
    user: userId,
    title,
    message,
    type: 'incident',
    link: `/incidents/${incidentId}`,
  });
  sockets.emitToUser(userId, 'notification.created', { notification });
};

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const query = {};
    if (req.query.status) query.status = req.query.status;
    if (req.query.severity) query.severity = req.query.severity;
    if (req.query.service) query.service = req.query.service;
    if (req.query.search && req.query.search.trim()) {
      const rx = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      query.$or = [{ title: rx }, { description: rx }];
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));

    const [items, total] = await Promise.all([
      Incident.find(query)
        .populate('service', 'name status environment')
        .populate('assignedTo', 'name role email')
        .populate('comments.author', 'name role')
        .sort('-createdAt')
        .skip((page - 1) * limit)
        .limit(limit),
      Incident.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  authorize('Admin', 'DevOps Engineer', 'Developer'),
  [
    body('title').trim().notEmpty().withMessage('Incident title is required'),
    body('description').trim().notEmpty().withMessage('Incident description is required'),
    body('service').notEmpty().withMessage('Service is required'),
    body('severity').isIn(['Critical', 'High', 'Medium', 'Low']).withMessage('Valid severity is required'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const payload = pick(req.body, INCIDENT_FIELDS);
      if (!payload.assignedTo) {
        delete payload.assignedTo;
      } else {
        const assignee = await User.findById(payload.assignedTo);
        if (!assignee) {
          return res.status(404).json({ success: false, message: 'Assigned user not found' });
        }
      }

      const svc = await Service.findById(payload.service);
      if (!svc) {
        return res.status(404).json({ success: false, message: 'Service not found' });
      }

      if (['Resolved', 'Closed'].includes(payload.status)) {
        payload.resolvedAt = new Date();
      }

      const item = await Incident.create(payload);
      await item.populate([
        { path: 'service', select: 'name status environment' },
        { path: 'assignedTo', select: 'name role email' },
        { path: 'comments.author', select: 'name role' },
      ]);

      await Activity.create({
        user: req.user._id,
        action: 'Incident Created',
        description: `Incident created: ${item.title} (${item.severity})`,
        entityType: 'Incident',
        entityId: item._id,
      });

      if (item.assignedTo) {
        await notifyAssignee(
          item.assignedTo._id,
          'Incident assigned to you',
          item.title,
          item._id
        );
      }

      sockets.emit('incident.created', { incident: item });
      res.status(201).json({ success: true, data: item });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:id', async (req, res, next) => {
  try {
    const item = await Incident.findById(req.params.id)
      .populate('service', 'name status environment')
      .populate('assignedTo', 'name role email')
      .populate('comments.author', 'name role');

    if (!item) {
      return res.status(404).json({ success: false, message: 'Incident not found' });
    }
    res.json({ success: true, data: item });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authorize('Admin', 'DevOps Engineer', 'Developer'), async (req, res, next) => {
  try {
    const payload = pick(req.body, INCIDENT_FIELDS);
    const updateOps = { ...payload };

    if (Object.prototype.hasOwnProperty.call(payload, 'assignedTo') && !payload.assignedTo) {
      delete updateOps.assignedTo;
      updateOps.$unset = { assignedTo: 1 };
    } else if (payload.assignedTo) {
      const assignee = await User.findById(payload.assignedTo);
      if (!assignee) {
        return res.status(404).json({ success: false, message: 'Assigned user not found' });
      }
    }

    if (payload.service) {
      const svc = await Service.findById(payload.service);
      if (!svc) {
        return res.status(404).json({ success: false, message: 'Service not found' });
      }
    }

    if (['Resolved', 'Closed'].includes(payload.status)) {
      updateOps.resolvedAt = new Date();
    } else if (payload.status) {
      updateOps.resolvedAt = null;
    }

    const item = await Incident.findByIdAndUpdate(req.params.id, updateOps, {
      returnDocument: 'after',
      runValidators: true,
    })
      .populate('service', 'name status environment')
      .populate('assignedTo', 'name role email')
      .populate('comments.author', 'name role');

    if (!item) {
      return res.status(404).json({ success: false, message: 'Incident not found' });
    }

    const isResolved = ['Resolved', 'Closed'].includes(item.status);
    await Activity.create({
      user: req.user._id,
      action: isResolved ? 'Incident Resolved' : 'Incident Updated',
      description: `${item.title} updated (${item.severity} · ${item.status})`,
      entityType: 'Incident',
      entityId: item._id,
    });

    if (item.assignedTo) {
      await notifyAssignee(
        item.assignedTo._id,
        'Incident updated',
        `${item.title} (${item.status})`,
        item._id
      );
    }

    sockets.emit(isResolved ? 'incident.resolved' : 'incident.updated', { incident: item });
    res.json({ success: true, data: item });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authorize('Admin', 'DevOps Engineer'), async (req, res, next) => {
  try {
    const item = await Incident.findByIdAndDelete(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Incident not found' });
    }

    await Comment.deleteMany({ incident: item._id });
    await Activity.create({
      user: req.user._id,
      action: 'Incident Deleted',
      description: `Incident removed: ${item.title}`,
      entityType: 'Incident',
      entityId: item._id,
    });

    sockets.emit('incident.deleted', { incidentId: item._id });
    res.json({ success: true, message: 'Incident deleted' });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/comments', authorize('Admin', 'DevOps Engineer', 'Developer'), async (req, res, next) => {
  try {
    const item = await Incident.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Incident not found' });
    }

    const commentBody = (req.body.body || '').trim();
    if (!commentBody) {
      return res.status(400).json({ success: false, message: 'Comment body is required' });
    }

    item.comments.push({ author: req.user._id, body: commentBody });
    await item.save();

    await Comment.create({
      incident: item._id,
      author: req.user._id,
      body: commentBody,
    });

    await item.populate([
      { path: 'service', select: 'name status environment' },
      { path: 'assignedTo', select: 'name role email' },
      { path: 'comments.author', select: 'name role' },
    ]);

    await Activity.create({
      user: req.user._id,
      action: 'Incident Commented',
      description: `Comment added to ${item.title}`,
      entityType: 'Incident',
      entityId: item._id,
    });

    sockets.emit('incident.updated', { incident: item });
    res.status(201).json({ success: true, data: item });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

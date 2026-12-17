const router = require('express').Router();
const { body, validationResult } = require('express-validator');
const { authenticate, authorize } = require('../middleware/auth');
const User = require('../models/User');
const Incident = require('../models/Incident');
const Activity = require('../models/ActivityLog');
const sockets = require('../sockets');

const ROLES = ['Admin', 'DevOps Engineer', 'Developer', 'Viewer'];

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const [users, workloads] = await Promise.all([
      User.find().select('-password').sort('name'),
      Incident.aggregate([
        { $match: { status: { $nin: ['Resolved', 'Closed'] }, assignedTo: { $ne: null } } },
        { $group: { _id: '$assignedTo', count: { $sum: 1 } } },
      ]),
    ]);

    res.json({
      success: true,
      data: users.map((u) => ({
        ...u.toObject(),
        activeAssignments: workloads.find((w) => String(w._id) === String(u._id))?.count || 0,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.put(
  '/:id/role',
  authorize('Admin'),
  [body('role').isIn(ROLES).withMessage('Valid role is required')],
  async (req, res, next) => {
    try {
      const result = validationResult(req);
      if (!result.isEmpty()) {
        return res.status(400).json({ success: false, message: result.array()[0].msg });
      }

      const target = await User.findById(req.params.id);
      if (!target) {
        return res.status(404).json({ success: false, message: 'User not found' });
      }

      if (target.role === 'Admin' && req.body.role !== 'Admin') {
        const adminCount = await User.countDocuments({ role: 'Admin' });
        if (adminCount <= 1) {
          return res.status(400).json({
            success: false,
            message: 'At least one Admin must remain in the workspace',
          });
        }
      }

      target.role = req.body.role;
      await target.save();

      await Activity.create({
        user: req.user._id,
        action: 'Role Updated',
        description: `${target.name} role changed to ${target.role}`,
        entityType: 'User',
        entityId: target._id,
      });

      sockets.emit('team.updated', { userId: target._id, role: target.role });
      const cleanUser = target.toObject();
      delete cleanUser.password;
      res.json({ success: true, data: cleanUser });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;

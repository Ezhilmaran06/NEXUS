const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { body, validationResult } = require('express-validator');
const { authenticate } = require('../middleware/auth');
const User = require('../models/User');
const Activity = require('../models/ActivityLog');

const validate = (req, res, next) => {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    return res.status(400).json({ success: false, message: result.array()[0].msg });
  }
  next();
};

router.use(authenticate);

router.put(
  '/profile',
  [body('name').optional().trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters')],
  validate,
  async (req, res, next) => {
    try {
      const updates = {};
      if (typeof req.body.name === 'string') updates.name = req.body.name.trim();
      if (typeof req.body.phone === 'string') updates.phone = req.body.phone.trim();
      if (req.body.notificationPreferences && typeof req.body.notificationPreferences === 'object') {
        updates.notificationPreferences = {
          email: Boolean(req.body.notificationPreferences.email),
          push: Boolean(req.body.notificationPreferences.push),
        };
      }

      const user = await User.findByIdAndUpdate(req.user._id, updates, {
        returnDocument: 'after',
        runValidators: true,
      }).select('-password');

      await Activity.create({
        user: req.user._id,
        action: 'Profile Updated',
        description: `${user.name} updated profile settings`,
        entityType: 'User',
        entityId: user._id,
      });

      res.json({
        success: true,
        data: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          avatar: user.avatar || '',
          phone: user.phone || '',
          status: user.status,
          notificationPreferences: user.notificationPreferences || { email: true, push: true },
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.put('/password', async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Valid current password and new password (min 6 chars) are required',
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!(await bcrypt.compare(currentPassword, user.password))) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();

    await Activity.create({
      user: req.user._id,
      action: 'Password Changed',
      description: `${user.name} updated account password`,
      entityType: 'User',
      entityId: user._id,
    });

    res.json({ success: true, message: 'Password updated successfully' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

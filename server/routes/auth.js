const router = require('express').Router();
const { body, validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { rateLimit } = require('express-rate-limit');
const User = require('../models/User');
const Activity = require('../models/ActivityLog');
const Notification = require('../models/Notification');
const { authenticate } = require('../middleware/auth');

const validate = (req, res, next) => {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: result.array()[0].msg,
      errors: result.array(),
    });
  }
  next();
};

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts, please try again later' },
});

const serializeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  avatar: user.avatar || '',
  phone: user.phone || '',
  status: user.status,
  notificationPreferences: user.notificationPreferences || { email: true, push: true },
});

router.post(
  '/register',
  [
    body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
    body('email').trim().isEmail().withMessage('Valid email is required').toLowerCase(),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const exists = await User.findOne({ email: req.body.email });
      if (exists) {
        return res.status(409).json({ success: false, message: 'Email already registered' });
      }
      const password = await bcrypt.hash(req.body.password, 12);
      const role = req.body.role === 'Viewer' ? 'Viewer' : 'Developer';
      const user = await User.create({
        name: req.body.name,
        email: req.body.email,
        password,
        role,
      });

      await Promise.all([
        Activity.create({
          user: user._id,
          action: 'User Registered',
          description: `${user.name} joined NEXUS as ${user.role}`,
          entityType: 'User',
          entityId: user._id,
        }),
        Notification.create({
          user: user._id,
          title: 'Welcome to NEXUS',
          message: 'Your operational command center account is ready.',
          type: 'system',
        }),
      ]);

      const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
      res.status(201).json({
        success: true,
        data: { token, user: serializeUser(user) },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/login',
  loginLimiter,
  [
    body('email').trim().isEmail().withMessage('Valid email is required').toLowerCase(),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const user = await User.findOne({ email: req.body.email }).select('+password');
      if (!user || !(await bcrypt.compare(req.body.password, user.password))) {
        return res.status(401).json({ success: false, message: 'Invalid email or password' });
      }
      user.status = 'online';
      await user.save();

      const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
      await Activity.create({
        user: user._id,
        action: 'User Login',
        description: `${user.name} signed in`,
        entityType: 'User',
        entityId: user._id,
      });

      res.json({
        success: true,
        data: { token, user: serializeUser(user) },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/me', authenticate, async (req, res, next) => {
  try {
    res.json({
      success: true,
      data: serializeUser(req.user),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', authenticate, async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user._id, { status: 'offline' });
    await Activity.create({
      user: req.user._id,
      action: 'User Logout',
      description: `${req.user.name} signed out`,
      entityType: 'User',
      entityId: req.user._id,
    });
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

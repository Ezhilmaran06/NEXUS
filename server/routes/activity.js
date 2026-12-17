const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const Activity = require('../models/ActivityLog');
const { escapeRegex } = require('../utils/helpers');

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const query = {};
    if (req.query.search && req.query.search.trim()) {
      const rx = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      query.$or = [{ action: rx }, { description: rx }, { entityType: rx }];
    }
    if (req.query.entityType) {
      query.entityType = req.query.entityType;
    }

    const items = await Activity.find(query)
      .populate('user', 'name role avatar')
      .sort('-createdAt')
      .limit(100);

    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const Metric = require('../models/Metric');

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const items = await Metric.find()
      .populate('service', 'name status')
      .sort('-timestamp')
      .limit(500);
    res.json({ success: true, data: items.reverse() });
  } catch (err) {
    next(err);
  }
});

router.get('/:serviceId', async (req, res, next) => {
  try {
    const items = await Metric.find({ service: req.params.serviceId })
      .sort('-timestamp')
      .limit(100);
    res.json({ success: true, data: items.reverse() });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

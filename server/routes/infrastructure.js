const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const Service = require('../models/Service');

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const services = await Service.find().populate('owner', 'name').sort('createdAt');
    const nodes = services.map((s, i) => ({
      id: String(s._id),
      label: s.name,
      status: s.status,
      type: s.type,
      position: { x: (i % 4) * 240 + 40, y: Math.floor(i / 4) * 180 + 40 },
      data: {
        serviceId: String(s._id),
        environment: s.environment,
        endpoint: s.endpoint || '',
        type: s.type,
        status: s.status,
        version: s.version || '1.0.0',
        owner: s.owner?.name || 'System',
      },
    }));

    const edges = nodes.slice(1).map((n, i) => ({
      id: `edge-${i}`,
      source: nodes[Math.floor(i / 4)].id,
      target: n.id,
      animated: n.status === 'Degraded' || n.status === 'Down',
    }));

    res.json({ success: true, data: { nodes, edges } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

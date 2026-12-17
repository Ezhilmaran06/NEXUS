const Service = require('../models/Service');
const Metric = require('../models/Metric');
const sockets = require('../sockets');

let timer = null;

async function generate() {
  const services = await Service.find().select('_id status');
  if (!services.length) return;

  const now = new Date();
  const docs = services.map((s) => {
    const isDegraded = s.status === 'Degraded';
    const isDown = s.status === 'Down';
    return {
      service: s._id,
      cpu: isDown ? 0 : Number((35 + Math.random() * (isDegraded ? 60 : 45)).toFixed(1)),
      memory: isDown ? 0 : Number((40 + Math.random() * 45).toFixed(1)),
      responseTime: isDown
        ? 0
        : Math.round((isDegraded ? 280 : 80) + Math.random() * (isDegraded ? 420 : 220)),
      requestCount: isDown ? 0 : Math.floor(100 + Math.random() * 5000),
      errorRate: Number((isDown ? 100 : isDegraded ? 5 + Math.random() * 8 : Math.random() * 2.5).toFixed(2)),
      uptime: Number((isDown ? 0 : isDegraded ? 96 + Math.random() * 2.5 : 99.5 + Math.random() * 0.5).toFixed(2)),
      simulated: true,
      timestamp: now,
    };
  });

  await Metric.insertMany(docs);
  sockets.emit('telemetry.updated', { timestamp: now.toISOString(), count: docs.length });
}

exports.generate = generate;

exports.startTelemetry = () => {
  if (timer) clearInterval(timer);
  const interval = Math.max(5000, Number(process.env.TELEMETRY_INTERVAL_MS || 30000));
  timer = setInterval(() => generate().catch(console.error), interval);
  generate().catch(console.error);
};

exports.stopTelemetry = () => {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
};

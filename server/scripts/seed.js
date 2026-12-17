require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Service = require('../models/Service');
const Incident = require('../models/Incident');
const Deployment = require('../models/Deployment');
const Metric = require('../models/Metric');
const Activity = require('../models/ActivityLog');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');

async function seed() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required in server/.env');
  }
  await mongoose.connect(process.env.MONGODB_URI);

  await Promise.all([
    User.deleteMany(),
    Service.deleteMany(),
    Incident.deleteMany(),
    Deployment.deleteMany(),
    Metric.deleteMany(),
    Activity.deleteMany(),
    Comment.deleteMany(),
    Notification.deleteMany(),
  ]);

  const users = [];
  for (const u of [
    { name: 'Alex Morgan', email: 'admin@nexus.dev', role: 'Admin' },
    { name: 'Priya Shah', email: 'devops@nexus.dev', role: 'DevOps Engineer' },
    { name: 'Marcus Chen', email: 'developer@nexus.dev', role: 'Developer' },
    { name: 'Sam Rivera', email: 'viewer@nexus.dev', role: 'Viewer' },
  ]) {
    users.push(
      await User.create({
        ...u,
        password: await bcrypt.hash('Password123!', 12),
      })
    );
  }

  const specs = [
    ['Web Console', 'Primary customer interface', 'Frontend', 'Production', 'https://console.nexus.app'],
    ['API Gateway', 'Public traffic router', 'Gateway', 'Production', 'https://api.nexus.app'],
    ['Core Backend', 'Business logic API', 'API', 'Production', 'https://core.nexus.app'],
    ['MongoDB Cluster', 'Operational primary database', 'Database', 'Production', 'mongodb://nexus-primary'],
    ['Redis Cache', 'Session and response cache', 'Cache', 'Production', 'redis://cache.nexus.local'],
    ['Auth Service', 'Identity and access service', 'Authentication', 'Production', 'https://auth.nexus.app'],
    ['Payment Engine', 'Billing transaction processor', 'Payment', 'Staging', 'https://payments.nexus.app'],
    ['Notification Worker', 'Async messaging worker', 'Worker', 'Production', 'queue://notifications'],
  ];
  const statuses = ['Healthy', 'Healthy', 'Degraded', 'Healthy', 'Healthy', 'Healthy', 'Maintenance', 'Down'];
  const services = [];
  for (let i = 0; i < specs.length; i++) {
    const s = specs[i];
    services.push(
      await Service.create({
        name: s[0],
        description: s[1],
        type: s[2],
        environment: s[3],
        endpoint: s[4],
        owner: users[i % 4]._id,
        status: statuses[i],
        version: `${i + 1}.${Math.floor(i / 2)}.0`,
      })
    );
  }

  const severities = [
    'Critical', 'High', 'Medium', 'Low', 'High',
    'Medium', 'Critical', 'Low', 'Medium', 'High',
    'Low', 'Medium', 'Critical', 'Low', 'Medium',
  ];
  const incidentStatuses = [
    'Open', 'Investigating', 'Identified', 'Resolved', 'Closed',
    'Open', 'Investigating', 'Resolved', 'Closed', 'Identified',
    'Open', 'Resolved', 'Investigating', 'Closed', 'Resolved',
  ];
  const incidentTitles = [
    'Payment request latency spike',
    'Authentication token failures',
    'Database connection pool exhaustion',
    'Cache invalidation delay',
    'CDN origin timeout',
    'Worker queue backlog',
    'API gateway 5xx response increase',
    'Frontend bundle delivery degraded',
    'Notification delivery retry storm',
    'Search index lag',
    'Memory leak in core API',
    'TLS certificate warning',
    'Database replica lag',
    'Session store outage',
    'Staging deployment mismatch',
  ];

  for (let i = 0; i < 15; i++) {
    const created = new Date(Date.now() - i * 86400000 - Math.random() * 43200000);
    const commentBody = 'Initial investigation and service telemetry attached.';
    const incident = await Incident.create({
      title: incidentTitles[i],
      description: `Operational investigation opened for ${incidentTitles[i].toLowerCase()}.`,
      service: services[i % services.length]._id,
      severity: severities[i],
      status: incidentStatuses[i],
      assignedTo: users[(i % 3) + 1]._id,
      rootCause:
        i > 8
          ? 'Elevated resource pressure and configuration drift'
          : 'Telemetry correlation in progress',
      resolutionNotes: ['Resolved', 'Closed'].includes(incidentStatuses[i])
        ? 'Mitigation applied and service verified.'
        : '',
      resolvedAt: ['Resolved', 'Closed'].includes(incidentStatuses[i])
        ? new Date(created.getTime() + 2 * 3600000)
        : undefined,
      comments: [{ author: users[1]._id, body: commentBody, createdAt: created }],
      createdAt: created,
      updatedAt: created,
    });
    await Comment.create({
      incident: incident._id,
      author: users[1]._id,
      body: commentBody,
    });
  }

  for (let i = 0; i < 8; i++) {
    const deployStatus = i === 6 ? 'Failed' : i === 7 ? 'Rolled Back' : i < 5 ? 'Successful' : 'Running';
    const stageNames = ['Build', 'Testing', 'Staging', 'Production', 'Verification'];
    const stages = stageNames.map((name, j) => {
      if (deployStatus === 'Successful') return { name, status: 'Complete' };
      if (deployStatus === 'Running') return { name, status: j < 2 ? 'Complete' : j === 2 ? 'Running' : 'Pending' };
      if (deployStatus === 'Failed') return { name, status: j < 3 ? 'Complete' : j === 3 ? 'Failed' : 'Pending' };
      return { name, status: j < 4 ? 'Complete' : 'Failed' };
    });

    await Deployment.create({
      service: services[i % services.length]._id,
      version: `2026.12.${i + 1}`,
      environment: i < 6 ? 'Production' : 'Staging',
      status: deployStatus,
      initiator: users[1]._id,
      stages,
      logs: [
        { message: 'Deployment pipeline initiated', level: 'info' },
        {
          message: i === 6 ? 'Verification health check failed' : 'Stage progress recorded',
          level: i === 6 ? 'error' : 'info',
        },
      ],
    });
  }

  const metricDocs = [];
  for (const service of services) {
    for (let h = 0; h < 24; h++) {
      metricDocs.push({
        service: service._id,
        cpu: Number((30 + Math.random() * 50).toFixed(1)),
        memory: Number((35 + Math.random() * 45).toFixed(1)),
        responseTime: Math.round(90 + Math.random() * 300),
        requestCount: 800 + Math.floor(Math.random() * 4000),
        errorRate: Number((Math.random() * 3).toFixed(2)),
        uptime: Number((99.2 + Math.random() * 0.8).toFixed(2)),
        simulated: true,
        timestamp: new Date(Date.now() - h * 3600000),
      });
    }
  }
  await Metric.insertMany(metricDocs);

  for (const u of users) {
    await Notification.create({
      user: u._id,
      title: 'NEXUS is monitoring',
      message: 'All operational channels are connected.',
      type: 'system',
    });
  }

  for (let i = 0; i < 12; i++) {
    await Activity.create({
      user: users[i % users.length]._id,
      action: [
        'User Login',
        'Service Updated',
        'Incident Created',
        'Deployment Status Changed',
        'Incident Resolved',
      ][i % 5],
      description: 'Seeded operational activity record.',
      entityType: 'System',
    });
  }

  console.log('Seed complete: 4 users, 8 services, 15 incidents, 8 deployments, historical metrics');
  await mongoose.disconnect();
}

seed().catch((e) => {
  console.error(e);
  process.exit(1);
});

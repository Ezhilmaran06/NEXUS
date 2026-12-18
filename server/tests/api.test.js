require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');

const { app } = require('../server');
const connect = require('../config/db');
const User = require('../models/User');
const Service = require('../models/Service');
const Incident = require('../models/Incident');
const Deployment = require('../models/Deployment');
const Comment = require('../models/Comment');
const ActivityLog = require('../models/ActivityLog');
const Notification = require('../models/Notification');

let adminToken;
let adminUserId;
let devopsToken;
let developerToken;
let viewerToken;
let registeredUserId;
let createdServiceId;
let createdIncidentId;
let createdDeploymentId;
let rollbackDeploymentId;
let existingServiceId;

test.before(async () => {
  process.env.NODE_ENV = 'test';
  await connect();
  const svc = await Service.findOne();
  assert.ok(svc, 'Seeded service must exist');
  existingServiceId = String(svc._id);
});

test.after(async () => {
  if (createdIncidentId) {
    await Comment.deleteMany({ incident: createdIncidentId });
    await Incident.findByIdAndDelete(createdIncidentId);
  }
  if (rollbackDeploymentId) {
    await Deployment.findByIdAndDelete(rollbackDeploymentId);
  }
  if (createdDeploymentId) {
    await Deployment.findByIdAndDelete(createdDeploymentId);
  }
  if (createdServiceId) {
    await Service.findByIdAndDelete(createdServiceId);
  }
  if (registeredUserId) {
    await Notification.deleteMany({ user: registeredUserId });
    await ActivityLog.deleteMany({ user: registeredUserId });
    await User.findByIdAndDelete(registeredUserId);
  }
  await mongoose.disconnect();
});

test('GET /api/health returns online status', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.status, 'online');
});

test('Protected endpoints reject unauthenticated requests with 401', async () => {
  const res = await request(app).get('/api/dashboard');
  assert.equal(res.status, 401);
  assert.equal(res.body.success, false);
});

test('Auth register, login, and role restriction work end-to-end', async () => {
  const uniqueEmail = `test-${Date.now()}@nexus.dev`;
  const regRes = await request(app).post('/api/auth/register').send({
    name: 'Test Engineer',
    email: uniqueEmail,
    password: 'Password123!',
    role: 'Admin', // Should be ignored and forced to Developer
  });
  assert.equal(regRes.status, 201);
  assert.equal(regRes.body.data.user.role, 'Developer');
  registeredUserId = regRes.body.data.user.id;

  const adminLogin = await request(app).post('/api/auth/login').send({
    email: 'admin@nexus.dev',
    password: 'Password123!',
  });
  assert.equal(adminLogin.status, 200);
  adminToken = adminLogin.body.data.token;
  adminUserId = adminLogin.body.data.user.id;
  assert.ok(adminToken);

  const devopsLogin = await request(app).post('/api/auth/login').send({
    email: 'devops@nexus.dev',
    password: 'Password123!',
  });
  assert.equal(devopsLogin.status, 200);
  devopsToken = devopsLogin.body.data.token;

  const devLogin = await request(app).post('/api/auth/login').send({
    email: 'developer@nexus.dev',
    password: 'Password123!',
  });
  assert.equal(devLogin.status, 200);
  developerToken = devLogin.body.data.token;

  const viewerLogin = await request(app).post('/api/auth/login').send({
    email: 'viewer@nexus.dev',
    password: 'Password123!',
  });
  assert.equal(viewerLogin.status, 200);
  viewerToken = viewerLogin.body.data.token;

  const meRes = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(meRes.status, 200);
  assert.equal(meRes.body.data.email, 'admin@nexus.dev');
});

test('RBAC blocks Viewer from mutating resources', async () => {
  const svcRes = await request(app)
    .post('/api/services')
    .set('Authorization', `Bearer ${viewerToken}`)
    .send({ name: 'Unauthorized Service', type: 'API' });
  assert.equal(svcRes.status, 403);

  const incRes = await request(app)
    .post('/api/incidents')
    .set('Authorization', `Bearer ${viewerToken}`)
    .send({
      title: 'Blocked Incident',
      description: 'Should fail',
      service: existingServiceId,
      severity: 'Low',
    });
  assert.equal(incRes.status, 403);
});

test('Services CRUD, partial search, and invalid ID handling', async () => {
  const createRes = await request(app)
    .post('/api/services')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      name: 'Telemetry Probe Service',
      description: 'Integration test microservice',
      type: 'Worker',
      environment: 'Staging',
      status: 'Healthy',
    });
  assert.equal(createRes.status, 201);
  createdServiceId = createRes.body.data._id;

  const searchRes = await request(app)
    .get('/api/services?search=Probe')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(searchRes.status, 200);
  assert.ok(searchRes.body.data.some((s) => s._id === createdServiceId));

  const updateRes = await request(app)
    .put(`/api/services/${createdServiceId}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ status: 'Degraded' });
  assert.equal(updateRes.status, 200);
  assert.equal(updateRes.body.data.status, 'Degraded');

  const badIdRes = await request(app)
    .get('/api/services/not-a-valid-object-id')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(badIdRes.status, 400);

  const delRes = await request(app)
    .delete(`/api/services/${createdServiceId}`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(delRes.status, 200);
  createdServiceId = null;
});

test('Incidents CRUD, comments persistence, and resolution', async () => {
  const createRes = await request(app)
    .post('/api/incidents')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      title: 'Test Latency Spike',
      description: 'Triggered during automated integration suite',
      service: existingServiceId,
      severity: 'High',
      assignedTo: '',
    });
  assert.equal(createRes.status, 201);
  createdIncidentId = createRes.body.data._id;

  const commentRes = await request(app)
    .post(`/api/incidents/${createdIncidentId}/comments`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ body: 'Investigating thread pool metrics.' });
  assert.equal(commentRes.status, 201);
  assert.equal(commentRes.body.data.comments.length, 1);

  const storedComments = await Comment.find({ incident: createdIncidentId });
  assert.equal(storedComments.length, 1);

  const resolveRes = await request(app)
    .put(`/api/incidents/${createdIncidentId}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ status: 'Resolved', severity: 'Critical' });
  assert.equal(resolveRes.status, 200);
  assert.equal(resolveRes.body.data.status, 'Resolved');
  assert.equal(resolveRes.body.data.severity, 'Critical');
  assert.ok(resolveRes.body.data.resolvedAt);

  const delRes = await request(app)
    .delete(`/api/incidents/${createdIncidentId}`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(delRes.status, 200);
  const remainingComments = await Comment.find({ incident: createdIncidentId });
  assert.equal(remainingComments.length, 0);
  createdIncidentId = null;
});

test('Deployments create and pipeline stage update', async () => {
  const createRes = await request(app)
    .post('/api/deployments')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      service: existingServiceId,
      version: '2026.12.99',
      environment: 'Staging',
      status: 'Queued',
    });
  assert.equal(createRes.status, 201);
  createdDeploymentId = createRes.body.data._id;
  assert.equal(createRes.body.data.stages.length, 5);

  const updateRes = await request(app)
    .put(`/api/deployments/${createdDeploymentId}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ status: 'Successful' });
  assert.equal(updateRes.status, 200);
  assert.equal(updateRes.body.data.status, 'Successful');
  assert.ok(updateRes.body.data.stages.every((st) => st.status === 'Complete'));

  const rollbackRes = await request(app)
    .post(`/api/deployments/${createdDeploymentId}/rollback`)
    .set('Authorization', `Bearer ${devopsToken}`);
  assert.equal(rollbackRes.status, 201);
  rollbackDeploymentId = rollbackRes.body.data._id;
  assert.equal(rollbackRes.body.data.status, 'Successful');
  assert.equal(String(rollbackRes.body.data.rollbackOf._id), createdDeploymentId);
});

test('RBAC boundaries for DevOps Engineer and Developer, Team last-Admin guard, and Settings', async () => {
  // Developer can create incidents, cannot create services or deployments
  const devSvcRes = await request(app)
    .post('/api/services')
    .set('Authorization', `Bearer ${developerToken}`)
    .send({ name: 'Dev Blocked Svc', type: 'API' });
  assert.equal(devSvcRes.status, 403);

  const devDepRes = await request(app)
    .post('/api/deployments')
    .set('Authorization', `Bearer ${developerToken}`)
    .send({ service: existingServiceId, version: '1.0.0', environment: 'Staging' });
  assert.equal(devDepRes.status, 403);

  // DevOps Engineer can create services, cannot delete services (Admin-only)
  const opsSvcRes = await request(app)
    .post('/api/services')
    .set('Authorization', `Bearer ${devopsToken}`)
    .send({ name: 'Ops Temp Service', type: 'Worker', environment: 'Staging' });
  assert.equal(opsSvcRes.status, 201);
  const opsSvcId = opsSvcRes.body.data._id;

  const opsDelRes = await request(app)
    .delete(`/api/services/${opsSvcId}`)
    .set('Authorization', `Bearer ${devopsToken}`);
  assert.equal(opsDelRes.status, 403);

  await request(app)
    .delete(`/api/services/${opsSvcId}`)
    .set('Authorization', `Bearer ${adminToken}`);

  // Last-Admin demotion guard
  const demoteRes = await request(app)
    .put(`/api/team/${adminUserId}/role`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ role: 'Developer' });
  assert.equal(demoteRes.status, 400);

  // Settings profile & password update on test-registered user
  const regLogin = await request(app).post('/api/auth/login').send({
    email: 'developer@nexus.dev',
    password: 'Password123!',
  });
  const token = regLogin.body.data.token;
  const origName = regLogin.body.data.user.name;

  const profRes = await request(app)
    .put('/api/settings/profile')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Marcus Updated', phone: '+1 555 123 4567' });
  assert.equal(profRes.status, 200);
  assert.equal(profRes.body.data.name, 'Marcus Updated');
  assert.equal(profRes.body.data.phone, '+1 555 123 4567');

  const restoreRes = await request(app)
    .put('/api/settings/profile')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: origName, phone: '' });
  assert.equal(restoreRes.status, 200);

  const pwRes = await request(app)
    .put('/api/settings/password')
    .set('Authorization', `Bearer ${token}`)
    .send({ currentPassword: 'Password123!', newPassword: 'NewPassword123!' });
  assert.equal(pwRes.status, 200);

  const restorePwRes = await request(app)
    .put('/api/settings/password')
    .set('Authorization', `Bearer ${token}`)
    .send({ currentPassword: 'NewPassword123!', newPassword: 'Password123!' });
  assert.equal(restorePwRes.status, 200);
});

test('Dashboard, Analytics, Infrastructure, Activity, Team, Metrics, and Notifications endpoints succeed', async () => {
  const endpoints = [
    '/api/dashboard',
    '/api/analytics',
    '/api/infrastructure',
    '/api/activity',
    '/api/team',
    '/api/notifications',
    '/api/metrics',
  ];
  for (const ep of endpoints) {
    const res = await request(app).get(ep).set('Authorization', `Bearer ${adminToken}`);
    assert.equal(res.status, 200, `Expected 200 for ${ep}, got ${res.status}`);
    assert.equal(res.body.success, true);
    if (ep === '/api/dashboard') {
      assert.ok(Array.isArray(res.body.data.clusters));
      assert.equal(res.body.data.clusters.length, 3);
      assert.ok(typeof res.body.data.sla?.metSla === 'number');
      assert.ok(Array.isArray(res.body.data.errorPatterns));
      assert.equal(res.body.data.errorPatterns.length, 4);
      assert.ok(Array.isArray(res.body.data.telemetrySeries));
      assert.ok(res.body.data.services.every((s) => s.telemetry && typeof s.telemetry.cpu === 'number'));
    }
  }
  const prodDash = await request(app)
    .get('/api/dashboard?environment=Production&range=6h')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(prodDash.status, 200);
  assert.ok(prodDash.body.data.services.every((s) => s.environment === 'Production'));

  const filteredAnalytics = await request(app)
    .get('/api/analytics?environment=Production&window=7d')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(filteredAnalytics.status, 200);
  assert.equal(filteredAnalytics.body.success, true);
});

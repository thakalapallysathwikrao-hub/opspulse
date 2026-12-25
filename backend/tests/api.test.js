const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';

const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const { seedDatabase } = require('../src/utils/seedData');

let mongoServer;
let createdServiceId;
let createdUserId;
let createdIncidentId;
let createdDeploymentId;

describe('OpsPulse REST API Integration Tests', () => {
  before(async () => {
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await connectDB(uri);
    await seedDatabase({ reset: true });
  });

  after(async () => {
    await disconnectDB();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('GET /api/health returns healthy status and collection counts', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.status, 'healthy');
    assert.equal(res.body.database.state, 'connected');
    assert.ok(res.body.collections.services >= 6);
  });

  it('POST /api/users creates a new engineer', async () => {
    const res = await request(app).post('/api/users').send({
      name: 'Kiran Patel',
      email: 'kiran.patel@friggacloud.io',
      role: 'SRE',
      team: 'Reliability',
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.avatarInitials, 'KP');
    createdUserId = res.body.data._id;
  });

  it('POST /api/services validates required fields', async () => {
    const res = await request(app).post('/api/services').send({
      name: 'A',
    });
    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.ok(Array.isArray(res.body.errors));
  });

  it('POST /api/services creates a service and prevents duplicates', async () => {
    const createRes = await request(app).post('/api/services').send({
      name: 'Search Index Cluster',
      description: 'Distributed full-text search index powering log queries.',
      environment: 'Production',
      status: 'Operational',
      ownerTeam: 'Data Platform',
    });
    assert.equal(createRes.status, 201);
    createdServiceId = createRes.body.data._id;

    const dupRes = await request(app).post('/api/services').send({
      name: 'Search Index Cluster',
      description: 'Duplicate entry test.',
      environment: 'Production',
      ownerTeam: 'Data Platform',
    });
    assert.equal(dupRes.status, 409);
  });

  it('GET /api/services/:id handles invalid ObjectId and missing records', async () => {
    const badId = await request(app).get('/api/services/not-a-valid-id');
    assert.equal(badId.status, 400);

    const missing = await request(app).get('/api/services/507f1f77bcf86cd799439011');
    assert.equal(missing.status, 404);
  });

  it('POST /api/incidents creates an incident linked to service', async () => {
    const reportedAt = new Date(Date.now() - 45 * 60 * 1000).toISOString();
    const res = await request(app).post('/api/incidents').send({
      title: 'Search shard failover spike',
      description: 'Primary shard 2 rotated unexpectedly causing elevated query timeouts.',
      service: createdServiceId,
      severity: 'High',
      reportedAt,
    });
    assert.equal(res.status, 201);
    assert.match(res.body.data.incidentKey, /^INC-\d+$/);
    assert.equal(res.body.data.status, 'Open');
    createdIncidentId = res.body.data._id;
  });

  it('PATCH /api/incidents/:id/assign assigns an engineer', async () => {
    const res = await request(app)
      .patch(`/api/incidents/${createdIncidentId}/assign`)
      .send({ assignedTo: createdUserId, actorName: 'QA Runner' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.assignedTo._id, createdUserId);
  });

  it('POST /api/incidents/:id/updates adds an investigation update', async () => {
    const res = await request(app)
      .post(`/api/incidents/${createdIncidentId}/updates`)
      .send({ message: 'Replica promoted successfully, monitoring latency.', actorName: 'Kiran Patel' });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.action, 'investigation_update');
  });

  it('PATCH /api/incidents/:id/status resolves incident and calculates resolution time', async () => {
    const res = await request(app)
      .patch(`/api/incidents/${createdIncidentId}/status`)
      .send({
        status: 'Resolved',
        resolutionNotes: 'Rebalanced shards and verified zero dropped queries.',
        actorName: 'Kiran Patel',
      });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'Resolved');
    assert.ok(res.body.data.resolvedAt);
    assert.ok(res.body.data.resolutionTimeMinutes >= 40);
  });

  it('GET /api/incidents supports search, status, severity, and sort=severity filters', async () => {
    const res = await request(app).get('/api/incidents?search=Search%20shard&status=Resolved&severity=High&sort=severity');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0]._id, createdIncidentId);
  });

  it('POST /api/deployments creates a deployment record and updates status', async () => {
    const res = await request(app).post('/api/deployments').send({
      service: createdServiceId,
      version: 'v1.4.2',
      environment: 'Production',
      status: 'In Progress',
      deployedBy: createdUserId,
      releaseNotes: 'Rolling out shard rebalancing fix.',
    });
    assert.equal(res.status, 201);
    assert.match(res.body.data.deploymentKey, /^DEP-\d+$/);
    createdDeploymentId = res.body.data._id;

    const patchRes = await request(app)
      .patch(`/api/deployments/${createdDeploymentId}/status`)
      .send({ status: 'Success' });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.data.status, 'Success');
  });

  it('GET /api/analytics/* endpoints return real aggregated metrics', async () => {
    const overview = await request(app).get('/api/analytics/overview');
    assert.equal(overview.status, 200);
    assert.ok(overview.body.data.incidents.total >= 13);
    assert.ok(overview.body.data.deployments.total >= 15);
    assert.ok(overview.body.data.deployments.successPercentage > 0);

    const incAnalytics = await request(app).get('/api/analytics/incidents?days=14');
    assert.equal(incAnalytics.status, 200);
    assert.equal(incAnalytics.body.data.bySeverity.length, 4);
    assert.equal(incAnalytics.body.data.byStatus.length, 3);
    assert.equal(incAnalytics.body.data.trends.length, 14);

    const depAnalytics = await request(app).get('/api/analytics/deployments?days=14');
    assert.equal(depAnalytics.status, 200);
    assert.equal(depAnalytics.body.data.byEnvironment.length, 3);
    assert.equal(depAnalytics.body.data.trends.length, 14);
  });

  it('GET /api/unknown returns 404 JSON response', async () => {
    const res = await request(app).get('/api/unknown-route');
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
  });
});

const request = require('supertest');
const app = require('../app');
const { pool } = require('../config/db');

describe('PlacementPro Backend Integration Test Suite', () => {
  // Remote TiDB queries can exceed Jest's 5s default during a cold connection.
  jest.setTimeout(30000);
  let adminToken;
  let recruiterToken;
  let studentToken;
  let sampleJobId;

  beforeAll(async () => {
    // 1. Authenticate Admin
    const adminRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@placementpro.edu', password: 'Admin@123' });
    expect(adminRes.status).toBe(200);
    adminToken = adminRes.body.data.accessToken;

    // 2. Authenticate Recruiter
    const recRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'recruiter.google@placementpro.edu', password: 'Recruiter@123' });
    expect(recRes.status).toBe(200);
    recruiterToken = recRes.body.data.accessToken;

    // 3. Authenticate Student
    const stuRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alex.cse@placementpro.edu', password: 'Student@123' });
    expect(stuRes.status).toBe(200);
    studentToken = stuRes.body.data.accessToken;
  });

  afterAll(async () => {
    await pool.end();
  });

  // Test 1: Health Check
  test('GET /api/health should return HEALTHY status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('HEALTHY');
  });

  // Test 2: Authentication & Invalid Password
  test('POST /api/auth/login with invalid password should fail with 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@placementpro.edu', password: 'WrongPassword!99' });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  // Test 3: Role-Based Authorization
  test('Student accessing Admin API (/api/admin/overview) must be rejected with 403', async () => {
    const res = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  test('Student accessing Recruiter API (/api/recruiters/dashboard) must be rejected with 403', async () => {
    const res = await request(app)
      .get('/api/recruiters/dashboard')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  test('Recruiter accessing Admin API (/api/admin/overview) must be rejected with 403', async () => {
    const res = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${recruiterToken}`);
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  // Test 4: Jobs & Eligibility Verification
  test('GET /api/jobs should return published jobs list', async () => {
    const res = await request(app)
      .get('/api/jobs')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
    sampleJobId = res.body.data[0].id;
  });

  test('GET /api/jobs/:id/check-eligibility evaluates real academic criteria', async () => {
    const res = await request(app)
      .get(`/api/jobs/${sampleJobId}/check-eligibility`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('isEligible');
    expect(res.body.data).toHaveProperty('breakdown');
  });

  // Test 5: Duplicate Application Prevention
  test('POST /api/jobs/:id/apply creates at most one application per student and job', async () => {
    // The first request may apply or find an application from an earlier test run.
    const first = await request(app)
      .post(`/api/jobs/${sampleJobId}/apply`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({});
    expect([201, 409]).toContain(first.status);
    const duplicate = await request(app)
      .post(`/api/jobs/${sampleJobId}/apply`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({});
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.success).toBe(false);
  });

  // Test 6: Dynamic Recruitment Rounds & Progression
  test('GET /api/rounds/drive/:driveId returns configured rounds in sequence', async () => {
    const [drives] = await pool.query('SELECT id FROM placement_drives LIMIT 1');
    const driveId = drives[0].id;

    const res = await request(app)
      .get(`/api/rounds/drive/${driveId}`)
      .set('Authorization', `Bearer ${recruiterToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data[0].round_number).toBe(1);
  });

  // Test 7: Marks Validation
  test('POST /api/rounds/:roundId/evaluate rejects marks greater than maximum marks', async () => {
    const [rounds] = await pool.query('SELECT id, max_marks FROM recruitment_rounds LIMIT 1');
    const round = rounds[0];

    const res = await request(app)
      .post(`/api/rounds/${round.id}/evaluate`)
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({
        roundCandidateId: 1,
        applicationId: 1,
        marksObtained: round.max_marks + 50 // Exceeds max marks!
      });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  // Test 8: Analytics & Reporting
  test('GET /api/analytics/dashboard returns calculated metrics from MySQL views', async () => {
    const res = await request(app)
      .get('/api/analytics/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('metrics');
    expect(res.body.data).toHaveProperty('departments');
    expect(res.body.data).toHaveProperty('funnel');
  });

  // Test 9: CSV Report Export
  test('GET /api/analytics/export?type=students returns valid CSV stream', async () => {
    const res = await request(app)
      .get('/api/analytics/export?type=students')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.text).toContain('Student ID');
  });
});

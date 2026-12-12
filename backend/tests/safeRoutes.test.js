const request = require('supertest');
const app = require('../app');
const { pool } = require('../config/db');

describe('Database-free API checks', () => {
  test('health endpoint is available without authentication', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('HEALTHY');
  });

  test('private notification endpoint rejects a missing token', async () => {
    const response = await request(app).get('/api/notifications');

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  test('database health reports unavailable without exposing configuration', async () => {
    const query = jest.spyOn(pool, 'query').mockRejectedValueOnce(new Error('offline test connection'));
    try {
      const response = await request(app).get('/api/health/database');
      expect(response.status).toBe(503);
      expect(response.body).toEqual({ status: 'UNAVAILABLE', database: 'disconnected' });
    } finally {
      query.mockRestore();
    }
  });

  test('CORS does not allow an origin outside the configured allowlist', async () => {
    const response = await request(app)
      .get('/api/health')
      .set('Origin', 'https://not-allowed.example');

    expect(response.status).toBe(403);
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  test('CORS permits the current Vite frontend port 5174 preflight', async () => {
    const response = await request(app)
      .options('/api/auth/login')
      .set('Origin', 'http://localhost:5174')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type');

    expect(response.status).toBe(204);
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5174');
    expect(response.headers['access-control-allow-methods']).toContain('POST');
  });
});

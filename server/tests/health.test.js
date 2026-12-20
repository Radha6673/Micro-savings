const request = require('supertest');
const app = require('../src/app');
const monitoring = require('../src/services/monitoring');

describe('Health Check & Uptime Monitoring', () => {
  it('GET /api/health returns 200 ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ status: 'ok', service: 'microsave-server' });
  });

  it('GET /api/health/details reports uptime, memory, and request metrics', async () => {
    const res = await request(app).get('/api/health/details');
    // Without active DB connection in unit test, returns 503 degraded
    expect(res.statusCode).toBe(503);
    expect(res.body.status).toBe('degraded');
    expect(res.body.database).toBe('disconnected');
    expect(typeof res.body.uptimeSeconds).toBe('number');
    expect(typeof res.body.memoryMb).toBe('number');
    expect(res.body.stats.requests).toBeGreaterThanOrEqual(2);
  });

  it('tracks 5xx error counts in monitoring snapshot', () => {
    const before = monitoring.getHealthSnapshot().stats.errors5xx;
    monitoring.recordServerError();
    const after = monitoring.getHealthSnapshot().stats.errors5xx;
    expect(after).toBe(before + 1);
  });
});

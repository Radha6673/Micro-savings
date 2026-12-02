const request = require('supertest');
const app = require('../src/app');

describe('Health Check', () => {
  it('GET /api/health returns 200 ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ status: 'ok', service: 'microsave-server' });
  });
});

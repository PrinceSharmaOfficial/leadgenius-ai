import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app';

describe('GET /api/v1/health', () => {
  const app = createApp();

  it('returns 200 OK with service metadata and database status', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      service: 'leadgenius-ai-api',
      status: 'ok',
    });
    expect(res.body.data.database).toHaveProperty('status');
    expect(typeof res.body.data.uptimeSeconds).toBe('number');
  });

  it('returns 404 JSON error for unknown routes', async () => {
    const res = await request(app).get('/api/v1/unknown-endpoint');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('NOT_FOUND');
  });
});

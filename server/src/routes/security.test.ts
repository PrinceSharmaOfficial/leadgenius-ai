import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { clearTestDb, startTestDb, stopTestDb } from '../test/mongoTestHelper';

describe('Security Hardening & Tenant Isolation', () => {
  const app = createApp();

  beforeAll(async () => {
    await startTestDb();
  }, 120_000);

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  it('strips MongoDB operator injection keys and hides X-Powered-By header', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: { $gt: '' },
        password: 'Password123!',
      })
      .expect(400);

    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.body.success).toBe(false);
  });

  it('blocks unauthenticated requests and rejects spoofed X-Workspace-Id headers', async () => {
    await request(app).get('/api/v1/leads').expect(401);

    const agentA = request.agent(app);
    await agentA
      .post('/api/v1/auth/register')
      .send({
        name: 'User A',
        email: 'usera@sec.ai',
        password: 'Password123!',
        workspaceName: 'Workspace A',
      })
      .expect(201);

    const meA = await agentA.get('/api/v1/auth/me').expect(200);
    const wsAId = meA.body.data.workspaces[0].id;

    const agentB = request.agent(app);
    await agentB
      .post('/api/v1/auth/register')
      .send({
        name: 'User B',
        email: 'userb@sec.ai',
        password: 'Password123!',
        workspaceName: 'Workspace B',
      })
      .expect(201);

    // User B tries to spoof X-Workspace-Id to User A's workspace
    await agentB
      .get('/api/v1/leads')
      .set('X-Workspace-Id', wsAId)
      .expect(403);
  });
});

import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { clearTestDb, startTestDb, stopTestDb } from '../test/mongoTestHelper';

describe('Authentication, Workspace & Tenant Isolation', () => {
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

  it('registers a user, creates an Owner workspace, sets HTTP-only cookies, and returns /auth/me', async () => {
    const agent = request.agent(app);

    const regRes = await agent.post('/api/v1/auth/register').send({
      name: 'Aarav Sharma',
      email: 'aarav@agency.in',
      password: 'Password123!',
      workspaceName: 'Growth Studio',
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.success).toBe(true);
    expect(regRes.body.data.user.email).toBe('aarav@agency.in');
    expect(regRes.body.data.activeWorkspace.name).toBe('Growth Studio');
    expect(regRes.body.data.activeWorkspace.role).toBe('Owner');

    const cookies = regRes.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((c) => c.includes('lg_access_token=') && c.includes('HttpOnly'))).toBe(true);
    expect(cookies.some((c) => c.includes('lg_refresh_token=') && c.includes('HttpOnly'))).toBe(true);

    const meRes = await agent.get('/api/v1/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.name).toBe('Aarav Sharma');
    expect(meRes.body.data.workspaces).toHaveLength(1);
  });

  it('rejects duplicate registration and invalid login credentials', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Priya Nair',
      email: 'priya@studio.in',
      password: 'Password123!',
    });

    const dupRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Priya Duplicate',
      email: 'priya@studio.in',
      password: 'Password123!',
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe('EMAIL_EXISTS');

    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'priya@studio.in',
      password: 'WrongPassword!',
    });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('enforces strict tenant isolation so User B cannot switch to User A workspace', async () => {
    const agentA = request.agent(app);
    const agentB = request.agent(app);

    const resA = await agentA.post('/api/v1/auth/register').send({
      name: 'User A',
      email: 'usera@example.com',
      password: 'Password123!',
      workspaceName: 'Alpha Tenant',
    });
    const workspaceAId = resA.body.data.activeWorkspace.id;

    await agentB.post('/api/v1/auth/register').send({
      name: 'User B',
      email: 'userb@example.com',
      password: 'Password123!',
      workspaceName: 'Beta Tenant',
    });

    const forbiddenSwitch = await agentB.post(`/api/v1/workspaces/${workspaceAId}/switch`);
    expect(forbiddenSwitch.status).toBe(403);
    expect(forbiddenSwitch.body.code).toBe('WORKSPACE_FORBIDDEN');
  });

  it('allows creating and switching between owned workspaces and logging out', async () => {
    const agent = request.agent(app);

    await agent.post('/api/v1/auth/register').send({
      name: 'Rohan Mehta',
      email: 'rohan@example.com',
      password: 'Password123!',
      workspaceName: 'Primary Co',
    });

    const createWs = await agent.post('/api/v1/workspaces').send({
      name: 'Secondary Co',
    });
    expect(createWs.status).toBe(201);
    const secondWsId = createWs.body.data.id;

    const listRes = await agent.get('/api/v1/workspaces');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(2);

    const switchRes = await agent.post(`/api/v1/workspaces/${secondWsId}/switch`);
    expect(switchRes.status).toBe(200);
    expect(switchRes.body.data.name).toBe('Secondary Co');

    const logoutRes = await agent.post('/api/v1/auth/logout');
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await agent.get('/api/v1/auth/me');
    expect(meAfterLogout.status).toBe(401);
  });

  it('supports forgot-password and reset-password flow', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Neha Kapoor',
      email: 'neha@example.com',
      password: 'OldPassword123!',
    });

    const forgotRes = await request(app).post('/api/v1/auth/forgot-password').send({
      email: 'neha@example.com',
    });
    expect(forgotRes.status).toBe(200);
    const resetToken = forgotRes.body.data.resetTokenPreview;
    expect(typeof resetToken).toBe('string');

    const resetRes = await request(app).post('/api/v1/auth/reset-password').send({
      token: resetToken,
      password: 'NewPassword456!',
    });
    expect(resetRes.status).toBe(200);

    const oldLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'neha@example.com',
      password: 'OldPassword123!',
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'neha@example.com',
      password: 'NewPassword456!',
    });
    expect(newLogin.status).toBe(200);
  });
});

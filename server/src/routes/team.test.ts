import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { clearTestDb, startTestDb, stopTestDb } from '../test/mongoTestHelper';

describe('Team Management & Audit Logs API', () => {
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

  it('invites existing user, updates role/status, enforces RBAC for Employee, and records audit logs', async () => {
    const ownerAgent = request.agent(app);
    await ownerAgent
      .post('/api/v1/auth/register')
      .send({
        name: 'Team Owner',
        email: 'owner@team.ai',
        password: 'Password123!',
        workspaceName: 'Agency Alpha',
      })
      .expect(201);

    // Register a second user (who has their own workspace initially)
    const empAgent = request.agent(app);
    await empAgent
      .post('/api/v1/auth/register')
      .send({
        name: 'Sam Rep',
        email: 'sam@team.ai',
        password: 'Password123!',
        workspaceName: 'Sam Personal',
      })
      .expect(201);

    // Owner invites Sam as Employee
    const inviteRes = await ownerAgent
      .post('/api/v1/settings/team/invite')
      .send({ email: 'sam@team.ai', role: 'Employee' })
      .expect(201);

    const samMembershipId = inviteRes.body.data.membershipId;
    expect(inviteRes.body.data.status).toBe('active');
    expect(inviteRes.body.data.role).toBe('Employee');

    // List team members
    const listRes = await ownerAgent.get('/api/v1/settings/team').expect(200);
    expect(listRes.body.data.length).toBe(2);

    // Owner updates Sam to Admin
    const roleRes = await ownerAgent
      .patch(`/api/v1/settings/team/${samMembershipId}/role`)
      .send({ role: 'Admin' })
      .expect(200);
    expect(roleRes.body.data.role).toBe('Admin');

    // Demote back to Employee and verify Employee cannot view audit logs in Agency Alpha
    await ownerAgent
      .patch(`/api/v1/settings/team/${samMembershipId}/role`)
      .send({ role: 'Employee' })
      .expect(200);

    const ownerMe = await ownerAgent.get('/api/v1/auth/me').expect(200);
    const alphaWsId = ownerMe.body.data.workspaces[0].id;

    // Sam switches to Agency Alpha
    await empAgent.post(`/api/v1/workspaces/${alphaWsId}/switch`).expect(200);

    // Sam (Employee) is blocked from audit logs and inviting
    await empAgent.get('/api/v1/settings/audit-logs').expect(403);
    await empAgent
      .post('/api/v1/settings/team/invite')
      .send({ email: 'new@team.ai', role: 'Employee' })
      .expect(403);

    // Owner can view audit logs
    const auditRes = await ownerAgent.get('/api/v1/settings/audit-logs').expect(200);
    expect(auditRes.body.data.length).toBeGreaterThanOrEqual(3);
    const actions = auditRes.body.data.map((l: { action: string }) => l.action);
    expect(actions).toContain('team.invite');
    expect(actions).toContain('team.role_change');
  });
});

import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { setGeminiGatewayForTests } from '../services/ai.service';
import { clearTestDb, startTestDb, stopTestDb } from '../test/mongoTestHelper';

describe('Automations, AI Workflow Assistant & Notifications API', () => {
  const app = createApp();

  beforeAll(async () => {
    await startTestDb();
  }, 120_000);

  afterAll(async () => {
    setGeminiGatewayForTests(null);
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    setGeminiGatewayForTests(null);
  });

  async function registerAndLogin() {
    const agent = request.agent(app);
    await agent
      .post('/api/v1/auth/register')
      .send({
        name: 'Auto Owner',
        email: 'auto@leadgenius.ai',
        password: 'Password123!',
        workspaceName: 'Auto Workspace',
      })
      .expect(201);
    return agent;
  }

  it('executes active automation on lead.created when condition matches and logs execution + notifications', async () => {
    const agent = await registerAndLogin();

    const createAutoRes = await agent
      .post('/api/v1/automations')
      .send({
        name: 'High-Value Lead Escalation',
        description: 'Escalate deals above 25,000',
        trigger: { type: 'lead.created' },
        conditions: [{ field: 'estimatedValue', operator: 'gt', value: 25000 }],
        actions: [
          { type: 'mark_high_priority', config: {} },
          {
            type: 'create_task',
            config: { title: 'Call enterprise prospect', priority: 'High', dueInDays: 1 },
          },
          { type: 'notify_admins', config: { message: 'High value lead arrived!' } },
        ],
      })
      .expect(201);

    const automationId = createAutoRes.body.data._id;
    expect(createAutoRes.body.data.isActive).toBe(false);

    const activateRes = await agent
      .post(`/api/v1/automations/${automationId}/activate`)
      .send({ isActive: true })
      .expect(200);
    expect(activateRes.body.data.isActive).toBe(true);

    const lowLeadRes = await agent
      .post('/api/v1/leads')
      .send({
        name: 'Small Deal Lead',
        source: 'Website',
        status: 'New',
        priority: 'Low',
        estimatedValue: 10000,
      })
      .expect(201);
    expect(lowLeadRes.body.data.priority).toBe('Low');

    const highLeadRes = await agent
      .post('/api/v1/leads')
      .send({
        name: 'Enterprise Deal Lead',
        source: 'Website',
        status: 'New',
        priority: 'Medium',
        estimatedValue: 45000,
      })
      .expect(201);
    expect(highLeadRes.body.data.priority).toBe('High');

    const tasksRes = await agent.get('/api/v1/tasks').expect(200);
    expect(tasksRes.body.data.length).toBe(1);
    expect(tasksRes.body.data[0].title).toBe('Call enterprise prospect');

    const notifRes = await agent.get('/api/v1/notifications').expect(200);
    expect(notifRes.body.data.unreadCount).toBe(1);
    expect(notifRes.body.data.items[0].message).toBe('High value lead arrived!');

    const notifId = notifRes.body.data.items[0]._id;
    await agent.patch(`/api/v1/notifications/${notifId}/read`).expect(200);

    const notifAfterRead = await agent.get('/api/v1/notifications').expect(200);
    expect(notifAfterRead.body.data.unreadCount).toBe(0);

    const execRes = await agent
      .get(`/api/v1/automations/${automationId}/executions`)
      .expect(200);
    expect(execRes.body.data.length).toBe(2);
    const statuses = execRes.body.data.map((e: { status: string }) => e.status);
    expect(statuses).toContain('success');
    expect(statuses).toContain('skipped');
  });

  it('converts natural language into a proposed workflow requiring approval', async () => {
    const agent = await registerAndLogin();

    setGeminiGatewayForTests({
      async generateJson() {
        return {
          text: JSON.stringify({
            name: 'Website Dev Lead Alert',
            description: 'Notify assignee and create follow-up task for website leads',
            trigger: { type: 'lead.created' },
            conditions: [{ field: 'serviceInterest', operator: 'contains', value: 'website' }],
            actions: [
              { type: 'notify_assignee', config: { message: 'New website lead assigned' } },
              { type: 'create_task', config: { title: 'Send discovery link', priority: 'High', dueInDays: 1 } },
            ],
            summary: 'Triggers on new website development leads to notify assignee and schedule follow-up.',
          }),
          usage: { promptTokenCount: 90, candidatesTokenCount: 70, totalTokenCount: 160 },
        };
      },
    });

    const res = await agent
      .post('/api/v1/ai/workflow-assistant')
      .send({
        instruction:
          'When a new website development lead arrives, notify the assigned employee and create a follow-up task.',
      })
      .expect(200);

    expect(res.body.data.requiresApproval).toBe(true);
    expect(res.body.data.proposedWorkflow.trigger.type).toBe('lead.created');
    expect(res.body.data.proposedWorkflow.actions.length).toBe(2);
  });
});

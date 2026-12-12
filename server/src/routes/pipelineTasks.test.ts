import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { clearTestDb, startTestDb, stopTestDb } from '../test/mongoTestHelper';

describe('Sales Pipeline & Tasks', () => {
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

  it('auto-seeds default pipeline stages, moves leads across stages, and computes stage analytics', async () => {
    const agent = request.agent(app);
    await agent.post('/api/v1/auth/register').send({
      name: 'Pipeline Owner',
      email: 'pipe@agency.in',
      password: 'Password123!',
    });

    const leadRes = await agent.post('/api/v1/leads').send({
      name: 'Enterprise Deal',
      estimatedValue: 120000,
      status: 'New',
    });
    const leadId = leadRes.body.data._id;

    const pipeRes = await agent.get('/api/v1/pipelines');
    expect(pipeRes.status).toBe(200);
    expect(pipeRes.body.data.stages).toHaveLength(7);
    expect(pipeRes.body.data.analytics.totalPipelineValue).toBe(120000);

    const moveRes = await agent.patch(`/api/v1/leads/${leadId}/stage`).send({
      status: 'Proposal Sent',
    });
    expect(moveRes.status).toBe(200);
    expect(moveRes.body.data.status).toBe('Proposal Sent');

    const afterPipe = await agent.get('/api/v1/pipelines');
    const proposalStage = afterPipe.body.data.analytics.stages.find(
      (s: { name: string }) => s.name === 'Proposal Sent'
    );
    expect(proposalStage.count).toBe(1);
    expect(proposalStage.totalValue).toBe(120000);
  });

  it('creates tasks, toggles completion, spawns next recurring task, and enforces tenant isolation', async () => {
    const agentA = request.agent(app);
    const agentB = request.agent(app);

    await agentA.post('/api/v1/auth/register').send({
      name: 'User A',
      email: 'taska@example.com',
      password: 'Password123!',
    });
    await agentB.post('/api/v1/auth/register').send({
      name: 'User B',
      email: 'taskb@example.com',
      password: 'Password123!',
    });

    const createRes = await agentA.post('/api/v1/tasks').send({
      title: 'Weekly follow-up call',
      priority: 'High',
      recurring: 'weekly',
      dueDate: '2026-12-15',
    });
    expect(createRes.status).toBe(201);
    const taskId = createRes.body.data._id;

    const toggleRes = await agentA.patch(`/api/v1/tasks/${taskId}/toggle`);
    expect(toggleRes.status).toBe(200);
    expect(toggleRes.body.data.task.status).toBe('Completed');
    expect(toggleRes.body.data.nextRecurringTask).toBeTruthy();
    expect(toggleRes.body.data.nextRecurringTask.status).toBe('Pending');

    const listA = await agentA.get('/api/v1/tasks');
    expect(listA.body.data).toHaveLength(2);

    const forbiddenToggle = await agentB.patch(`/api/v1/tasks/${taskId}/toggle`);
    expect(forbiddenToggle.status).toBe(404);
  });
});

import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { clearTestDb, startTestDb, stopTestDb } from '../test/mongoTestHelper';

describe('SaaS Billing & Subscription Plans API', () => {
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

  it('retrieves billing overview + usage, upgrades to Pro with invoice, and schedules cancellation', async () => {
    const agent = request.agent(app);
    await agent
      .post('/api/v1/auth/register')
      .send({
        name: 'Billing Owner',
        email: 'billing@leadgenius.ai',
        password: 'Password123!',
        workspaceName: 'Billing Workspace',
      })
      .expect(201);

    const overviewRes = await agent.get('/api/v1/settings/billing').expect(200);
    expect(overviewRes.body.data.subscription.plan).toBe('free');
    expect(overviewRes.body.data.plans.length).toBe(3);
    expect(overviewRes.body.data.usage.members).toBe(1);

    const subRes = await agent
      .post('/api/v1/settings/billing/subscribe')
      .send({
        plan: 'pro',
        billingCycle: 'monthly',
        provider: 'razorpay',
      })
      .expect(200);

    expect(subRes.body.data.plan).toBe('pro');
    expect(subRes.body.data.amount).toBe(1499);
    expect(subRes.body.data.invoices.length).toBe(1);
    expect(subRes.body.data.invoices[0].status).toBe('paid');

    // Verify Workspace.plan updated via /auth/me
    const meRes = await agent.get('/api/v1/auth/me').expect(200);
    expect(meRes.body.data.workspaces[0].plan).toBe('pro');

    const cancelRes = await agent
      .post('/api/v1/settings/billing/cancel')
      .send({})
      .expect(200);
    expect(cancelRes.body.data.cancelAtPeriodEnd).toBe(true);
  });
});

import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { clearTestDb, startTestDb, stopTestDb } from '../test/mongoTestHelper';

describe('Dashboard & Analytics Calculations', () => {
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

  it('computes accurate KPIs, conversion rate, revenue, and team stats from real records with tenant isolation', async () => {
    const agentA = request.agent(app);
    const agentB = request.agent(app);

    await agentA.post('/api/v1/auth/register').send({
      name: 'Analytics Owner',
      email: 'analytics@a.in',
      password: 'Password123!',
    });

    await agentB.post('/api/v1/auth/register').send({
      name: 'Other Tenant',
      email: 'analytics@b.in',
      password: 'Password123!',
    });

    await agentA.post('/api/v1/leads').send({
      name: 'Lead 1',
      source: 'Website',
      status: 'Converted',
      estimatedValue: 50000,
    });
    await agentA.post('/api/v1/leads').send({
      name: 'Lead 2',
      source: 'LinkedIn',
      status: 'Qualified',
      estimatedValue: 30000,
    });
    await agentA.post('/api/v1/leads').send({
      name: 'Lead 3',
      source: 'Website',
      status: 'Lost',
      estimatedValue: 20000,
    });

    const overviewA = await agentA.get('/api/v1/analytics/overview');
    expect(overviewA.status).toBe(200);
    expect(overviewA.body.data.kpis.totalLeads).toBe(3);
    expect(overviewA.body.data.kpis.convertedLeads).toBe(1);
    expect(overviewA.body.data.kpis.qualifiedLeads).toBe(1);
    expect(overviewA.body.data.kpis.conversionRate).toBe(33.3);
    expect(overviewA.body.data.kpis.estimatedPipelineValue).toBe(80000);
    expect(overviewA.body.data.kpis.convertedRevenue).toBe(50000);
    expect(overviewA.body.data.sourceBreakdown).toHaveLength(2);

    const revA = await agentA.get('/api/v1/analytics/revenue');
    expect(revA.status).toBe(200);
    expect(revA.body.data.series).toHaveLength(6);

    const teamA = await agentA.get('/api/v1/analytics/team');
    expect(teamA.status).toBe(200);
    expect(teamA.body.data.team).toHaveLength(1);

    // Tenant B must see zero metrics
    const overviewB = await agentB.get('/api/v1/analytics/overview');
    expect(overviewB.status).toBe(200);
    expect(overviewB.body.data.kpis.totalLeads).toBe(0);
    expect(overviewB.body.data.kpis.estimatedPipelineValue).toBe(0);
  });
});

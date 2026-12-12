import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { clearTestDb, startTestDb, stopTestDb } from '../test/mongoTestHelper';

describe('CRM Leads, Contacts, Companies & Tenant Isolation', () => {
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

  it('creates, filters, updates, logs activities, bulk updates, exports CSV, and soft-deletes leads', async () => {
    const agent = request.agent(app);
    await agent.post('/api/v1/auth/register').send({
      name: 'Vikram Rao',
      email: 'vikram@agency.in',
      password: 'Password123!',
      workspaceName: 'Agency One',
    });

    const createRes = await agent.post('/api/v1/leads').send({
      name: 'Ananya Verma',
      email: 'ananya@fintech.in',
      companyName: 'FinTech Labs',
      source: 'LinkedIn',
      status: 'New',
      priority: 'High',
      estimatedValue: 75000,
      customFields: { industry: 'Fintech' },
    });
    expect(createRes.status).toBe(201);
    const leadId = createRes.body.data._id;

    const listRes = await agent.get('/api/v1/leads?q=Ananya&status=New');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.meta.total).toBe(1);

    const activityRes = await agent.post(`/api/v1/leads/${leadId}/activities`).send({
      type: 'call',
      description: 'Discovery call scheduled for Friday',
    });
    expect(activityRes.status).toBe(201);

    const detailRes = await agent.get(`/api/v1/leads/${leadId}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.activities.length).toBeGreaterThanOrEqual(2);

    const bulkRes = await agent.post('/api/v1/leads/bulk').send({
      ids: [leadId],
      action: 'status',
      status: 'Qualified',
    });
    expect(bulkRes.status).toBe(200);
    expect(bulkRes.body.data.modifiedCount).toBe(1);

    const csvRes = await agent.get('/api/v1/leads/export');
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain('Ananya Verma');
    expect(csvRes.text).toContain('Qualified');

    const delRes = await agent.delete(`/api/v1/leads/${leadId}`);
    expect(delRes.status).toBe(200);

    const afterDelList = await agent.get('/api/v1/leads');
    expect(afterDelList.body.data).toHaveLength(0);
  });

  it('prevents cross-tenant access to leads, contacts, and companies', async () => {
    const agentA = request.agent(app);
    const agentB = request.agent(app);

    await agentA.post('/api/v1/auth/register').send({
      name: 'Tenant A User',
      email: 'a@tenant.com',
      password: 'Password123!',
    });

    await agentB.post('/api/v1/auth/register').send({
      name: 'Tenant B User',
      email: 'b@tenant.com',
      password: 'Password123!',
    });

    const companyA = await agentA.post('/api/v1/companies').send({ name: 'Secret Corp' });
    const contactA = await agentA.post('/api/v1/contacts').send({
      firstName: 'Secret',
      lastName: 'Contact',
      companyId: companyA.body.data._id,
    });
    const leadA = await agentA.post('/api/v1/leads').send({
      name: 'Secret Lead',
      companyId: companyA.body.data._id,
      contactId: contactA.body.data._id,
    });

    expect((await agentB.get(`/api/v1/leads/${leadA.body.data._id}`)).status).toBe(404);
    expect((await agentB.patch(`/api/v1/leads/${leadA.body.data._id}`).send({ status: 'Lost' })).status).toBe(404);
    expect((await agentB.delete(`/api/v1/leads/${leadA.body.data._id}`)).status).toBe(404);
    expect((await agentB.get(`/api/v1/contacts/${contactA.body.data._id}`)).status).toBe(404);
    expect((await agentB.get(`/api/v1/companies/${companyA.body.data._id}`)).status).toBe(404);

    const bLeads = await agentB.get('/api/v1/leads');
    expect(bLeads.body.data).toHaveLength(0);
  });
});

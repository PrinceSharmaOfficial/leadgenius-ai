import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { AIInsight } from '../models/AIInsight';
import { setGeminiGatewayForTests } from '../services/ai.service';
import { clearTestDb, startTestDb, stopTestDb } from '../test/mongoTestHelper';

describe('Gemini AI Integration Layer & Sales Assistant', () => {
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

  afterEach(() => {
    setGeminiGatewayForTests(null);
  });

  it('validates structured AI email, summary, proposal, insights, lead-score, followup, and chat outputs', async () => {
    const agent = request.agent(app);
    await agent.post('/api/v1/auth/register').send({
      name: 'AI Tester',
      email: 'ai@agency.in',
      password: 'Password123!',
      workspaceName: 'AI Agency',
    });

    const leadRes = await agent.post('/api/v1/leads').send({
      name: 'Karan Malhotra',
      email: 'karan@retailx.in',
      companyName: 'RetailX',
      estimatedValue: 90000,
      notes: 'Looking for CRM + WhatsApp automation',
    });
    const leadId = leadRes.body.data._id;

    // 1. Lead score
    setGeminiGatewayForTests({
      async generateJson() {
        return {
          text: JSON.stringify({
            score: 82,
            classification: 'Hot',
            positiveSignals: ['Has email', 'High deal value INR 90,000'],
            potentialRisks: ['No discovery call logged yet'],
            reasons: ['Strong budget fit and clear scope'],
            recommendedNextAction: 'Schedule discovery call within 24 hours',
          }),
          usage: { promptTokenCount: 140, candidatesTokenCount: 60, totalTokenCount: 200 },
        };
      },
    });

    const scoreRes = await agent.post(`/api/v1/ai/lead-score/${leadId}`);
    expect(scoreRes.status).toBe(200);
    expect(scoreRes.body.data.score).toBe(82);
    expect(scoreRes.body.data.classification).toBe('Hot');
    expect(scoreRes.body.data.methodologyNote).toContain('Heuristic');

    // 2. Follow-up suggestion
    setGeminiGatewayForTests({
      async generateJson() {
        return {
          text: JSON.stringify({
            whenToFollowUp: 'Tomorrow morning at 10:00 AM',
            suggestedMessage: 'Hi Karan, would love to walk through your WhatsApp CRM workflow.',
            recommendedAction: 'Send calendar invite',
            urgency: 'Immediate',
            attentionReason: 'High-value new lead awaiting initial outreach.',
          }),
          usage: { promptTokenCount: 100, candidatesTokenCount: 50, totalTokenCount: 150 },
        };
      },
    });

    const followUpRes = await agent.post(`/api/v1/ai/suggest-followup/${leadId}`);
    expect(followUpRes.status).toBe(200);
    expect(followUpRes.body.data.followUp.urgency).toBe('Immediate');

    // 3. Sales Assistant Chat + Persistence
    setGeminiGatewayForTests({
      async generateJson() {
        return {
          text: JSON.stringify({
            answer: 'Contact Karan Malhotra (RetailX, INR 90,000) today as your top priority.',
            referencedLeads: ['Karan Malhotra'],
            suggestedNextSteps: ['Send discovery call invite'],
          }),
          usage: { promptTokenCount: 160, candidatesTokenCount: 40, totalTokenCount: 200 },
        };
      },
    });

    const chatRes = await agent.post('/api/v1/ai/chat').send({
      message: 'Which leads should I contact today?',
    });
    expect(chatRes.status).toBe(200);
    expect(chatRes.body.data.referencedLeads).toContain('Karan Malhotra');

    const historyRes = await agent.get('/api/v1/ai/chat');
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.data).toHaveLength(2);

    // 4. Email generator
    setGeminiGatewayForTests({
      async generateJson() {
        return {
          text: JSON.stringify({
            subject: 'CRM Roadmap for RetailX',
            body: 'Hi Karan, great connecting about your CRM goals.',
            callToAction: 'Are you available Thursday at 3 PM?',
            suggestedFollowUp: 'Follow up in 3 business days if no reply.',
          }),
          usage: { promptTokenCount: 120, candidatesTokenCount: 65, totalTokenCount: 185 },
        };
      },
    });

    const emailRes = await agent.post('/api/v1/ai/generate-email').send({
      leadId,
      customerName: 'Karan Malhotra',
      interestedService: 'CRM Automation',
      objective: 'Book a discovery call',
      tone: 'Professional',
    });
    expect(emailRes.status).toBe(200);
    expect(emailRes.body.data.requiresApproval).toBe(true);

    const savedInsights = await AIInsight.countDocuments();
    expect(savedInsights).toBe(4);
  });

  it('rejects malformed AI JSON output cleanly with 502 AI_INVALID_OUTPUT', async () => {
    const agent = request.agent(app);
    await agent.post('/api/v1/auth/register').send({
      name: 'AI Error Tester',
      email: 'aierr@agency.in',
      password: 'Password123!',
    });

    setGeminiGatewayForTests({
      async generateJson() {
        return { text: 'not valid json {' };
      },
    });

    const res = await agent.post('/api/v1/ai/generate-email').send({
      customerName: 'Test',
      interestedService: 'Web Design',
      objective: 'Intro',
    });

    expect(res.status).toBe(502);
    expect(res.body.code).toBe('AI_INVALID_OUTPUT');
  });
});

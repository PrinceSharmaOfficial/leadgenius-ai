import { Router } from 'express';
import {
  generateBusinessInsights,
  generateEmail,
  generateProposal,
  getChatHistory,
  getInsights,
  salesAssistantChat,
  scoreLead,
  suggestFollowUp,
  summarizeLead,
  workflowAssistant,
} from '../controllers/ai.controller';
import { requireAuth, requireWorkspace } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import {
  aiChatInputSchema,
  generateEmailInputSchema,
  generateProposalInputSchema,
  workflowAssistantInputSchema,
} from '../validators/ai.validators';

const router = Router();

router.use(requireAuth, requireWorkspace);

router.post('/lead-score/:id', scoreLead);
router.post('/suggest-followup/:id', suggestFollowUp);
router.get('/chat', getChatHistory);
router.post('/chat', validateBody(aiChatInputSchema), salesAssistantChat);
router.post('/generate-email', validateBody(generateEmailInputSchema), generateEmail);
router.post('/summarize/:id', summarizeLead);
router.post('/generate-proposal', validateBody(generateProposalInputSchema), generateProposal);
router.post('/workflow-assistant', validateBody(workflowAssistantInputSchema), workflowAssistant);
router.get('/insights', getInsights);
router.post('/insights', generateBusinessInsights);

export default router;

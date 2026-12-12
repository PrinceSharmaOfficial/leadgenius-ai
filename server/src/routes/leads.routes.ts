import { Router } from 'express';
import {
  addLeadActivity,
  assignLead,
  bulkLeadsAction,
  createLead,
  deleteLead,
  exportLeadsCsv,
  getLead,
  listLeadActivities,
  listLeads,
  updateLead,
  updateLeadStage,
} from '../controllers/leads.controller';
import { requireAuth, requireWorkspace } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import {
  assignLeadSchema,
  bulkLeadsSchema,
  createActivitySchema,
  createLeadSchema,
  updateLeadSchema,
  updateLeadStageSchema,
} from '../validators/crm.validators';

const router = Router();

router.use(requireAuth, requireWorkspace);

router.get('/', listLeads);
router.get('/export', exportLeadsCsv);
router.post('/', validateBody(createLeadSchema), createLead);
router.post('/bulk', validateBody(bulkLeadsSchema), bulkLeadsAction);

router.get('/:id', getLead);
router.patch('/:id', validateBody(updateLeadSchema), updateLead);
router.delete('/:id', deleteLead);
router.patch('/:id/assign', validateBody(assignLeadSchema), assignLead);
router.patch('/:id/stage', validateBody(updateLeadStageSchema), updateLeadStage);
router.get('/:id/activities', listLeadActivities);
router.post('/:id/activities', validateBody(createActivitySchema), addLeadActivity);

export default router;

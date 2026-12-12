import { Router } from 'express';
import {
  activateAutomation,
  createAutomation,
  deleteAutomation,
  getAutomationExecutions,
  listAutomations,
  runAutomationNow,
  updateAutomation,
} from '../controllers/automations.controller';
import { requireAuth, requireRole, requireWorkspace } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import {
  activateAutomationSchema,
  createAutomationSchema,
  updateAutomationSchema,
} from '../validators/automation.validators';

const router = Router();

router.use(requireAuth, requireWorkspace);

router.get('/', listAutomations);
router.post('/', validateBody(createAutomationSchema), createAutomation);
router.patch('/:id', validateBody(updateAutomationSchema), updateAutomation);
router.post(
  '/:id/activate',
  requireRole('Owner', 'Admin'),
  validateBody(activateAutomationSchema),
  activateAutomation
);
router.post('/:id/run', runAutomationNow);
router.get('/:id/executions', getAutomationExecutions);
router.delete('/:id', requireRole('Owner', 'Admin'), deleteAutomation);

export default router;

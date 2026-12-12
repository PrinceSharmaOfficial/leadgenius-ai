import { Router } from 'express';
import {
  createWorkspace,
  listWorkspaces,
  switchWorkspace,
} from '../controllers/workspace.controller';
import { requireAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { createWorkspaceSchema } from '../validators/auth.validators';

const router = Router();

router.use(requireAuth);
router.get('/', listWorkspaces);
router.post('/', validateBody(createWorkspaceSchema), createWorkspace);
router.post('/:id/switch', switchWorkspace);

export default router;

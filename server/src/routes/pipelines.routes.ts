import { Router } from 'express';
import { getDefaultPipeline, updatePipelineStages } from '../controllers/pipelines.controller';
import { requireAuth, requireWorkspace } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { updatePipelineStagesSchema } from '../validators/pipelineTasks.validators';

const router = Router();

router.use(requireAuth, requireWorkspace);

router.get('/', getDefaultPipeline);
router.put('/:id/stages', validateBody(updatePipelineStagesSchema), updatePipelineStages);

export default router;

import { Router } from 'express';
import {
  createCompany,
  deleteCompany,
  getCompany,
  listCompanies,
  updateCompany,
} from '../controllers/companies.controller';
import { requireAuth, requireWorkspace } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { createCompanySchema, updateCompanySchema } from '../validators/crm.validators';

const router = Router();

router.use(requireAuth, requireWorkspace);

router.get('/', listCompanies);
router.post('/', validateBody(createCompanySchema), createCompany);
router.get('/:id', getCompany);
router.patch('/:id', validateBody(updateCompanySchema), updateCompany);
router.delete('/:id', deleteCompany);

export default router;

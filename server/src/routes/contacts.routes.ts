import { Router } from 'express';
import {
  createContact,
  deleteContact,
  getContact,
  listContacts,
  updateContact,
} from '../controllers/contacts.controller';
import { requireAuth, requireWorkspace } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { createContactSchema, updateContactSchema } from '../validators/crm.validators';

const router = Router();

router.use(requireAuth, requireWorkspace);

router.get('/', listContacts);
router.post('/', validateBody(createContactSchema), createContact);
router.get('/:id', getContact);
router.patch('/:id', validateBody(updateContactSchema), updateContact);
router.delete('/:id', deleteContact);

export default router;

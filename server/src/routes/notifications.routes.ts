import { Router } from 'express';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../controllers/notifications.controller';
import { requireAuth, requireWorkspace } from '../middleware/auth';

const router = Router();

router.use(requireAuth, requireWorkspace);

router.get('/', listNotifications);
router.patch('/:id/read', markNotificationRead);
router.post('/mark-all-read', markAllNotificationsRead);

export default router;

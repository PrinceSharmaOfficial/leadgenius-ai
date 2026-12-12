import { Router } from 'express';
import {
  getAnalyticsOverview,
  getConversionAnalytics,
  getRevenueAnalytics,
  getTeamAnalytics,
} from '../controllers/analytics.controller';
import { requireAuth, requireWorkspace } from '../middleware/auth';

const router = Router();

router.use(requireAuth, requireWorkspace);

router.get('/overview', getAnalyticsOverview);
router.get('/conversion', getConversionAnalytics);
router.get('/revenue', getRevenueAnalytics);
router.get('/team', getTeamAnalytics);

export default router;

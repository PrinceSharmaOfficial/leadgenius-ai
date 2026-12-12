import { Router } from 'express';
import {
  cancelSubscription,
  getBillingOverview,
  subscribePlan,
  subscribeSchema,
} from '../controllers/billing.controller';
import {
  inviteTeamMember,
  listAuditLogs,
  listTeamMembers,
  removeTeamMember,
  updateMemberRole,
  updateMemberStatus,
} from '../controllers/team.controller';
import { requireAuth, requireRole, requireWorkspace } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import {
  inviteMemberSchema,
  updateMemberRoleSchema,
  updateMemberStatusSchema,
} from '../validators/team.validators';

const router = Router();

router.use(requireAuth, requireWorkspace);

router.get('/team', listTeamMembers);
router.post('/team/invite', requireRole('Owner', 'Admin'), validateBody(inviteMemberSchema), inviteTeamMember);
router.patch(
  '/team/:membershipId/role',
  requireRole('Owner', 'Admin'),
  validateBody(updateMemberRoleSchema),
  updateMemberRole
);
router.patch(
  '/team/:membershipId/status',
  requireRole('Owner', 'Admin'),
  validateBody(updateMemberStatusSchema),
  updateMemberStatus
);
router.delete('/team/:membershipId', requireRole('Owner', 'Admin'), removeTeamMember);

router.get('/audit-logs', requireRole('Owner', 'Admin'), listAuditLogs);

router.get('/billing', getBillingOverview);
router.post(
  '/billing/subscribe',
  requireRole('Owner', 'Admin'),
  validateBody(subscribeSchema),
  subscribePlan
);
router.post('/billing/cancel', requireRole('Owner', 'Admin'), cancelSubscription);

export default router;

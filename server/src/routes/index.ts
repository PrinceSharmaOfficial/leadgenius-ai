import { Router } from 'express';
import aiRoutes from './ai.routes';
import analyticsRoutes from './analytics.routes';
import authRoutes from './auth.routes';
import automationsRoutes from './automations.routes';
import companiesRoutes from './companies.routes';
import contactsRoutes from './contacts.routes';
import healthRoutes from './health.routes';
import leadsRoutes from './leads.routes';
import notificationsRoutes from './notifications.routes';
import pipelinesRoutes from './pipelines.routes';
import settingsRoutes from './settings.routes';
import tasksRoutes from './tasks.routes';
import workspaceRoutes from './workspace.routes';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/workspaces', workspaceRoutes);
router.use('/leads', leadsRoutes);
router.use('/contacts', contactsRoutes);
router.use('/companies', companiesRoutes);
router.use('/pipelines', pipelinesRoutes);
router.use('/tasks', tasksRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/ai', aiRoutes);
router.use('/automations', automationsRoutes);
router.use('/notifications', notificationsRoutes);
router.use('/settings', settingsRoutes);

export default router;

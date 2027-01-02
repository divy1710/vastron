import { Router } from 'express';
import healthRouter from './v1/health.route';
import authRouter from '../modules/auth/auth.routes';
import userRouter from '../modules/user/user.routes';
import yarnRouter from '../modules/yarn/yarn.routes';
import fabricRouter from '../modules/fabric/fabric.routes';
import beamRouter from '../modules/beam/beam.routes';
import machineRouter from '../modules/machine/machine.routes';
import productionRouter from '../modules/production/production.routes';
import analyticsRouter from '../modules/analytics/analytics.routes';
import settingsRouter from '../modules/settings/settings.routes';
import backupRouter from '../modules/backup/backup.routes';
import factoryRouter from '../modules/factory/factory.routes';
import factoryUserRouter from '../modules/user/factory-user.routes';
import auditRouter from '../modules/audit/audit.routes';
import payrollRouter from '../modules/payroll/payroll.routes';
import tfoRouter from '../modules/tfo/tfo.routes';
import sizingRouter from '../modules/sizing/sizing.routes';
import dashboardRouter from '../modules/dashboard/dashboard.routes';
import salesPurchaseRouter from '../modules/sales-purchase/sales-purchase.routes';
import greyDeliveryRouter from '../modules/grey-delivery/grey-delivery.routes';
import fabricDefectRouter from '../modules/fabric-defect/fabric-defect.routes';
import fabricCostingRouter from '../modules/fabric-costing/fabric-costing.routes';
import storageRouter from '../modules/storage/storage.routes';
import { env } from '../config/env';
import { beamSchedulerService } from '../modules/notifications/beam-scheduler.service';

const apiV1Router = Router();

// ─── v1 Routes ────────────────────────────────────────────────────────────────
apiV1Router.use('/health', healthRouter);
apiV1Router.use('/auth', authRouter);
apiV1Router.use('/dashboard', dashboardRouter);
apiV1Router.use('/users', userRouter);
apiV1Router.use('/yarn', yarnRouter);
apiV1Router.use('/fabrics', fabricRouter);
apiV1Router.use('/beams', beamRouter);
apiV1Router.use('/machines', machineRouter);
apiV1Router.use('/production-sheets', productionRouter);
apiV1Router.use('/analytics', analyticsRouter);
apiV1Router.use('/settings', settingsRouter);
apiV1Router.use('/backup', backupRouter);
apiV1Router.use('/settings/backup', backupRouter);
apiV1Router.use('/factories', factoryRouter);
apiV1Router.use('/super-admin/factories', factoryRouter);
apiV1Router.use('/factory/users', factoryUserRouter);
apiV1Router.use('/audit-logs', auditRouter);
apiV1Router.use('/payroll', payrollRouter);
apiV1Router.use('/tfo', tfoRouter);
apiV1Router.use('/sizing', sizingRouter);
apiV1Router.use('/sales-purchase', salesPurchaseRouter);
apiV1Router.use('/grey-delivery', greyDeliveryRouter);
apiV1Router.use('/fabric-defects', fabricDefectRouter);
apiV1Router.use('/fabric-costings', fabricCostingRouter);
apiV1Router.use('/files', storageRouter);

// ─── External Cron Trigger (Render Cron / cron-job.org) ──────────────────────
apiV1Router.post('/cron/beam-status-report', async (req, res, next) => {
  try {
    const secret = env.CRON_SECRET || process.env['CRON_SECRET'];
    if (!secret) {
      res.status(503).json({ success: false, message: 'CRON_SECRET is not configured on server.' });
      return;
    }
    const authHeader = req.headers.authorization?.replace(/^Bearer\s+/i, '').trim();
    const headerSecret = (req.headers['x-cron-secret'] as string | undefined)?.trim();
    if (authHeader !== secret && headerSecret !== secret) {
      res.status(401).json({ success: false, message: 'Invalid cron secret.' });
      return;
    }
    const summary = await beamSchedulerService.runDueScheduledReports();
    res.status(200).json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
});

export default apiV1Router;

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

export default apiV1Router;

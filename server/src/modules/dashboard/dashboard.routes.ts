import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { requireFactoryModule } from '../../middleware/factory-module.middleware';
import { getMachineOverview } from './dashboard.controller';

const router = Router();

// All dashboard endpoints require authentication
router.use(authenticate);

// GET /api/v1/dashboard/machine-overview (linked to 'machines' module access)
router.get('/machine-overview', requireFactoryModule('machines'), getMachineOverview);

export default router;


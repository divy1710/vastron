import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { getMachineOverview } from './dashboard.controller';

const router = Router();

// All dashboard endpoints require authentication
router.use(authenticate);

// GET /api/v1/dashboard/machine-overview
router.get('/machine-overview', getMachineOverview);

export default router;


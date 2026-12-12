import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { requireFactoryModule } from '../../middleware/factory-module.middleware';
import { UserRole } from '../user/user.model';
import { fabricCostingController } from './fabric-costing.controller';

const router = Router();

router.use(authenticate, requireFactoryModule('fabric'));

router.get('/', (req, res, next) => fabricCostingController.list(req, res, next));
router.get('/:id', (req, res, next) => fabricCostingController.getById(req, res, next));
router.post('/', (req, res, next) => fabricCostingController.create(req, res, next));
router.delete(
  '/:id',
  authorize(UserRole.SUPER_ADMIN, UserRole.FACTORY_ADMIN, UserRole.MANAGER),
  (req, res, next) => fabricCostingController.remove(req, res, next),
);

export default router;

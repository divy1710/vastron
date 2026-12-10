import { Router } from 'express';
import { GreyDeliveryController } from './grey-delivery.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { requireFactoryModule } from '../../middleware/factory-module.middleware';
import { UserRole } from '../user/user.model';

const router = Router();

// All Grey Delivery (Soda) endpoints require authentication and factory module access
router.use(authenticate);
router.use(requireFactoryModule('grey_delivery'));

const ALL_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.FACTORY_ADMIN,
  UserRole.MANAGER,
  UserRole.OPERATOR,
  UserRole.VIEWER,
];

const WRITE_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.FACTORY_ADMIN,
  UserRole.MANAGER,
  UserRole.OPERATOR,
];

const ADMIN_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.FACTORY_ADMIN,
  UserRole.MANAGER,
];

// Party Master & Broker suggestions
router.get('/parties', authorize(...ALL_ROLES), GreyDeliveryController.getParties);
router.post('/parties', authorize(...WRITE_ROLES), GreyDeliveryController.createParty);
router.get('/brokers', authorize(...ALL_ROLES), GreyDeliveryController.getBrokers);

// Soda CRUD
router.get('/sodas', authorize(...ALL_ROLES), GreyDeliveryController.listSodas);
router.post('/sodas', authorize(...WRITE_ROLES), GreyDeliveryController.createSoda);
router.get('/sodas/:id', authorize(...ALL_ROLES), GreyDeliveryController.getSodaById);
router.put('/sodas/:id', authorize(...WRITE_ROLES), GreyDeliveryController.updateSoda);
router.patch('/sodas/:id/status', authorize(...WRITE_ROLES), GreyDeliveryController.updateDeliveryStatus);
router.delete('/sodas/:id', authorize(...ADMIN_ROLES), GreyDeliveryController.deleteSoda);

export default router;


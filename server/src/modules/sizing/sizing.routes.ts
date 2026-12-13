import { Router } from 'express';
import { SizingController } from './sizing.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { requireFactoryModule } from '../../middleware/factory-module.middleware';
import { UserRole } from '../user/user.model';

const router = Router();

// Module protection: all Sizing routes require authentication and factory module subscription
router.use(authenticate);
router.use(requireFactoryModule('sizing'));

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

// ─── Dashboard ────────────────────────────────────────────────────────────────
router.get('/dashboard', authorize(...ALL_ROLES), SizingController.getDashboardSummary);

// ─── Parties ──────────────────────────────────────────────────────────────────
router.post('/parties', authorize(...WRITE_ROLES), SizingController.createParty);
router.get('/parties', authorize(...ALL_ROLES), SizingController.getParties);
router.get('/parties/:id', authorize(...ALL_ROLES), SizingController.getPartyById);
router.patch('/parties/:id', authorize(...WRITE_ROLES), SizingController.updateParty);
router.delete('/parties/:id', authorize(...ADMIN_ROLES), SizingController.deleteParty);

// ─── Orders ───────────────────────────────────────────────────────────────────
router.get('/orders/next-number', authorize(...ALL_ROLES), SizingController.getNextOrderNumber);
router.post('/orders', authorize(...WRITE_ROLES), SizingController.createOrder);
router.get('/orders', authorize(...ALL_ROLES), SizingController.getOrders);
router.get('/orders/:id', authorize(...ALL_ROLES), SizingController.getOrderById);
router.get('/orders/:id/outstanding-pipes', authorize(...ALL_ROLES), SizingController.getOutstandingPipes);
router.patch('/orders/:id', authorize(...WRITE_ROLES), SizingController.updateOrder);

// ─── Pipe Pickups ─────────────────────────────────────────────────────────────
router.post('/pickups', authorize(...WRITE_ROLES), SizingController.createPickup);
router.get('/pickups', authorize(...ALL_ROLES), SizingController.getPickups);
router.patch('/pickups/:id', authorize(...WRITE_ROLES), SizingController.updatePickup);

// ─── Deliveries ───────────────────────────────────────────────────────────────
router.post('/deliveries', authorize(...WRITE_ROLES), SizingController.createDelivery);
router.get('/deliveries', authorize(...ALL_ROLES), SizingController.getDeliveries);
router.patch('/deliveries/:id', authorize(...WRITE_ROLES), SizingController.updateDelivery);

// ─── Pipe Movement Ledger & Balances ──────────────────────────────────────────
router.get('/pipe-ledger', authorize(...ALL_ROLES), SizingController.getPipeMovements);
router.get('/pipe-status/:pipeNumber', authorize(...ALL_ROLES), SizingController.getPipeStatus);
router.get('/active-pipes', authorize(...ALL_ROLES), SizingController.getActivePipesSummary);

export default router;


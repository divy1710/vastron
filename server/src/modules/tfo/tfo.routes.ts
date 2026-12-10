import { Router } from 'express';
import { TFOController } from './tfo.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { requireFactoryModule } from '../../middleware/factory-module.middleware';
import { UserRole } from '../user/user.model';

const router = Router();

// Module protection: all TFO routes require authentication and factory module subscription
router.use(authenticate);
router.use(requireFactoryModule('tfo'));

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

// ─── Parties ──────────────────────────────────────────────────────────────────
router.post('/parties', authorize(...WRITE_ROLES), TFOController.createParty);
router.get('/parties', authorize(...ALL_ROLES), TFOController.getParties);
router.get('/parties/:id', authorize(...ALL_ROLES), TFOController.getPartyById);
router.get('/parties/:id/history', authorize(...ALL_ROLES), TFOController.getPartyHistory);
router.patch('/parties/:id', authorize(...WRITE_ROLES), TFOController.updateParty);
router.delete('/parties/:id', authorize(...ADMIN_ROLES), TFOController.deleteParty);

// ─── Deliveries ───────────────────────────────────────────────────────────────
router.post('/deliveries', authorize(...WRITE_ROLES), TFOController.createDelivery);
router.get('/deliveries', authorize(...ALL_ROLES), TFOController.getDeliveries);
router.get('/deliveries/:id', authorize(...ALL_ROLES), TFOController.getDeliveryById);
router.patch('/deliveries/:id', authorize(...WRITE_ROLES), TFOController.updateDelivery);
router.delete('/deliveries/:id', authorize(...ADMIN_ROLES), TFOController.deleteDelivery);

// ─── Receipts ─────────────────────────────────────────────────────────────────
router.post('/receipts', authorize(...WRITE_ROLES), TFOController.createReceipt);
router.get('/receipts', authorize(...ALL_ROLES), TFOController.getReceipts);
router.get('/receipts/:id', authorize(...ALL_ROLES), TFOController.getReceiptById);
router.patch('/receipts/:id', authorize(...WRITE_ROLES), TFOController.updateReceipt);
router.delete('/receipts/:id', authorize(...ADMIN_ROLES), TFOController.deleteReceipt);

// ─── Roll Management (TFO-Owned Rolls) ───────────────────────────────────────
router.post('/rolls/consume', authorize(...WRITE_ROLES), TFOController.consumeRolls);
router.post('/empty-rolls/consume', authorize(...WRITE_ROLES), TFOController.consumeRolls);

router.post('/rolls/return', authorize(...WRITE_ROLES), TFOController.returnRolls);
router.post('/empty-rolls/return', authorize(...WRITE_ROLES), TFOController.returnRolls);

router.post('/rolls/adjust', authorize(...WRITE_ROLES), TFOController.adjustRolls);
router.post('/empty-rolls/adjust', authorize(...WRITE_ROLES), TFOController.adjustRolls);

router.get('/rolls/balance/:partyId', authorize(...ALL_ROLES), TFOController.getPartyRollBalance);
router.get('/empty-rolls/balance/:partyId', authorize(...ALL_ROLES), TFOController.getPartyRollBalance);

router.post('/rolls', authorize(...WRITE_ROLES), TFOController.createEmptyRoll);
router.get('/rolls', authorize(...ALL_ROLES), TFOController.getEmptyRolls);
router.delete('/rolls/:id', authorize(...ADMIN_ROLES), TFOController.deleteEmptyRoll);

router.post('/empty-rolls', authorize(...WRITE_ROLES), TFOController.createEmptyRoll);
router.get('/empty-rolls', authorize(...ALL_ROLES), TFOController.getEmptyRolls);
router.delete('/empty-rolls/:id', authorize(...ADMIN_ROLES), TFOController.deleteEmptyRoll);

// ─── Dashboard, Balances & Audit Logs ─────────────────────────────────────────
router.get('/dashboard', authorize(...ALL_ROLES), TFOController.getDashboard);
router.get('/balances', authorize(...ALL_ROLES), TFOController.getBalances);
router.post('/balances/adjust', authorize(...WRITE_ROLES), TFOController.adjustDeliveryStock);
router.get('/audit-logs', authorize(...ALL_ROLES), TFOController.getAuditLogs);

export default router;


import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { requireFactoryModule } from '../../middleware/factory-module.middleware';
import { validate } from '../../middleware/validate';
import { UserRole } from '../user/user.model';
import {
  createFabric,
  listFabrics,
  getFabric,
  updateFabric,
  changeFabricStatus,
  deleteFabric,
} from './fabric.controller';
import {
  createFabricSchema,
  updateFabricSchema,
  updateFabricStatusSchema,
  queryFabricSchema,
} from './fabric.validation';

const router = Router();

// ── All Fabric endpoints require authentication ────────────────────────────────
router.use(authenticate);
router.use(requireFactoryModule('fabric'));

// ── Read endpoints ─────────────────────────────────────────────────────────────
router.get('/', validate(queryFabricSchema, 'query'), listFabrics);
router.get('/:id', getFabric);

// ── Mutation endpoints (SUPER_ADMIN and FACTORY_ADMIN only) ───────────────────
router.post(
  '/',
  authorize(UserRole.SUPER_ADMIN, UserRole.FACTORY_ADMIN),
  validate(createFabricSchema, 'body'),
  createFabric,
);

router.patch(
  '/:id',
  authorize(UserRole.SUPER_ADMIN, UserRole.FACTORY_ADMIN),
  validate(updateFabricSchema, 'body'),
  updateFabric,
);

router.patch(
  '/:id/status',
  authorize(UserRole.SUPER_ADMIN, UserRole.FACTORY_ADMIN),
  validate(updateFabricStatusSchema, 'body'),
  changeFabricStatus,
);

router.delete(
  '/:id',
  authorize(UserRole.SUPER_ADMIN, UserRole.FACTORY_ADMIN),
  deleteFabric,
);

export default router;

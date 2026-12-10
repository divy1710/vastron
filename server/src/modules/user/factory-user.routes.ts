import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { UserRole } from './user.model';
import { factoryUserController } from './factory-user.controller';

const router = Router();

// All factory user management routes require authentication and Factory Admin or Super Admin role
router.use(authenticate);
router.use(authorize(UserRole.SUPER_ADMIN, UserRole.FACTORY_ADMIN));

router.get('/', (req, res, next) => factoryUserController.listUsers(req, res, next));
router.post('/', (req, res, next) => factoryUserController.createUser(req, res, next));
router.get('/:id', (req, res, next) => factoryUserController.getUser(req, res, next));
router.patch('/:id', (req, res, next) => factoryUserController.updateUser(req, res, next));
router.patch('/:id/permissions', (req, res, next) =>
  factoryUserController.updateUserPermissions(req, res, next),
);
router.patch('/:id/status', (req, res, next) =>
  factoryUserController.changeUserStatus(req, res, next),
);
router.post('/:id/reset-password', (req, res, next) =>
  factoryUserController.resetPassword(req, res, next),
);

export default router;


import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { ApiError } from '../../utils/ApiError';
import { UserRole } from '../user/user.model';
import { storageController } from './storage.controller';
import { DEFAULT_MAX_FILE_SIZE_BYTES } from './storage.service';

const router = Router();

const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.webp'];
const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
];

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: DEFAULT_MAX_FILE_SIZE_BYTES,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext) || !ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return cb(
        new ApiError(
          400,
          'Invalid file format. Only PDF, JPG, JPEG, PNG, and WebP files are allowed.',
        ),
      );
    }
    cb(null, true);
  },
});

router.use(authenticate);

// Storage status / connection diagnostics (admins only)
router.get(
  '/status',
  authorize(UserRole.SUPER_ADMIN, UserRole.FACTORY_ADMIN),
  storageController.getStatus,
);

// Central file operations
router.post('/upload', uploadMiddleware.single('file'), storageController.uploadFile);
router.get('/entity/:entityType/:entityId', storageController.listEntityFiles);
router.get('/:id/view-url', storageController.getPresignedViewUrl);
router.get('/:id/download-url', storageController.getPresignedDownloadUrl);
router.put('/:id', uploadMiddleware.single('file'), storageController.replaceFile);
router.delete('/:id', storageController.deleteFile);

export default router;

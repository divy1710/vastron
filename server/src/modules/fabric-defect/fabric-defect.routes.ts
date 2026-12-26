import { Router } from 'express';
import multer from 'multer';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { requireFactoryModule } from '../../middleware/factory-module.middleware';
import { validate } from '../../middleware/validate';
import { ApiError } from '../../utils/ApiError';
import { UserRole } from '../user/user.model';
import {
  listMachinesForInspection,
  createDefectReport,
  listDefectReports,
  getDefectReportById,
  updateDefectReport,
  deleteDefectReport,
  uploadDefectReportPdf,
  getDefectReportPdfViewUrl,
  getDefectReportPdfDownloadUrl,
  deleteDefectReportPdf,
} from './fabric-defect.controller';
import {
  createDefectReportSchema,
  updateDefectReportSchema,
  listDefectReportsQuerySchema,
} from './fabric-defect.validation';

const router = Router();

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      return cb(new ApiError(400, 'Only PDF files are allowed for fabric defect reports.'));
    }
    cb(null, true);
  },
});

const INSPECTION_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.FACTORY_ADMIN,
  UserRole.MANAGER,
  UserRole.FABRIC_INSPECTOR,
];

const ADMIN_DELETE_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.FACTORY_ADMIN,
  UserRole.MANAGER,
];

// All Fabric Defect routes require authentication + fabric_defect module access
router.use(authenticate);
router.use(requireFactoryModule('fabric_defect'));

// Machine dropdown scoped to Fabric Defect module (so FABRIC_INSPECTOR doesn't need Machine Management access)
router.get('/machines', authorize(...INSPECTION_ROLES), listMachinesForInspection);

router.get(
  '/',
  authorize(...INSPECTION_ROLES),
  validate(listDefectReportsQuerySchema, 'query'),
  listDefectReports,
);

router.get('/:id', authorize(...INSPECTION_ROLES), getDefectReportById);

router.post(
  '/',
  authorize(...INSPECTION_ROLES),
  validate(createDefectReportSchema, 'body'),
  createDefectReport,
);

router.patch(
  '/:id',
  authorize(...INSPECTION_ROLES),
  validate(updateDefectReportSchema, 'body'),
  updateDefectReport,
);

router.delete('/:id', authorize(...ADMIN_DELETE_ROLES), deleteDefectReport);

// Report PDF endpoints (workers can view/download/upload for reports in their factory; delete is admin/manager only)
router.post('/:id/pdf', authorize(...INSPECTION_ROLES), pdfUpload.single('file'), uploadDefectReportPdf);
router.get('/:id/pdf/view-url', authorize(...INSPECTION_ROLES), getDefectReportPdfViewUrl);
router.get('/:id/pdf/download-url', authorize(...INSPECTION_ROLES), getDefectReportPdfDownloadUrl);
router.delete('/:id/pdf', authorize(...ADMIN_DELETE_ROLES), deleteDefectReportPdf);

export default router;

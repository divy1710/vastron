import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { salesPurchaseController } from './sales-purchase.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { requireFactoryModule } from '../../middleware/factory-module.middleware';
import { ApiError } from '../../utils/ApiError';
import { UserRole } from '../user/user.model';

const router = Router();

// Configure memory storage multer for invoice & payment uploads
const ALLOWED_DOC_MIMES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
];
const ALLOWED_DOC_EXTS = ['.pdf', '.jpg', '.jpeg', '.png', '.webp'];

const docUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB max
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_DOC_EXTS.includes(ext) || !ALLOWED_DOC_MIMES.includes(file.mimetype)) {
      return cb(
        new ApiError(
          400,
          'Invalid file format. Only PDF, JPG, JPEG, PNG, and WebP documents are supported.',
        ),
      );
    }
    cb(null, true);
  },
});

// All Sales & Purchase endpoints require authentication and factory module subscription
router.use(authenticate);
router.use(requireFactoryModule('sales_purchase'));

// ── Parties ──────────────────────────────────────────────────────────────────
router.get('/parties', salesPurchaseController.getParties);
router.post('/parties', salesPurchaseController.createParty);
router.get('/parties/:id', salesPurchaseController.getPartyById);
router.put('/parties/:id', salesPurchaseController.updateParty);
router.get('/parties/:id/ledger', salesPurchaseController.getPartyLedger);

// ── Invoices (Purchase & Sales) ──────────────────────────────────────────────
router.get('/invoices', salesPurchaseController.getInvoices);
router.post(
  '/invoices',
  docUpload.single('billFile'),
  salesPurchaseController.createInvoice,
);
router.get('/invoices/:id', salesPurchaseController.getInvoiceById);
router.put(
  '/invoices/:id',
  docUpload.single('billFile'),
  salesPurchaseController.updateInvoice,
);
router.delete('/invoices/:id', salesPurchaseController.deleteInvoice);
router.post('/invoices/:id/interest', salesPurchaseController.calculateInterest);

// ── Payments ─────────────────────────────────────────────────────────────────
router.get('/payments', salesPurchaseController.getPayments);
router.post(
  '/payments',
  docUpload.array('proofFiles', 5),
  salesPurchaseController.recordPayment,
);
router.delete('/payments/:id', salesPurchaseController.deletePayment);

// ── Outstanding & Reports ────────────────────────────────────────────────────
router.get('/outstanding/summary', salesPurchaseController.getOutstandingSummary);
router.get('/outstanding/reports', salesPurchaseController.getOutstandingReports);
router.get('/reports/register', salesPurchaseController.getRegisterReport);
router.get('/reports/bills-zip', salesPurchaseController.downloadBillsZip);

// ── Secure File Stream / Preview / Presigned URL ─────────────────────────────
router.get('/files/:fileId/stream', salesPurchaseController.streamFile);
router.get('/files/:fileId/presigned-url', salesPurchaseController.getPresignedFileUrl);

// ── Google Drive Diagnostics & Status ────────────────────────────────────────
router.get('/google-drive/status', salesPurchaseController.getGoogleDriveStatus);
router.post('/google-drive/test', salesPurchaseController.testGoogleDrive);
router.post(
  '/google-drive/migrate-local-files',
  authorize(UserRole.SUPER_ADMIN),
  salesPurchaseController.migrateLocalFiles,
);

export default router;


import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../config/prisma';
import { salesPurchaseService, IInvoiceAttachmentInput } from './sales-purchase.service';
import { googleDriveService } from './google-drive.service';
import { ApiError } from '../../utils/ApiError';
import { UserRole } from '../user/user.model';

export class SalesPurchaseController {
  // ── Parties ────────────────────────────────────────────────────────────────
  getParties = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = req.user?.factoryId;
      if (!factoryId) throw ApiError.badRequest('User is not assigned to a factory');

      const { search, partyType, isActive } = req.query;
      const parties = await salesPurchaseService.getParties(factoryId, {
        search: search as string,
        partyType: partyType as any,
        isActive: isActive !== undefined ? isActive === 'true' : undefined,
      });

      res.status(200).json({ success: true, data: parties });
    } catch (err) {
      next(err);
    }
  };

  getPartyById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = req.user?.factoryId;
      if (!factoryId) throw ApiError.badRequest('User is not assigned to a factory');

      const party = await salesPurchaseService.getPartyById(factoryId, req.params['id'] as string);
      res.status(200).json({ success: true, data: party });
    } catch (err) {
      next(err);
    }
  };

  createParty = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = req.user?.factoryId;
      if (!factoryId) throw ApiError.badRequest('User is not assigned to a factory');

      const party = await salesPurchaseService.createParty(factoryId, req.body, req.user?._id);
      res.status(201).json({ success: true, message: 'Party created successfully', data: party });
    } catch (err) {
      next(err);
    }
  };

  updateParty = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = req.user?.factoryId;
      if (!factoryId) throw ApiError.badRequest('User is not assigned to a factory');

      const party = await salesPurchaseService.updateParty(
        factoryId,
        req.params['id'] as string,
        req.body,
        req.user?._id,
      );
      res.status(200).json({ success: true, message: 'Party updated successfully', data: party });
    } catch (err) {
      next(err);
    }
  };

  // ── Invoices ───────────────────────────────────────────────────────────────
  createInvoice = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = req.user?.factoryId;
      if (!factoryId) throw ApiError.badRequest('User is not assigned to a factory');

      let attachments: any[] = [];
      if (req.body.attachments) {
        if (typeof req.body.attachments === 'string') {
          try {
            attachments = JSON.parse(req.body.attachments);
          } catch {
            attachments = [];
          }
        } else if (Array.isArray(req.body.attachments)) {
          attachments = req.body.attachments;
        }
      }

      if (req.file) {
        const factory = await prisma.factory.findUnique({
          where: { id: factoryId },
          select: { name: true },
        });
        const factoryName = factory?.name || 'Textile Plant';
        const category =
          (req.body.invoiceType || 'PURCHASE') === 'SALES' ? 'Sales_Bills' : 'Purchase_Bills';
        const uploadRes = await googleDriveService.uploadFile({
          buffer: req.file.buffer,
          fileName: req.file.originalname,
          mimeType: req.file.mimetype,
          factoryName,
          category,
          date: req.body.invoiceDate ? new Date(req.body.invoiceDate) : new Date(),
        });

        attachments = [
          {
            driveFileId: uploadRes.fileId,
            driveViewLink: uploadRes.webViewLink || '',
            originalName: req.file.originalname,
            mimeType: req.file.mimetype,
            size: req.file.size,
            uploadDate: new Date(),
            category: category === 'Sales_Bills' ? 'SALES_BILL' : 'PURCHASE_BILL',
            isDriveStorage: uploadRes.isDriveStorage,
            localPath: uploadRes.localPath,
            uploadedBy: req.user?._id,
          },
          ...attachments,
        ];
      }

      const dto = {
        ...req.body,
        attachments,
      };

      const invoice = await salesPurchaseService.createInvoice(factoryId, dto, req.user?._id);
      res.status(201).json({ success: true, message: 'Invoice saved successfully', data: invoice });
    } catch (err) {
      next(err);
    }
  };

  getInvoices = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = req.user?.factoryId;
      if (!factoryId) throw ApiError.badRequest('User is not assigned to a factory');

      const { invoiceType, status, partyId, startDate, endDate, search, isOverdue } = req.query;
      const invoices = await salesPurchaseService.getInvoices(factoryId, {
        invoiceType: invoiceType as any,
        status: status as any,
        partyId: partyId as string,
        startDate: startDate as string,
        endDate: endDate as string,
        search: search as string,
        isOverdue: isOverdue === 'true',
      });

      res.status(200).json({ success: true, data: invoices });
    } catch (err) {
      next(err);
    }
  };

  getInvoiceById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = req.user?.factoryId;
      if (!factoryId) throw ApiError.badRequest('User is not assigned to a factory');

      const data = await salesPurchaseService.getInvoiceById(factoryId, req.params['id'] as string);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  };

  updateInvoice = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = req.user?.factoryId;
      if (!factoryId) throw ApiError.badRequest('User is not assigned to a factory');

      let attachments: any[] | undefined = undefined;
      if (req.body.attachments) {
        if (typeof req.body.attachments === 'string') {
          try {
            attachments = JSON.parse(req.body.attachments);
          } catch {
            attachments = [];
          }
        } else if (Array.isArray(req.body.attachments)) {
          attachments = req.body.attachments;
        }
      }

      if (req.file) {
        const factory = await prisma.factory.findUnique({
          where: { id: factoryId },
          select: { name: true },
        });
        const factoryName = factory?.name || 'Textile Plant';
        const category =
          (req.body.invoiceType || 'PURCHASE') === 'SALES' ? 'Sales_Bills' : 'Purchase_Bills';
        const uploadRes = await googleDriveService.uploadFile({
          buffer: req.file.buffer,
          fileName: req.file.originalname,
          mimeType: req.file.mimetype,
          factoryName,
          category,
          date: req.body.invoiceDate ? new Date(req.body.invoiceDate) : new Date(),
        });

        const newAttachment = {
          driveFileId: uploadRes.fileId,
          driveViewLink: uploadRes.webViewLink || '',
          originalName: req.file.originalname,
          mimeType: req.file.mimetype,
          size: req.file.size,
          uploadDate: new Date(),
          category: category === 'Sales_Bills' ? 'SALES_BILL' : 'PURCHASE_BILL',
          isDriveStorage: uploadRes.isDriveStorage,
          localPath: uploadRes.localPath,
          uploadedBy: req.user?._id,
        };

        // When a new file is uploaded on edit, it replaces the primary bill attachment
        attachments = [newAttachment];
      }

      const dto = {
        ...req.body,
        ...(attachments !== undefined ? { attachments } : {}),
      };

      const invoice = await salesPurchaseService.updateInvoice(
        factoryId,
        req.params['id'] as string,
        dto,
        req.user?._id,
      );
      res.status(200).json({ success: true, message: 'Invoice updated successfully', data: invoice });
    } catch (err) {
      next(err);
    }
  };

  deleteInvoice = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = req.user?.factoryId;
      if (!factoryId) throw ApiError.badRequest('User is not assigned to a factory');

      await salesPurchaseService.deleteInvoice(factoryId, req.params['id'] as string);
      res.status(200).json({ success: true, message: 'Invoice deleted successfully' });
    } catch (err) {
      next(err);
    }
  };

  calculateInterest = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = req.user?.factoryId;
      if (!factoryId) throw ApiError.badRequest('User is not assigned to a factory');

      const invoice = await salesPurchaseService.calculateInterest(
        factoryId,
        req.params['id'] as string,
        req.body,
      );
      res.status(200).json({ success: true, message: 'Interest calculated successfully', data: invoice });
    } catch (err) {
      next(err);
    }
  };

  // ── Payments ───────────────────────────────────────────────────────────────
  recordPayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = req.user?.factoryId;
      if (!factoryId) throw ApiError.badRequest('User is not assigned to a factory');

      // Check if files (payment proofs) were uploaded
      let proofAttachments: any[] = [];
      const files = req.files as Express.Multer.File[] | undefined;
      if (files && files.length > 0) {
        const factory = await prisma.factory.findUnique({
          where: { id: factoryId },
          select: { name: true },
        });
        const factoryName = factory?.name || 'Textile Plant';

        for (const file of files) {
          const uploadRes = await googleDriveService.uploadFile({
            buffer: file.buffer,
            fileName: file.originalname,
            mimeType: file.mimetype,
            factoryName,
            category: 'Payment_Proofs',
          });

          proofAttachments.push({
            driveFileId: uploadRes.fileId,
            driveViewLink: uploadRes.webViewLink || '',
            originalName: file.originalname,
            mimeType: file.mimetype,
            size: file.size,
            uploadDate: new Date(),
            category: 'PAYMENT_PROOF',
            isDriveStorage: uploadRes.isDriveStorage,
            localPath: uploadRes.localPath,
            uploadedBy: req.user?._id,
          });
        }
      }

      const dto = {
        ...req.body,
        amount: Number(req.body.amount),
        proofAttachments: [...(req.body.proofAttachments || []), ...proofAttachments],
      };

      const result = await salesPurchaseService.recordPayment(factoryId, dto, req.user?._id);
      res.status(201).json({ success: true, message: 'Payment recorded successfully', data: result });
    } catch (err) {
      next(err);
    }
  };

  getPayments = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = req.user?.factoryId;
      if (!factoryId) throw ApiError.badRequest('User is not assigned to a factory');

      const { invoiceId, partyId, paymentType, paymentMode, startDate, endDate } = req.query;
      const payments = await salesPurchaseService.getPayments(factoryId, {
        invoiceId: invoiceId as string,
        partyId: partyId as string,
        paymentType: paymentType as any,
        paymentMode: paymentMode as any,
        startDate: startDate as string,
        endDate: endDate as string,
      });

      res.status(200).json({ success: true, data: payments });
    } catch (err) {
      next(err);
    }
  };

  deletePayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = req.user?.factoryId;
      if (!factoryId) throw ApiError.badRequest('User is not assigned to a factory');

      const result = await salesPurchaseService.deletePayment(factoryId, req.params['id'] as string);
      res.status(200).json({ success: true, message: 'Payment entry removed and balance updated', data: result });
    } catch (err) {
      next(err);
    }
  };

  // ── Outstanding & Reports ──────────────────────────────────────────────────
  getOutstandingSummary = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = req.user?.factoryId;
      if (!factoryId) throw ApiError.badRequest('User is not assigned to a factory');

      const summary = await salesPurchaseService.getOutstandingSummary(factoryId);
      res.status(200).json({ success: true, data: summary });
    } catch (err) {
      next(err);
    }
  };

  getOutstandingReports = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = req.user?.factoryId;
      if (!factoryId) throw ApiError.badRequest('User is not assigned to a factory');

      const { reportType, partyId, startDate, endDate, status } = req.query;
      const report = await salesPurchaseService.getOutstandingReports(factoryId, {
        reportType: (reportType as any) || 'COMBINED',
        partyId: partyId as string,
        startDate: startDate as string,
        endDate: endDate as string,
        status: status as string,
      });

      res.status(200).json({ success: true, data: report });
    } catch (err) {
      next(err);
    }
  };

  getPartyLedger = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = req.user?.factoryId;
      if (!factoryId) throw ApiError.badRequest('User is not assigned to a factory');

      const { startDate, endDate } = req.query;
      const ledger = await salesPurchaseService.getPartyLedger(factoryId, req.params['id'] as string, {
        startDate: startDate as string,
        endDate: endDate as string,
      });

      res.status(200).json({ success: true, data: ledger });
    } catch (err) {
      next(err);
    }
  };

  // ── File Stream / Download ─────────────────────────────────────────────────
  streamFile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = req.user;
      if (!user) throw ApiError.unauthorized('Authentication required');

      const fileIdParam = req.params['fileId'];
      const fileId = Array.isArray(fileIdParam) ? fileIdParam[0] : fileIdParam;
      if (!fileId) throw ApiError.badRequest('File ID is required');

      // 1. Locate the document attachment to verify existence & factory ownership
      const invAttachment = await prisma.invoiceAttachment.findFirst({
        where: {
          OR: [{ driveFileId: fileId }, { id: fileId }],
        },
        include: { invoice: { select: { factoryId: true } } },
      });

      let targetAttachment: IInvoiceAttachmentInput | undefined;
      let matchedFactoryId: string | undefined;

      if (invAttachment) {
        matchedFactoryId = invAttachment.invoice.factoryId;
        targetAttachment = {
          driveFileId: invAttachment.driveFileId,
          driveViewLink: invAttachment.driveViewLink,
          originalName: invAttachment.originalName,
          mimeType: invAttachment.mimeType,
          size: invAttachment.size,
          uploadDate: invAttachment.uploadDate,
          category: invAttachment.category,
          isDriveStorage: invAttachment.isDriveStorage,
          localPath: invAttachment.localPath,
        };
      } else {
        const payAttachment = await prisma.paymentAttachment.findFirst({
          where: {
            OR: [{ driveFileId: fileId }, { id: fileId }],
          },
          include: { payment: { select: { factoryId: true } } },
        });

        if (payAttachment) {
          matchedFactoryId = payAttachment.payment.factoryId;
          targetAttachment = {
            driveFileId: payAttachment.driveFileId,
            driveViewLink: payAttachment.driveViewLink,
            originalName: payAttachment.originalName,
            mimeType: payAttachment.mimeType,
            size: payAttachment.size,
            uploadDate: payAttachment.uploadDate,
            category: payAttachment.category,
            isDriveStorage: payAttachment.isDriveStorage,
            localPath: payAttachment.localPath,
          };
        }
      }

      // 2. Multi-factory access control: verify user belongs to the owning factory
      if (user.role !== UserRole.SUPER_ADMIN) {
        if (!user.factoryId) {
          throw ApiError.forbidden('User has no assigned factory.');
        }
        if (matchedFactoryId && user.factoryId.toString() !== matchedFactoryId.toString()) {
          throw ApiError.forbidden('Access restricted to your own factory documents.');
        }
      }

      // 3. Resolve binary content via Google Drive or local storage
      const effectiveFileId = targetAttachment?.driveFileId || fileId;
      const effectiveLocalPath = targetAttachment?.localPath;

      const { buffer, mimeType, fileName } = await googleDriveService.getFileStreamOrBuffer(
        effectiveFileId,
        effectiveLocalPath,
      );

      const isDownload = req.query['download'] === 'true';
      const disposition = isDownload ? 'attachment' : 'inline';
      const outputFilename = targetAttachment?.originalName || fileName || 'document.pdf';

      res.setHeader('Content-Type', targetAttachment?.mimeType || mimeType || 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `${disposition}; filename="${encodeURIComponent(outputFilename)}"`,
      );
      res.setHeader('Content-Length', buffer.length);
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(buffer);
    } catch (err) {
      next(err);
    }
  };

  // ── Google Drive Status & Connection Test ──────────────────────────────────
  getGoogleDriveStatus = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const status = await salesPurchaseService.getGoogleDriveStatus();
      res.status(200).json({ success: true, data: status });
    } catch (err) {
      next(err);
    }
  };

  testGoogleDrive = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const testResult = await salesPurchaseService.testGoogleDriveConnection();
      res.status(200).json({ success: true, data: testResult });
    } catch (err) {
      next(err);
    }
  };

  migrateLocalFiles = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await salesPurchaseService.migrateLocalFiles();
      res.status(200).json({ success: true, message: 'Local files migrated to Google Drive successfully', data: result });
    } catch (err) {
      next(err);
    }
  };
}

export const salesPurchaseController = new SalesPurchaseController();

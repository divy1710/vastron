import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../config/prisma';
import { salesPurchaseService, IInvoiceAttachmentInput } from './sales-purchase.service';
import { googleDriveService } from './google-drive.service';
import { fileMetadataService } from '../storage/file-metadata.service';
import { neonStorageService } from '../storage/storage.service';
import { ApiError } from '../../utils/ApiError';
import { UserRole } from '../user/user.model';

function formatBillPdfFilename(
  invoiceNumber?: string,
  partyName?: string,
  originalName?: string,
): string {
  const safeBillNo = String(invoiceNumber || 'BILL')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'BILL';
  const safeParty = String(partyName || 'PARTY')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'PARTY';
  const orig = String(originalName || 'bill.pdf').trim();
  const prefix = `${safeBillNo}_${safeParty}_`;
  if (orig.toLowerCase().startsWith(prefix.toLowerCase())) {
    return orig;
  }
  return `${prefix}${orig}`;
}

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

      if (req.file && req.user) {
        const invType = String(req.body.invoiceType || 'PURCHASE').toUpperCase();
        const category =
          invType === 'SALES'
            ? 'SALES_BILL'
            : invType === 'PURCHASE'
              ? 'PURCHASE_BILL'
              : 'SUPPORTING_DOC';
        const renamedFileName = formatBillPdfFilename(
          req.body.invoiceNumber,
          req.body.partyName,
          req.file.originalname,
        );
        const stored = await fileMetadataService.uploadAndRecord(
          {
            buffer: req.file.buffer,
            originalFileName: renamedFileName,
            mimeType: req.file.mimetype,
            factoryId,
            module: 'sales-purchase',
            entityType: 'invoice',
            entityId: 'pending',
            category,
            date: req.body.invoiceDate ? new Date(req.body.invoiceDate) : new Date(),
          },
          req.user,
        );

        attachments = [
          {
            driveFileId: stored.id,
            driveViewLink: '',
            originalName: stored.originalFileName,
            mimeType: stored.mimeType,
            size: stored.fileSize,
            uploadDate: stored.createdAt,
            category,
            isDriveStorage: false,
            localPath: '',
            storedFileId: stored.id,
            objectKey: stored.objectKey,
            storageProvider: 'neon_s3',
            uploadedBy: req.user._id,
          },
          ...attachments,
        ];
      }

      const dto = {
        ...req.body,
        attachments,
      };

      const invoice = await salesPurchaseService.createInvoice(factoryId, dto, req.user?._id);

      // Link any uploaded StoredFile records to the newly created invoice ID
      const storedIds = attachments
        .map((a) => a.storedFileId)
        .filter((id): id is string => Boolean(id));
      if (storedIds.length > 0) {
        await prisma.storedFile.updateMany({
          where: { id: { in: storedIds }, factoryId },
          data: { entityId: invoice.id },
        });
      }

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

      if (req.file && req.user) {
        const invType = String(req.body.invoiceType || 'PURCHASE').toUpperCase();
        const category =
          invType === 'SALES'
            ? 'SALES_BILL'
            : invType === 'PURCHASE'
              ? 'PURCHASE_BILL'
              : 'SUPPORTING_DOC';
        const renamedFileName = formatBillPdfFilename(
          req.body.invoiceNumber,
          req.body.partyName,
          req.file.originalname,
        );
        const stored = await fileMetadataService.uploadAndRecord(
          {
            buffer: req.file.buffer,
            originalFileName: renamedFileName,
            mimeType: req.file.mimetype,
            factoryId,
            module: 'sales-purchase',
            entityType: 'invoice',
            entityId: req.params['id'] as string,
            category,
            date: req.body.invoiceDate ? new Date(req.body.invoiceDate) : new Date(),
          },
          req.user,
        );

        const newAttachment: IInvoiceAttachmentInput = {
          driveFileId: stored.id,
          driveViewLink: '',
          originalName: stored.originalFileName,
          mimeType: stored.mimeType,
          size: stored.fileSize,
          uploadDate: stored.createdAt,
          category,
          isDriveStorage: false,
          localPath: '',
          storedFileId: stored.id,
          objectKey: stored.objectKey,
          storageProvider: 'neon_s3',
          uploadedBy: req.user._id,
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

      // Check if files (payment proofs / cheque photos) were uploaded
      let proofAttachments: IInvoiceAttachmentInput[] = [];
      const files = req.files as Express.Multer.File[] | undefined;
      if (files && files.length > 0 && req.user) {
        const isCheque =
          String(req.body.paymentMode || '').toUpperCase() === 'CHEQUE' ||
          Boolean(req.body.chequeNumber);
        const storageModule = isCheque ? 'cheque-photos' : 'sales-purchase';
        const entityType = isCheque ? 'cheque_photo' : 'payment_proof';

        for (const file of files) {
          const stored = await fileMetadataService.uploadAndRecord(
            {
              buffer: file.buffer,
              originalFileName: file.originalname,
              mimeType: file.mimetype,
              factoryId,
              module: storageModule,
              entityType,
              entityId: (req.body.invoiceId as string) || 'pending',
              category: 'PAYMENT_PROOF',
              date: req.body.paymentDate ? new Date(req.body.paymentDate) : new Date(),
            },
            req.user,
          );

          proofAttachments.push({
            driveFileId: stored.id,
            driveViewLink: '',
            originalName: stored.originalFileName,
            mimeType: stored.mimeType,
            size: stored.fileSize,
            uploadDate: stored.createdAt,
            category: 'PAYMENT_PROOF',
            isDriveStorage: false,
            localPath: '',
            storedFileId: stored.id,
            objectKey: stored.objectKey,
            storageProvider: 'neon_s3',
            uploadedBy: req.user._id,
          });
        }
      }

      let parsedInvoiceIds: string[] = [];
      if (req.body.invoiceIds) {
        if (typeof req.body.invoiceIds === 'string') {
          try {
            const arr = JSON.parse(req.body.invoiceIds);
            if (Array.isArray(arr)) parsedInvoiceIds = arr.map(String);
          } catch {
            parsedInvoiceIds = req.body.invoiceIds.split(',').map((s: string) => s.trim()).filter(Boolean);
          }
        } else if (Array.isArray(req.body.invoiceIds)) {
          parsedInvoiceIds = req.body.invoiceIds.map(String);
        }
      }

      const dto = {
        ...req.body,
        ...(parsedInvoiceIds.length > 0 ? { invoiceIds: parsedInvoiceIds } : {}),
        amount: Number(req.body.amount || 0),
        proofAttachments: [...(req.body.proofAttachments || []), ...proofAttachments],
      };

      const result = await salesPurchaseService.recordPayment(factoryId, dto, req.user?._id);

      const storedIds = proofAttachments
        .map((a) => a.storedFileId)
        .filter((id): id is string => Boolean(id));
      if (storedIds.length > 0 && result.payment?.id) {
        await prisma.storedFile.updateMany({
          where: { id: { in: storedIds }, factoryId },
          data: { entityId: result.payment.id },
        });
      }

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
          OR: [{ storedFileId: fileId }, { driveFileId: fileId }, { id: fileId }],
        },
        include: { invoice: { select: { factoryId: true } } },
      });

      let targetAttachment: IInvoiceAttachmentInput | undefined;
      let matchedFactoryId: string | undefined;
      let isChequeProof = false;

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
          storedFileId: invAttachment.storedFileId ?? undefined,
          objectKey: invAttachment.objectKey,
          storageProvider: invAttachment.storageProvider,
        };
      } else {
        const payAttachment = await prisma.paymentAttachment.findFirst({
          where: {
            OR: [{ storedFileId: fileId }, { driveFileId: fileId }, { id: fileId }],
          },
          include: { payment: { select: { factoryId: true, paymentMode: true, chequeNumber: true } } },
        });

        if (payAttachment) {
          matchedFactoryId = payAttachment.payment.factoryId;
          isChequeProof =
            payAttachment.payment.paymentMode === 'CHEQUE' ||
            Boolean(payAttachment.payment.chequeNumber);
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
            storedFileId: payAttachment.storedFileId ?? undefined,
            objectKey: payAttachment.objectKey,
            storageProvider: payAttachment.storageProvider,
          };
        }
      }

      // 2. Multi-factory access control & sensitive cheque photo authorization
      if (user.role !== UserRole.SUPER_ADMIN) {
        if (!user.factoryId) {
          throw ApiError.forbidden('User has no assigned factory.');
        }
        if (matchedFactoryId && user.factoryId.toString() !== matchedFactoryId.toString()) {
          throw ApiError.forbidden('Access restricted to your own factory documents.');
        }
      }
      if (isChequeProof) {
        fileMetadataService.assertModulePermission(
          'cheque-photos',
          user,
          req.query['download'] === 'true' ? 'download' : 'view',
        );
      }

      const isDownload = req.query['download'] === 'true';

      // 3. If stored in Neon Object Storage, return redirect to short-lived presigned URL
      if (targetAttachment?.storageProvider === 'neon_s3' && targetAttachment.objectKey) {
        const presignedUrl = isDownload
          ? await neonStorageService.getPresignedDownloadUrl(
              targetAttachment.objectKey,
              targetAttachment.originalName,
              targetAttachment.mimeType,
            )
          : await neonStorageService.getPresignedViewUrl(
              targetAttachment.objectKey,
              targetAttachment.originalName,
              targetAttachment.mimeType,
            );
        res.redirect(302, presignedUrl);
        return;
      }

      // 4. Legacy fallback: Resolve binary content via Google Drive or local storage
      const effectiveFileId = targetAttachment?.driveFileId || fileId;
      const effectiveLocalPath = targetAttachment?.localPath;

      const { buffer, mimeType, fileName } = await googleDriveService.getFileStreamOrBuffer(
        effectiveFileId,
        effectiveLocalPath,
      );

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

  getPresignedFileUrl = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = req.user;
      if (!user) throw ApiError.unauthorized('Authentication required');

      const fileIdParam = req.params['fileId'];
      const fileId = Array.isArray(fileIdParam) ? fileIdParam[0] : fileIdParam;
      if (!fileId) throw ApiError.badRequest('File ID is required');

      const isDownload = req.query['download'] === 'true';

      const invAttachment = await prisma.invoiceAttachment.findFirst({
        where: { OR: [{ storedFileId: fileId }, { driveFileId: fileId }, { id: fileId }] },
        include: { invoice: { select: { factoryId: true } } },
      });

      const payAttachment = !invAttachment
        ? await prisma.paymentAttachment.findFirst({
            where: { OR: [{ storedFileId: fileId }, { driveFileId: fileId }, { id: fileId }] },
            include: { payment: { select: { factoryId: true, paymentMode: true, chequeNumber: true } } },
          })
        : null;

      if (!invAttachment && !payAttachment) {
        throw ApiError.notFound('Attachment not found');
      }

      const matchedFactoryId = invAttachment
        ? invAttachment.invoice.factoryId
        : payAttachment!.payment.factoryId;

      if (user.role !== UserRole.SUPER_ADMIN) {
        if (!user.factoryId || user.factoryId.toString() !== matchedFactoryId.toString()) {
          throw ApiError.forbidden('Access restricted to your own factory documents.');
        }
      }

      const isChequeProof = Boolean(
        payAttachment &&
          (payAttachment.payment.paymentMode === 'CHEQUE' || payAttachment.payment.chequeNumber),
      );
      if (isChequeProof) {
        fileMetadataService.assertModulePermission(
          'cheque-photos',
          user,
          isDownload ? 'download' : 'view',
        );
      }

      const att = invAttachment || payAttachment!;
      if (att.storageProvider === 'neon_s3' && att.objectKey) {
        const url = isDownload
          ? await neonStorageService.getPresignedDownloadUrl(
              att.objectKey,
              att.originalName,
              att.mimeType,
            )
          : await neonStorageService.getPresignedViewUrl(
              att.objectKey,
              att.originalName,
              att.mimeType,
            );
        res.status(200).json({
          success: true,
          data: {
            url,
            storageProvider: 'neon_s3',
            mimeType: att.mimeType,
            originalName: att.originalName,
            expiresInSeconds: 300,
          },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          url: null,
          storageProvider: att.isDriveStorage ? 'google_drive' : 'local',
          mimeType: att.mimeType,
          originalName: att.originalName,
        },
      });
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

  // ── Register Report & Bulk Bills ZIP ───────────────────────────────────────
  getRegisterReport = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = req.user?.factoryId;
      if (!factoryId) throw ApiError.badRequest('User is not assigned to a factory');

      const { startDate, endDate, invoiceType } = req.query;
      const protocol = req.protocol;
      const host = req.get('host');
      const apiBaseUrl = host ? `${protocol}://${host}/api/v1` : undefined;

      const rows = await salesPurchaseService.getRegisterReport(factoryId, {
        startDate: startDate as string | undefined,
        endDate: endDate as string | undefined,
        invoiceType: invoiceType as any,
        apiBaseUrl,
      });

      res.status(200).json({ success: true, data: rows });
    } catch (err) {
      next(err);
    }
  };

  downloadBillsZip = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = req.user?.factoryId;
      if (!factoryId) throw ApiError.badRequest('User is not assigned to a factory');

      const { startDate, endDate, invoiceType } = req.query;
      const { zipBuffer } = await salesPurchaseService.buildBillsZip(factoryId, {
        startDate: startDate as string | undefined,
        endDate: endDate as string | undefined,
        invoiceType: invoiceType as any,
      });

      const fromStr = (startDate as string) || 'all';
      const toStr = (endDate as string) || 'all';
      const fileName = `VASTRON_Bills_${fromStr}_to_${toStr}.zip`;

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('Content-Length', zipBuffer.length);
      res.send(zipBuffer);
    } catch (err) {
      next(err);
    }
  };
}

export const salesPurchaseController = new SalesPurchaseController();

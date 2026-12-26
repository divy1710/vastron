/**
 * Resumable Migration Script: Legacy Local / Google Drive Attachments -> Neon Object Storage
 *
 * SAFETY RULES:
 * - Dry-run by default. Pass `--confirm` to actually upload to Neon Object Storage and update PostgreSQL.
 * - Never deletes existing Google Drive files.
 * - Never deletes existing local backup PDFs.
 * - Idempotent & resumable: skips attachments that already have `storageProvider === 'neon_s3'`.
 *
 * Usage:
 *   npx tsx src/scripts/migrate-files-to-neon-storage.ts            # Dry-run
 *   npx tsx src/scripts/migrate-files-to-neon-storage.ts --confirm  # Execute migration
 */
import '../config/env';
import { prisma } from '../config/prisma';
import { googleDriveService } from '../modules/sales-purchase/google-drive.service';
import { neonStorageService } from '../modules/storage/storage.service';

async function main() {
  const isConfirmed = process.argv.includes('--confirm');
  console.log(`\n=== VASTRON Legacy Files -> Neon Object Storage Migration (${isConfirmed ? 'LIVE' : 'DRY-RUN'}) ===`);

  if (isConfirmed && !neonStorageService.isConfigured()) {
    console.error('Neon Object Storage is not configured. Set AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_ENDPOINT_URL_S3.');
    process.exit(1);
  }

  const invoiceAttachments = await prisma.invoiceAttachment.findMany({
    where: { storageProvider: { not: 'neon_s3' } },
    include: { invoice: { select: { id: true, factoryId: true, invoiceNumber: true, invoiceDate: true } } },
  });

  const paymentAttachments = await prisma.paymentAttachment.findMany({
    where: { storageProvider: { not: 'neon_s3' } },
    include: { payment: { select: { id: true, factoryId: true, paymentMode: true, chequeNumber: true, paymentDate: true } } },
  });

  console.log(`Found ${invoiceAttachments.length} legacy invoice attachments and ${paymentAttachments.length} legacy payment attachments.`);

  let migrated = 0;
  let skipped = 0;
  let failed = 0;

  for (const att of invoiceAttachments) {
    const label = `Invoice ${att.invoice.invoiceNumber} (${att.originalName})`;
    if (!isConfirmed) {
      console.log(`[DRY-RUN] Would migrate: ${label}`);
      migrated++;
      continue;
    }

    try {
      const { buffer } = await googleDriveService.getFileStreamOrBuffer(att.driveFileId, att.localPath);
      const uploaded = await neonStorageService.uploadFile({
        buffer,
        originalFileName: att.originalName,
        mimeType: att.mimeType,
        factoryId: att.invoice.factoryId,
        module: 'sales-purchase',
        entityType: 'invoice',
        entityId: att.invoice.id,
        date: att.invoice.invoiceDate,
      });

      const stored = await prisma.storedFile.create({
        data: {
          factoryId: att.invoice.factoryId,
          module: 'sales-purchase',
          entityType: 'invoice',
          entityId: att.invoice.id,
          originalFileName: uploaded.originalFileName,
          objectKey: uploaded.objectKey,
          bucket: uploaded.bucket,
          mimeType: uploaded.mimeType,
          fileSize: uploaded.fileSize,
          category: att.category,
          uploadedBy: att.uploadedBy,
        },
      });

      await prisma.invoiceAttachment.update({
        where: { id: att.id },
        data: {
          storedFileId: stored.id,
          objectKey: stored.objectKey,
          storageProvider: 'neon_s3',
        },
      });

      console.log(`[MIGRATED] ${label} -> ${stored.objectKey}`);
      migrated++;
    } catch (err) {
      console.error(`[FAILED] ${label}:`, err instanceof Error ? err.message : err);
      failed++;
    }
  }

  for (const att of paymentAttachments) {
    const isCheque = att.payment.paymentMode === 'CHEQUE' || Boolean(att.payment.chequeNumber);
    const moduleName = isCheque ? 'cheque-photos' : 'sales-purchase';
    const label = `Payment ${att.payment.id} (${att.originalName})`;

    if (!isConfirmed) {
      console.log(`[DRY-RUN] Would migrate (${moduleName}): ${label}`);
      migrated++;
      continue;
    }

    try {
      const { buffer } = await googleDriveService.getFileStreamOrBuffer(att.driveFileId, att.localPath);
      const uploaded = await neonStorageService.uploadFile({
        buffer,
        originalFileName: att.originalName,
        mimeType: att.mimeType,
        factoryId: att.payment.factoryId,
        module: moduleName,
        entityType: isCheque ? 'cheque_photo' : 'payment_proof',
        entityId: att.payment.id,
        date: att.payment.paymentDate,
      });

      const stored = await prisma.storedFile.create({
        data: {
          factoryId: att.payment.factoryId,
          module: moduleName,
          entityType: isCheque ? 'cheque_photo' : 'payment_proof',
          entityId: att.payment.id,
          originalFileName: uploaded.originalFileName,
          objectKey: uploaded.objectKey,
          bucket: uploaded.bucket,
          mimeType: uploaded.mimeType,
          fileSize: uploaded.fileSize,
          category: att.category,
          uploadedBy: att.uploadedBy,
        },
      });

      await prisma.paymentAttachment.update({
        where: { id: att.id },
        data: {
          storedFileId: stored.id,
          objectKey: stored.objectKey,
          storageProvider: 'neon_s3',
        },
      });

      console.log(`[MIGRATED] ${label} -> ${stored.objectKey}`);
      migrated++;
    } catch (err) {
      console.error(`[FAILED] ${label}:`, err instanceof Error ? err.message : err);
      failed++;
    }
  }

  console.log(`\nSummary: migrated=${migrated}, skipped=${skipped}, failed=${failed}`);
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error('Migration script error:', err);
  process.exit(1);
});

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { S3Client } from '@aws-sdk/client-s3';
import {
  NeonStorageService,
  DEFAULT_MAX_FILE_SIZE_BYTES,
  sanitizeFileName,
} from '../storage.service';
import { FileMetadataService } from '../file-metadata.service';
import { UserRole, IUser } from '../../user/user.model';
import { prisma } from '../../../config/prisma';

const SAMPLE_PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');
const SAMPLE_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);

function makeActor(overrides: Partial<IUser> = {}): IUser {
  return {
    id: 'user-1',
    _id: 'user-1',
    name: 'Test User',
    email: 'test@vastron.local',
    passwordHash: 'hash',
    role: UserRole.FACTORY_ADMIN,
    factoryId: 'factory-A',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as IUser;
}

describe('Neon Object Storage & File Security', () => {
  let storage: NeonStorageService;
  let mockSend: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    process.env.AWS_ACCESS_KEY_ID = 'test_key';
    process.env.AWS_SECRET_ACCESS_KEY = 'test_secret';
    process.env.AWS_ENDPOINT_URL_S3 = 'https://test-branch.storage.ap-southeast-1.aws.neon.tech';
    process.env.AWS_REGION = 'aws-ap-southeast-1';
    process.env.NEON_STORAGE_BUCKET = 'vastron-files';

    storage = new NeonStorageService();
    const realClient = new S3Client({
      endpoint: 'https://test-branch.storage.ap-southeast-1.aws.neon.tech',
      region: 'aws-ap-southeast-1',
      credentials: { accessKeyId: 'test_key', secretAccessKey: 'test_secret' },
      forcePathStyle: true,
    });
    mockSend = vi.fn().mockResolvedValue({});
    realClient.send = mockSend as unknown as S3Client['send'];
    storage.setClientForTesting(realClient);
  });

  it('1. Uploads a valid PDF with sanitized factory/module/year/month key', async () => {
    const res = await storage.uploadFile({
      buffer: SAMPLE_PDF,
      originalFileName: '../../Invoice #2026 (Final).pdf',
      mimeType: 'application/pdf',
      factoryId: 'factory-A',
      module: 'sales-purchase',
      entityType: 'invoice',
      entityId: 'inv-1',
      date: new Date('2026-12-15T00:00:00Z'),
    });

    expect(res.bucket).toBe('vastron-files');
    expect(res.mimeType).toBe('application/pdf');
    expect(res.fileSize).toBe(SAMPLE_PDF.length);
    expect(res.objectKey).toMatch(
      /^factories\/factory-A\/sales-purchase\/2026\/12\/[0-9a-f-]+-Invoice-2026-Final\.pdf$/,
    );
    expect(mockSend).toHaveBeenCalled();
  });

  it('2. Uploads a valid cheque photo (JPEG) under cheque-photos module', async () => {
    const res = await storage.uploadFile({
      buffer: SAMPLE_JPEG,
      originalFileName: 'cheque front.jpg',
      mimeType: 'image/jpeg',
      factoryId: 'factory-A',
      module: 'cheque-photos',
      entityType: 'cheque_photo',
      entityId: 'pay-1',
      date: new Date('2026-12-15T00:00:00Z'),
    });

    expect(res.objectKey).toMatch(
      /^factories\/factory-A\/cheque-photos\/2026\/12\/[0-9a-f-]+-cheque-front\.jpg$/,
    );
    expect(res.mimeType).toBe('image/jpeg');
  });

  it('3 & 4 & 5. Generates presigned view (inline) and download (attachment) URLs', async () => {
    const viewPdf = await storage.getPresignedViewUrl(
      'factories/factory-A/sales-purchase/2026/12/uuid-bill.pdf',
      'bill.pdf',
      'application/pdf',
      120,
    );
    expect(viewPdf).toContain('X-Amz-Expires=120');
    expect(viewPdf).toContain('inline');

    const viewCheque = await storage.getPresignedViewUrl(
      'factories/factory-A/cheque-photos/2026/12/uuid-cheque.jpg',
      'cheque.jpg',
      'image/jpeg',
      120,
    );
    expect(viewCheque).toContain('inline');

    const dlPdf = await storage.getPresignedDownloadUrl(
      'factories/factory-A/sales-purchase/2026/12/uuid-bill.pdf',
      'bill.pdf',
      'application/pdf',
      60,
    );
    expect(dlPdf).toContain('X-Amz-Expires=60');
    expect(dlPdf).toContain('attachment');
  });

  it('6. Sanitization prevents path traversal and special character injection', () => {
    expect(sanitizeFileName('../../../etc/passwd.pdf')).toBe('passwd.pdf');
    expect(sanitizeFileName('cheque front (1).jpeg')).toBe('cheque-front-1.jpeg');
  });

  it('7. Rejects invalid file types, spoofed magic bytes, and oversized files', async () => {
    await expect(
      storage.uploadFile({
        buffer: Buffer.from('not a pdf'),
        originalFileName: 'fake.pdf',
        mimeType: 'application/pdf',
        factoryId: 'factory-A',
        module: 'sales-purchase',
        entityType: 'invoice',
        entityId: 'inv-1',
      }),
    ).rejects.toThrow(/signature/i);

    await expect(
      storage.uploadFile({
        buffer: Buffer.from('<html>script</html>'),
        originalFileName: 'evil.html',
        mimeType: 'text/html',
        factoryId: 'factory-A',
        module: 'sales-purchase',
        entityType: 'invoice',
        entityId: 'inv-1',
      }),
    ).rejects.toThrow(/Unsupported file type/i);

    const oversized = Buffer.alloc(DEFAULT_MAX_FILE_SIZE_BYTES + 1, 0x25);
    await expect(
      storage.uploadFile({
        buffer: oversized,
        originalFileName: 'huge.pdf',
        mimeType: 'application/pdf',
        factoryId: 'factory-A',
        module: 'sales-purchase',
        entityType: 'invoice',
        entityId: 'inv-1',
      }),
    ).rejects.toThrow(/exceeds maximum allowed limit/i);
  });

  it('8. Retries transient 503 SlowDown errors and fails cleanly when unavailable', async () => {
    const slowDownErr = Object.assign(new Error('SlowDown'), {
      name: 'SlowDown',
      $metadata: { httpStatusCode: 503 },
    });
    mockSend.mockRejectedValue(slowDownErr);

    await expect(
      storage.uploadFile({
        buffer: SAMPLE_PDF,
        originalFileName: 'bill.pdf',
        mimeType: 'application/pdf',
        factoryId: 'factory-A',
        module: 'sales-purchase',
        entityType: 'invoice',
        entityId: 'inv-1',
      }),
    ).rejects.toThrow(/throttled or unavailable/i);
  });

  it('9 & 10. Enforces cross-factory isolation and worker/cheque access restrictions', async () => {
    const metadataSvc = new FileMetadataService();

    // Cross-factory access blocked
    vi.spyOn(prisma.storedFile, 'findUnique').mockResolvedValue({
      id: 'file-B',
      factoryId: 'factory-B',
      module: 'cheque-photos',
      entityType: 'cheque_photo',
      entityId: 'pay-B',
      originalFileName: 'cheque.jpg',
      objectKey: 'factories/factory-B/cheque-photos/2026/12/uuid-cheque.jpg',
      bucket: 'vastron-files',
      mimeType: 'image/jpeg',
      fileSize: 100,
      category: 'PAYMENT_PROOF',
      uploadedBy: 'admin-B',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const userFactoryA = makeActor({ factoryId: 'factory-A', role: UserRole.FACTORY_ADMIN });
    await expect(metadataSvc.authorizeStoredFile('file-B', userFactoryA, 'view')).rejects.toThrow(
      /Access restricted to your own factory/i,
    );

    // Worker (FABRIC_INSPECTOR) blocked from cheque photos and delete
    const worker = makeActor({ factoryId: 'factory-A', role: UserRole.FABRIC_INSPECTOR });
    expect(() => metadataSvc.assertModulePermission('cheque-photos', worker, 'view')).toThrow(
      /cheque photo/i,
    );
    expect(() => metadataSvc.assertModulePermission('fabric-defect', worker, 'delete')).toThrow(
      /not authorized to delete/i,
    );

    // Worker CAN view/download/upload fabric-defect files in their own factory
    expect(() => metadataSvc.assertModulePermission('fabric-defect', worker, 'view')).not.toThrow();
    expect(() =>
      metadataSvc.assertModulePermission('fabric-defect', worker, 'download'),
    ).not.toThrow();
  });
});

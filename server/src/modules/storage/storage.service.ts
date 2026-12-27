import crypto from 'crypto';
import path from 'path';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Upload } from '@aws-sdk/lib-storage';
import { env } from '../../config/env';
import { ApiError } from '../../utils/ApiError';

export const DEFAULT_ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const DEFAULT_MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
export const MULTIPART_THRESHOLD_BYTES = 5 * 1024 * 1024; // 5 MB
export const DEFAULT_PRESIGNED_TTL_SECONDS = 300; // 5 minutes

export type StorageModule =
  | 'sales-purchase'
  | 'cheque-photos'
  | 'fabric-defect'
  | 'sizing'
  | 'tfo'
  | 'employees'
  | 'general';

export interface UploadFileInput {
  buffer: Buffer;
  originalFileName: string;
  mimeType: string;
  factoryId: string;
  module: StorageModule;
  entityType: string;
  entityId: string;
  date?: Date;
  allowedMimeTypes?: readonly string[];
  maxSizeBytes?: number;
}

export interface UploadFileResult {
  objectKey: string;
  bucket: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
}

export interface StoredObjectMetadata {
  objectKey: string;
  bucket: string;
  contentType?: string;
  contentLength?: number;
  lastModified?: Date;
  etag?: string;
  metadata?: Record<string, string>;
}

const MIME_TO_EXTENSIONS: Record<string, string[]> = {
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

const RETRYABLE_ERROR_NAMES = new Set([
  'SlowDown',
  'ServiceUnavailable',
  'InternalError',
  'RequestTimeout',
  'TimeoutError',
  'NetworkingError',
  'ECONNRESET',
  'ETIMEDOUT',
  'EPIPE',
  'EAI_AGAIN',
]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableS3Error(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as {
    name?: string;
    Code?: string;
    code?: string;
    $metadata?: { httpStatusCode?: number };
    message?: string;
  };
  const status = e.$metadata?.httpStatusCode;
  if (status && (status === 429 || status === 500 || status === 502 || status === 503 || status === 504)) {
    return true;
  }
  const code = e.Code || e.code || e.name || '';
  if (RETRYABLE_ERROR_NAMES.has(code)) return true;
  if (e.message && /SlowDown|timeout|ECONNRESET|ETIMEDOUT|socket hang up/i.test(e.message)) {
    return true;
  }
  return false;
}

function mapS3Error(err: unknown, action: string): ApiError {
  if (err instanceof ApiError) return err;
  const e = err as {
    name?: string;
    Code?: string;
    code?: string;
    $metadata?: { httpStatusCode?: number };
    message?: string;
  };
  const status = e?.$metadata?.httpStatusCode;
  const code = e?.Code || e?.code || e?.name || '';
  const msg = e?.message || 'Unknown storage error';

  if (code === 'InvalidAccessKeyId' || code === 'SignatureDoesNotMatch' || code === 'AccessDenied' || status === 403) {
    return new ApiError(502, `Neon Object Storage authentication/permission failed during ${action}: ${code || msg}`);
  }
  if (code === 'NoSuchBucket' || (status === 404 && action !== 'getFileMetadata' && action !== 'fileExists')) {
    return new ApiError(502, `Neon Object Storage bucket "${env.NEON_STORAGE_BUCKET}" not found during ${action}.`);
  }
  if (code === 'NoSuchKey' || status === 404) {
    return new ApiError(404, 'Requested file object was not found in Neon Object Storage.');
  }
  if (code === 'SlowDown' || status === 503) {
    return new ApiError(503, `Neon Object Storage is temporarily throttled or unavailable during ${action}. Please retry.`);
  }
  if (code === 'TimeoutError' || code === 'ETIMEDOUT' || /timeout/i.test(msg)) {
    return new ApiError(504, `Neon Object Storage timed out during ${action}.`);
  }
  return new ApiError(502, `Neon Object Storage ${action} failed: ${msg}`);
}

export function sanitizeFileName(rawName: string): string {
  const baseName = path.basename(rawName || 'file');
  const ext = path.extname(baseName).toLowerCase().replace(/[^a-z0-9.]/g, '');
  const stem = path
    .basename(baseName, path.extname(baseName))
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 80);

  const safeStem = stem || 'document';
  return `${safeStem}${ext}`;
}

export function validateMagicBytes(buffer: Buffer, expectedMimeType: string): boolean {
  if (!buffer || buffer.length < 4) return false;

  if (expectedMimeType === 'application/pdf') {
    // %PDF-
    return (
      buffer[0] === 0x25 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x44 &&
      buffer[3] === 0x46
    );
  }

  if (expectedMimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  if (expectedMimeType === 'image/png') {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }

  if (expectedMimeType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer[0] === 0x52 &&
      buffer[1] === 0x49 &&
      buffer[2] === 0x46 &&
      buffer[3] === 0x46 &&
      buffer[8] === 0x57 &&
      buffer[9] === 0x45 &&
      buffer[10] === 0x42 &&
      buffer[11] === 0x50
    );
  }

  return false;
}

export class NeonStorageService {
  private client: S3Client | null = null;
  private clientSignature = '';
  private verifiedBuckets = new Set<string>();

  public get bucketName(): string {
    return env.NEON_STORAGE_BUCKET || 'vastron-files';
  }

  public isConfigured(): boolean {
    if (this.client && this.clientSignature === 'testing') {
      return true;
    }
    return Boolean(
      env.AWS_ACCESS_KEY_ID &&
        env.AWS_SECRET_ACCESS_KEY &&
        env.AWS_ENDPOINT_URL_S3 &&
        this.bucketName,
    );
  }

  private getClient(): S3Client {
    if (this.client && this.clientSignature === 'testing') {
      return this.client;
    }
    if (!this.isConfigured()) {
      throw new ApiError(
        503,
        'Neon Object Storage is not configured. Set AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_ENDPOINT_URL_S3, AWS_REGION, and NEON_STORAGE_BUCKET.',
      );
    }

    const sig = `${env.AWS_ENDPOINT_URL_S3}|${env.AWS_REGION}|${env.AWS_ACCESS_KEY_ID}`;
    if (!this.client || this.clientSignature !== sig) {
      this.client = new S3Client({
        endpoint: env.AWS_ENDPOINT_URL_S3,
        region: env.AWS_REGION || 'aws-ap-southeast-1',
        credentials: {
          accessKeyId: env.AWS_ACCESS_KEY_ID!,
          secretAccessKey: env.AWS_SECRET_ACCESS_KEY!,
        },
        forcePathStyle: true,
        maxAttempts: 1, // We handle retries with exponential backoff explicitly
      });
      this.clientSignature = sig;
      this.verifiedBuckets.clear();
    }

    return this.client;
  }

  /**
   * Injects a custom S3Client (useful for unit/integration tests).
   */
  public setClientForTesting(client: S3Client | null): void {
    this.client = client;
    this.clientSignature = 'testing';
    this.verifiedBuckets.clear();
  }

  private async withRetry<T>(action: string, fn: () => Promise<T>, maxRetries = 3): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await fn();
      } catch (err) {
        lastError = err;
        if (attempt < maxRetries && isRetryableS3Error(err)) {
          const baseDelay = 250 * Math.pow(2, attempt);
          const jitter = Math.floor(Math.random() * 100);
          await sleep(baseDelay + jitter);
          continue;
        }
        throw mapS3Error(err, action);
      }
    }
    throw mapS3Error(lastError, action);
  }

  public async ensureBucketExists(): Promise<{ bucket: string; created: boolean }> {
    const client = this.getClient();
    const bucket = this.bucketName;

    if (this.verifiedBuckets.has(bucket)) {
      return { bucket, created: false };
    }

    try {
      await this.withRetry('headBucket', () =>
        client.send(new HeadBucketCommand({ Bucket: bucket })),
      );
      this.verifiedBuckets.add(bucket);
      return { bucket, created: false };
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : mapS3Error(err, 'headBucket');
      // Only attempt creation if bucket doesn't exist (404 / NoSuchBucket)
      if (apiErr.statusCode === 404 || apiErr.message.includes('not found')) {
        await this.withRetry('createBucket', () =>
          client.send(new CreateBucketCommand({ Bucket: bucket })),
        );
        this.verifiedBuckets.add(bucket);
        return { bucket, created: true };
      }
      throw apiErr;
    }
  }

  public buildObjectKey(params: {
    factoryId: string;
    module: StorageModule;
    originalFileName: string;
    date?: Date;
  }): string {
    const safeFactory = params.factoryId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeFactory) {
      throw new ApiError(400, 'Valid factoryId is required for object key generation.');
    }
    const d = params.date ?? new Date();
    const year = String(d.getUTCFullYear());
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const uuid = crypto.randomUUID();
    const sanitized = sanitizeFileName(params.originalFileName);

    return `factories/${safeFactory}/${params.module}/${year}/${month}/${uuid}-${sanitized}`;
  }

  public validateFile(params: {
    buffer: Buffer;
    originalFileName: string;
    mimeType: string;
    allowedMimeTypes?: readonly string[];
    maxSizeBytes?: number;
  }): void {
    const allowedMimes = params.allowedMimeTypes ?? DEFAULT_ALLOWED_MIME_TYPES;
    const maxSize = params.maxSizeBytes ?? DEFAULT_MAX_FILE_SIZE_BYTES;

    if (!params.buffer || params.buffer.length === 0) {
      throw new ApiError(400, 'Uploaded file is empty.');
    }

    if (params.buffer.length > maxSize) {
      const maxMb = (maxSize / (1024 * 1024)).toFixed(1);
      throw new ApiError(400, `File size exceeds maximum allowed limit of ${maxMb} MB.`);
    }

    if (!allowedMimes.includes(params.mimeType)) {
      throw new ApiError(
        400,
        `Unsupported file type "${params.mimeType}". Allowed types: ${allowedMimes.join(', ')}.`,
      );
    }

    const ext = path.extname(params.originalFileName || '').toLowerCase();
    const allowedExts = MIME_TO_EXTENSIONS[params.mimeType];
    if (allowedExts && ext && !allowedExts.includes(ext)) {
      throw new ApiError(
        400,
        `File extension "${ext}" does not match MIME type "${params.mimeType}".`,
      );
    }

    if (!validateMagicBytes(params.buffer, params.mimeType)) {
      throw new ApiError(
        400,
        `File content signature does not match declared MIME type "${params.mimeType}".`,
      );
    }
  }

  public async uploadFile(input: UploadFileInput): Promise<UploadFileResult> {
    this.validateFile({
      buffer: input.buffer,
      originalFileName: input.originalFileName,
      mimeType: input.mimeType,
      allowedMimeTypes: input.allowedMimeTypes,
      maxSizeBytes: input.maxSizeBytes,
    });

    const client = this.getClient();
    await this.ensureBucketExists();

    const bucket = this.bucketName;
    const objectKey = this.buildObjectKey({
      factoryId: input.factoryId,
      module: input.module,
      originalFileName: input.originalFileName,
      date: input.date,
    });

    const asciiOriginalName = sanitizeFileName(input.originalFileName);
    const metadata: Record<string, string> = {
      originalfilename: asciiOriginalName,
      factoryid: input.factoryId,
      module: input.module,
      entitytype: input.entityType,
      entityid: input.entityId,
    };

    if (input.buffer.length > MULTIPART_THRESHOLD_BYTES) {
      await this.withRetry('multipartUpload', async () => {
        const uploader = new Upload({
          client,
          params: {
            Bucket: bucket,
            Key: objectKey,
            Body: input.buffer,
            ContentType: input.mimeType,
            ContentLength: input.buffer.length,
            Metadata: metadata,
          },
          partSize: MULTIPART_THRESHOLD_BYTES,
          leavePartsOnError: false,
        });
        await uploader.done();
      });
    } else {
      await this.withRetry('putObject', () =>
        client.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: objectKey,
            Body: input.buffer,
            ContentType: input.mimeType,
            ContentLength: input.buffer.length,
            Metadata: metadata,
          }),
        ),
      );
    }

    return {
      objectKey,
      bucket,
      originalFileName: input.originalFileName,
      mimeType: input.mimeType,
      fileSize: input.buffer.length,
    };
  }

  public async getPresignedViewUrl(
    objectKey: string,
    originalFileName: string,
    mimeType: string,
    expiresInSeconds = DEFAULT_PRESIGNED_TTL_SECONDS,
  ): Promise<string> {
    const client = this.getClient();
    const safeName = encodeURIComponent(sanitizeFileName(originalFileName));

    return this.withRetry('getPresignedViewUrl', () =>
      getSignedUrl(
        client,
        new GetObjectCommand({
          Bucket: this.bucketName,
          Key: objectKey,
          ResponseContentType: mimeType || 'application/octet-stream',
          ResponseContentDisposition: `inline; filename="${safeName}"`,
        }),
        { expiresIn: expiresInSeconds },
      ),
    );
  }

  public async getPresignedDownloadUrl(
    objectKey: string,
    originalFileName: string,
    mimeType: string,
    expiresInSeconds = DEFAULT_PRESIGNED_TTL_SECONDS,
  ): Promise<string> {
    const client = this.getClient();
    const safeName = encodeURIComponent(sanitizeFileName(originalFileName));

    return this.withRetry('getPresignedDownloadUrl', () =>
      getSignedUrl(
        client,
        new GetObjectCommand({
          Bucket: this.bucketName,
          Key: objectKey,
          ResponseContentType: mimeType || 'application/octet-stream',
          ResponseContentDisposition: `attachment; filename="${safeName}"`,
        }),
        { expiresIn: expiresInSeconds },
      ),
    );
  }

  public async getFileBuffer(objectKey: string): Promise<Buffer> {
    const client = this.getClient();
    const res = await this.withRetry('getObject', () =>
      client.send(
        new GetObjectCommand({
          Bucket: this.bucketName,
          Key: objectKey,
        }),
      ),
    );

    if (!res.Body) {
      throw new ApiError(404, 'Empty response body from Neon Object Storage.');
    }

    const bytes = await res.Body.transformToByteArray();
    return Buffer.from(bytes);
  }

  public async deleteFile(objectKey: string): Promise<void> {
    const client = this.getClient();
    await this.withRetry('deleteObject', () =>
      client.send(
        new DeleteObjectCommand({
          Bucket: this.bucketName,
          Key: objectKey,
        }),
      ),
    );
  }

  public async fileExists(objectKey: string): Promise<boolean> {
    const client = this.getClient();
    try {
      await client.send(
        new HeadObjectCommand({
          Bucket: this.bucketName,
          Key: objectKey,
        }),
      );
      return true;
    } catch (err) {
      const e = err as { name?: string; Code?: string; $metadata?: { httpStatusCode?: number } };
      if (e?.$metadata?.httpStatusCode === 404 || e?.name === 'NotFound' || e?.Code === 'NotFound') {
        return false;
      }
      throw mapS3Error(err, 'fileExists');
    }
  }

  public async getFileMetadata(objectKey: string): Promise<StoredObjectMetadata> {
    const client = this.getClient();
    const res = await this.withRetry('headObject', () =>
      client.send(
        new HeadObjectCommand({
          Bucket: this.bucketName,
          Key: objectKey,
        }),
      ),
    );

    return {
      objectKey,
      bucket: this.bucketName,
      contentType: res.ContentType,
      contentLength: res.ContentLength,
      lastModified: res.LastModified,
      etag: res.ETag,
      metadata: res.Metadata,
    };
  }

  public async testConnection(): Promise<{
    configured: boolean;
    bucket: string;
    region: string;
    endpointConfigured: boolean;
    hasAccessKey: boolean;
    hasSecretKey: boolean;
    hasEndpoint: boolean;
    hasBucket: boolean;
    reachable: boolean;
    bucketCreated?: boolean;
    error?: string;
  }> {
    const hasAccessKey = Boolean(env.AWS_ACCESS_KEY_ID);
    const hasSecretKey = Boolean(env.AWS_SECRET_ACCESS_KEY);
    const hasEndpoint = Boolean(env.AWS_ENDPOINT_URL_S3);
    const hasBucket = Boolean(this.bucketName);
    const configured = this.isConfigured();
    const bucket = this.bucketName;
    const region = env.AWS_REGION || 'aws-ap-southeast-1';

    if (!configured) {
      return {
        configured: false,
        bucket,
        region,
        endpointConfigured: hasEndpoint,
        hasAccessKey,
        hasSecretKey,
        hasEndpoint,
        hasBucket,
        reachable: false,
        error:
          'Neon Object Storage environment variables are not configured (AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_ENDPOINT_URL_S3).',
      };
    }

    try {
      const { created } = await this.ensureBucketExists();
      return {
        configured: true,
        bucket,
        region,
        endpointConfigured: true,
        hasAccessKey,
        hasSecretKey,
        hasEndpoint,
        hasBucket,
        reachable: true,
        bucketCreated: created,
      };
    } catch (err) {
      return {
        configured: true,
        bucket,
        region,
        endpointConfigured: true,
        hasAccessKey,
        hasSecretKey,
        hasEndpoint,
        hasBucket,
        reachable: false,
        error: err instanceof Error ? err.message : 'Connection failed',
      };
    }
  }
}

export const neonStorageService = new NeonStorageService();

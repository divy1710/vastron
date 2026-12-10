import { cloudinary, isCloudinaryConfigured } from '../config/cloudinary';
import { env, isTest } from '../config/env';
import { ApiError } from '../utils/ApiError';
import crypto from 'crypto';

export interface CloudinaryUploadResult {
  secureUrl: string;
  publicId: string;
}

export interface UploadPhotoOptions {
  employeeIdentifier?: string;
  folder?: string;
}

export class CloudinaryService {
  private readonly defaultFolder = 'sbkt-textile/employees';

  isConfigured(): boolean {
    return isCloudinaryConfigured();
  }

  /**
   * Uploads an employee photo buffer to Cloudinary.
   */
  async uploadEmployeePhoto(
    buffer: Buffer,
    options?: UploadPhotoOptions
  ): Promise<CloudinaryUploadResult> {
    if (!this.isConfigured()) {
      throw ApiError.internal(
        'Cloudinary is not configured on the server. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in the server environment variables.'
      );
    }

    // Skip Cloudinary network upload in test environment even if configured
    if (isTest) {
      const mockCloud = env.CLOUDINARY_CLOUD_NAME || 'sbkt-test-cloud';
      const cleanId = options?.employeeIdentifier
        ? options.employeeIdentifier.toLowerCase().replace(/[^a-z0-9_-]/g, '_')
        : null;
      const uniqueSuffix = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const publicId = cleanId ? `emp_${cleanId}_${uniqueSuffix}` : `emp_${uniqueSuffix}`;
      const folder = options?.folder || this.defaultFolder;
      const fullPublicId = `${folder}/${publicId}`;
      return {
        secureUrl: `https://res.cloudinary.com/${mockCloud}/image/upload/v${Date.now()}/${fullPublicId}.jpg`,
        publicId: fullPublicId,
      };
    }

    const folder = options?.folder || this.defaultFolder;
    const cleanId = options?.employeeIdentifier
      ? options.employeeIdentifier.toLowerCase().replace(/[^a-z0-9_-]/g, '_')
      : null;
    const uniqueSuffix = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const publicId = cleanId ? `emp_${cleanId}_${uniqueSuffix}` : `emp_${uniqueSuffix}`;

    // Handle mock upload in test environment when real credentials are not supplied
    if (isTest && (!env.CLOUDINARY_API_SECRET || env.CLOUDINARY_CLOUD_NAME === 'sbkt-test-cloud')) {
      const mockCloud = env.CLOUDINARY_CLOUD_NAME || 'sbkt-test-cloud';
      const fullPublicId = `${folder}/${publicId}`;
      return {
        secureUrl: `https://res.cloudinary.com/${mockCloud}/image/upload/v${Date.now()}/${fullPublicId}.jpg`,
        publicId: fullPublicId,
      };
    }

    return new Promise<CloudinaryUploadResult>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          public_id: publicId,
          resource_type: 'image',
          transformation: [
            { quality: 'auto', fetch_format: 'auto' },
            { width: 1200, height: 1200, crop: 'limit' },
          ],
        },
        (error, result) => {
          if (error || !result) {
            return reject(
              new ApiError(
                500,
                `Cloudinary photo upload failed: ${error?.message || 'Unknown error'}`
              )
            );
          }
          resolve({
            secureUrl: result.secure_url,
            publicId: result.public_id,
          });
        }
      );

      uploadStream.end(buffer);
    });
  }

  /**
   * Deletes an image from Cloudinary by its public ID.
   * Safe to call: will not throw if deletion fails, logs warning instead.
   */
  async deleteImage(publicId?: string): Promise<boolean> {
    if (!publicId || !isCloudinaryConfigured()) {
      return false;
    }

    if (isTest && (!env.CLOUDINARY_API_SECRET || env.CLOUDINARY_CLOUD_NAME === 'sbkt-test-cloud')) {
      return true;
    }

    try {
      const res = await cloudinary.uploader.destroy(publicId, {
        resource_type: 'image',
        invalidate: true,
      });
      return res.result === 'ok';
    } catch (err: any) {
      console.warn(`[CloudinaryService] Failed to delete image (${publicId}):`, err?.message || err);
      return false;
    }
  }
}

export const cloudinaryService = new CloudinaryService();

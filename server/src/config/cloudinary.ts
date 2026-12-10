import { v2 as cloudinary } from 'cloudinary';
import { env, isTest } from './env';

let isConfigured = false;

// Initialize Cloudinary once
if (env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  isConfigured = true;
} else if (isTest) {
  // In test environment, configure mock/test fallback
  cloudinary.config({
    cloud_name: 'sbkt-test-cloud',
    api_key: 'test_api_key',
    api_secret: 'test_api_secret',
    secure: true,
  });
  isConfigured = true;
}

/**
 * Returns whether Cloudinary has valid credentials configured.
 */
export function isCloudinaryConfigured(): boolean {
  return isConfigured;
}

/**
 * Returns safe Cloudinary status without exposing secrets.
 */
export function getCloudinaryStatus(): { configured: boolean; cloudName?: string } {
  return {
    configured: isConfigured,
    cloudName: env.CLOUDINARY_CLOUD_NAME || (isTest ? 'sbkt-test-cloud' : undefined),
  };
}

export { cloudinary };

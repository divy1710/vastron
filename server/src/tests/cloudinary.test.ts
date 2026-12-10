import { describe, it, expect } from 'vitest';
import { CloudinaryService } from '../services/cloudinary.service';
import { isCloudinaryConfigured } from '../config/cloudinary';

describe('CloudinaryService Unit & Safety Tests', () => {
  it('identifies whether Cloudinary is configured', () => {
    const configured = isCloudinaryConfigured();
    expect(typeof configured).toBe('boolean');
  });

  it('fails safely with clear error if Cloudinary is not configured', async () => {
    const service = new CloudinaryService();
    // Simulate unconfigured Cloudinary
    service.isConfigured = () => false;

    const testBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
    await expect(service.uploadEmployeePhoto(testBuffer)).rejects.toThrow(
      /Cloudinary is not configured on the server/
    );
  });

  it('uploads employee photo in test environment and returns secureUrl and publicId', async () => {
    const service = new CloudinaryService();
    const testBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

    const result = await service.uploadEmployeePhoto(testBuffer, {
      employeeIdentifier: 'EMP-001',
      folder: 'sbkt-textile/employees',
    });

    expect(result).toBeDefined();
    expect(result.secureUrl).toMatch(/^https:\/\/res\.cloudinary\.com\//);
    expect(result.publicId).toMatch(/^sbkt-textile\/employees\/emp_emp-001_/);
  });

  it('safely handles deleteImage without throwing error on invalid or missing publicId', async () => {
    const service = new CloudinaryService();
    const resEmpty = await service.deleteImage(undefined);
    expect(resEmpty).toBe(false);

    const resValid = await service.deleteImage('sbkt-textile/employees/emp_test_123');
    expect(typeof resValid).toBe('boolean');
  });
});

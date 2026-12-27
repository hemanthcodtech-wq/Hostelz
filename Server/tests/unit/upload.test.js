import { afterEach, describe, expect, it } from 'vitest';
import env from '../../src/config/env.js';
import {
  resolvePublicAssetUrl,
  resolvePublicMediaRedirect,
} from '../../src/services/upload.service.js';

describe('Upload Public Media Helpers', () => {
  const prevPublicBase = env.AWS_S3_PUBLIC_BASE_URL;
  const prevApiVersion = env.API_VERSION;

  afterEach(() => {
    env.AWS_S3_PUBLIC_BASE_URL = prevPublicBase;
    env.API_VERSION = prevApiVersion;
  });

  it('builds API public proxy URL when AWS_S3_PUBLIC_BASE_URL is blank', () => {
    env.AWS_S3_PUBLIC_BASE_URL = '';
    env.API_VERSION = 'v1';

    expect(
      resolvePublicAssetUrl({
        folder: 'properties',
        objectKey: 'hostelzzz/properties/abc-123.jpg',
        storageDriver: 'S3',
      })
    ).toBe('/api/v1/uploads/public/properties/abc-123.jpg');
  });

  it('builds CloudFront/CDN URL when AWS_S3_PUBLIC_BASE_URL is set', () => {
    env.AWS_S3_PUBLIC_BASE_URL = 'https://cdn.hostelzzz.in/';

    expect(
      resolvePublicAssetUrl({
        folder: 'properties',
        objectKey: 'hostelzzz/properties/abc-123.jpg',
        storageDriver: 'S3',
      })
    ).toBe('https://cdn.hostelzzz.in/hostelzzz/properties/abc-123.jpg');
  });

  it('returns empty publicUrl for private folders', () => {
    env.AWS_S3_PUBLIC_BASE_URL = 'https://cdn.hostelzzz.in';
    for (const folder of ['verification', 'residents', 'complaints', 'expenses', 'profiles']) {
      expect(
        resolvePublicAssetUrl({
          folder,
          objectKey: `hostelzzz/${folder}/doc.pdf`,
          storageDriver: 'S3',
        })
      ).toBe('');
    }
  });

  it('rejects private folders and path traversal with 404 before querying DB/S3', async () => {
    await expect(
      resolvePublicMediaRedirect({ folder: 'verification', fileName: 'aadhaar.pdf' })
    ).rejects.toMatchObject({ statusCode: 404 });

    await expect(
      resolvePublicMediaRedirect({ folder: 'properties', fileName: '../secret.pdf' })
    ).rejects.toMatchObject({ statusCode: 404 });

    await expect(
      resolvePublicMediaRedirect({ folder: 'properties', fileName: 'sub/photo.jpg' })
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});

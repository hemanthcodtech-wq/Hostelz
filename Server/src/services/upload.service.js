import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import env from '../config/env.js';
import {
  S3_PREFIXES,
  createPresignedDownloadUrl,
  createPresignedUploadUrl,
  getS3Client,
} from '../config/s3.js';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import MediaAsset from '../models/MediaAsset.js';
import OrganizationMembership from '../models/OrganizationMembership.js';
import { badRequest, forbidden, notFound } from '../utils/ApiError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOCAL_UPLOAD_DIR = path.resolve(__dirname, '../../uploads');

export const PUBLIC_MEDIA_FOLDERS = new Set(['properties', 'rooms', 'banners']);
const ALLOWED_UPLOAD_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

export function resolvePublicAssetUrl({ folder, objectKey, storageDriver }) {
  if (!PUBLIC_MEDIA_FOLDERS.has(folder) || !objectKey) return '';
  if (storageDriver === 'S3') {
    if (env.AWS_S3_PUBLIC_BASE_URL) {
      return `${env.AWS_S3_PUBLIC_BASE_URL.replace(/\/$/, '')}/${objectKey}`;
    }
    return `/api/${env.API_VERSION}/uploads/public/${folder}/${path.basename(objectKey)}`;
  }
  return `/uploads/${objectKey}`;
}

export async function requestPresignedS3Upload({ folder, fileName, mimeType, userId, organizationId = null, propertyId = null }) {
  if (!S3_PREFIXES[folder]) {
    throw badRequest('Invalid media folder');
  }
  if (!ALLOWED_UPLOAD_MIME_TYPES.has(String(mimeType || '').toLowerCase())) {
    throw badRequest('Unsupported file type. Allowed: JPEG, PNG, WEBP, PDF', 'INVALID_FILE_TYPE');
  }
  if (!env.integrations.s3) {
    return {
      configured: false,
      message: 'AWS S3 bucket is not configured; use direct local dev upload endpoint or configure AWS_S3_BUCKET.',
    };
  }
  const safeExt = path.extname(fileName).replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
  const objectKey = `${S3_PREFIXES[folder]}${crypto.randomUUID()}${safeExt}`;
  const isPublic = PUBLIC_MEDIA_FOLDERS.has(folder);
  const presigned = await createPresignedUploadUrl({ key: objectKey, contentType: mimeType });
  const publicUrl = isPublic
    ? presigned.publicUrl || resolvePublicAssetUrl({ folder, objectKey, storageDriver: 'S3' })
    : '';

  const asset = await MediaAsset.create({
    organization: organizationId,
    property: propertyId,
    uploadedBy: userId,
    folder,
    objectKey,
    originalName: fileName,
    mimeType,
    sizeBytes: 1,
    storageDriver: 'S3',
    isPublic,
    publicUrl,
  });

  return {
    configured: true,
    asset,
    uploadUrl: presigned.uploadUrl,
    objectKey,
    publicUrl: publicUrl || null,
  };
}

export async function storeUploadedFile({ file, folder, userId, organizationId = null, propertyId = null }) {
  if (!S3_PREFIXES[folder]) {
    throw badRequest('Invalid media folder');
  }
  const safeExt = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
  const objectKey = `${S3_PREFIXES[folder]}${crypto.randomUUID()}${safeExt}`;
  const isPublic = PUBLIC_MEDIA_FOLDERS.has(folder);

  if (env.integrations.s3) {
    const client = getS3Client();
    await client.send(
      new PutObjectCommand({
        Bucket: env.AWS_S3_BUCKET,
        Key: objectKey,
        Body: file.buffer,
        ContentType: file.mimetype,
      })
    );
    const publicUrl = resolvePublicAssetUrl({ folder, objectKey, storageDriver: 'S3' });

    return MediaAsset.create({
      organization: organizationId,
      property: propertyId,
      uploadedBy: userId,
      folder,
      objectKey,
      originalName: file.originalname,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      storageDriver: 'S3',
      isPublic,
      publicUrl,
    });
  }

  // Controlled local disk storage in development when S3 is unconfigured
  const destPath = path.join(LOCAL_UPLOAD_DIR, objectKey);
  await fs.mkdir(path.dirname(destPath), { recursive: true });
  await fs.writeFile(destPath, file.buffer);

  return MediaAsset.create({
    organization: organizationId,
    property: propertyId,
    uploadedBy: userId,
    folder,
    objectKey,
    originalName: file.originalname,
    mimeType: file.mimetype,
    sizeBytes: file.size,
    storageDriver: 'LOCAL_DEV',
    isPublic,
    publicUrl: resolvePublicAssetUrl({ folder, objectKey, storageDriver: 'LOCAL_DEV' }),
  });
}

export async function resolvePublicMediaRedirect({ folder, fileName }) {
  if (
    !PUBLIC_MEDIA_FOLDERS.has(folder) ||
    typeof fileName !== 'string' ||
    !/^[a-zA-Z0-9._-]+$/.test(fileName) ||
    fileName.includes('..')
  ) {
    throw notFound('Media asset not found');
  }

  const objectKey = `${S3_PREFIXES[folder]}${fileName}`;
  const asset = await MediaAsset.findOne({ objectKey, folder, isPublic: true }).lean();
  if (!asset) {
    throw notFound('Media asset not found');
  }

  if (asset.storageDriver === 'S3') {
    return createPresignedDownloadUrl({ key: asset.objectKey, expiresIn: 3600 });
  }
  return `/uploads/${asset.objectKey}`;
}

export async function getProtectedAssetDownloadUrl(assetId, requester) {
  const asset = await MediaAsset.findById(assetId).lean();
  if (!asset) throw notFound('Media asset not found');

  if (!asset.isPublic) {
    const isAdminReviewer = requester.roles.some((r) =>
      ['SUPER_ADMIN', 'PLATFORM_MANAGER', 'PLATFORM_ONBOARDING', 'PLATFORM_OPERATIONS'].includes(r)
    );
    const isUploader = asset.uploadedBy.toString() === requester._id.toString();
    let isOrgMember = false;
    if (!isAdminReviewer && !isUploader && asset.organization) {
      isOrgMember = Boolean(
        await OrganizationMembership.exists({
          organization: asset.organization,
          user: requester._id,
          status: 'ACTIVE',
        })
      );
    }
    if (!isAdminReviewer && !isUploader && !isOrgMember) {
      throw forbidden('Unauthorized to access private media asset');
    }
  }

  if (asset.storageDriver === 'S3') {
    const url = await createPresignedDownloadUrl({ key: asset.objectKey });
    return { url, asset };
  }

  return { url: `/uploads/${asset.objectKey}`, asset };
}

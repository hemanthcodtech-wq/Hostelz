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
import { badRequest, notFound } from '../utils/ApiError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOCAL_UPLOAD_DIR = path.resolve(__dirname, '../../uploads');

export async function requestPresignedS3Upload({ folder, fileName, mimeType, userId, organizationId = null, propertyId = null }) {
  if (!S3_PREFIXES[folder]) {
    throw badRequest('Invalid media folder');
  }
  if (!env.integrations.s3) {
    return {
      configured: false,
      message: 'AWS S3 bucket is not configured; use direct local dev upload endpoint or configure AWS_S3_BUCKET.',
    };
  }
  const safeExt = path.extname(fileName).replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
  const objectKey = `${S3_PREFIXES[folder]}${crypto.randomUUID()}${safeExt}`;
  const presigned = await createPresignedUploadUrl({ key: objectKey, contentType: mimeType });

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
    isPublic: ['properties', 'rooms', 'banners'].includes(folder),
    publicUrl: presigned.publicUrl || '',
  });

  return {
    configured: true,
    asset,
    uploadUrl: presigned.uploadUrl,
    objectKey,
    publicUrl: presigned.publicUrl,
  };
}

export async function storeUploadedFile({ file, folder, userId, organizationId = null, propertyId = null }) {
  if (!S3_PREFIXES[folder]) {
    throw badRequest('Invalid media folder');
  }
  const safeExt = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
  const objectKey = `${S3_PREFIXES[folder]}${crypto.randomUUID()}${safeExt}`;
  const isPublic = ['properties', 'rooms', 'banners'].includes(folder);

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
    const publicUrl =
      isPublic && env.AWS_S3_PUBLIC_BASE_URL
        ? `${env.AWS_S3_PUBLIC_BASE_URL.replace(/\/$/, '')}/${objectKey}`
        : '';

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
    publicUrl: isPublic ? `/uploads/${objectKey}` : '',
  });
}

export async function getProtectedAssetDownloadUrl(assetId, requester) {
  const asset = await MediaAsset.findById(assetId).lean();
  if (!asset) throw notFound('Media asset not found');

  if (!asset.isPublic) {
    const isOwnerOrAdmin =
      requester.roles.includes('SUPER_ADMIN') ||
      asset.uploadedBy.toString() === requester._id.toString();
    if (!isOwnerOrAdmin) {
      throw badRequest('Unauthorized to access private media asset');
    }
  }

  if (asset.storageDriver === 'S3') {
    const url = await createPresignedDownloadUrl({ key: asset.objectKey });
    return { url, asset };
  }

  return { url: `/uploads/${asset.objectKey}`, asset };
}

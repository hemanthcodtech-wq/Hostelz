import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadBucketCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import env from './env.js';

let s3Client = null;

export function getS3Client() {
  if (!env.integrations.s3) return null;
  if (!s3Client) {
    const config = { region: env.AWS_REGION };
    if (env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY) {
      config.credentials = {
        accessKeyId: env.AWS_ACCESS_KEY_ID,
        secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
      };
    }
    s3Client = new S3Client(config);
  }
  return s3Client;
}

export const S3_PREFIXES = {
  properties: 'hostelzzz/properties/',
  rooms: 'hostelzzz/rooms/',
  profiles: 'hostelzzz/profiles/',
  banners: 'hostelzzz/banners/',
  complaints: 'hostelzzz/complaints/',
  expenses: 'hostelzzz/expenses/',
  verification: 'hostelzzz/verification/',
  residents: 'hostelzzz/residents/',
};

export async function createPresignedUploadUrl({ key, contentType, expiresIn = 300 }) {
  const client = getS3Client();
  if (!client) return null;
  const cmd = new PutObjectCommand({
    Bucket: env.AWS_S3_BUCKET,
    Key: key,
    ContentType: contentType,
  });
  const uploadUrl = await getSignedUrl(client, cmd, { expiresIn });
  return {
    uploadUrl,
    key,
    publicUrl: env.AWS_S3_PUBLIC_BASE_URL ? `${env.AWS_S3_PUBLIC_BASE_URL.replace(/\/$/, '')}/${key}` : null,
  };
}

export async function createPresignedDownloadUrl({ key, expiresIn = 300 }) {
  const client = getS3Client();
  if (!client) return null;
  const cmd = new GetObjectCommand({
    Bucket: env.AWS_S3_BUCKET,
    Key: key,
  });
  return getSignedUrl(client, cmd, { expiresIn });
}

export async function deleteS3Object(key) {
  const client = getS3Client();
  if (!client || !key) return false;
  await client.send(new DeleteObjectCommand({ Bucket: env.AWS_S3_BUCKET, Key: key }));
  return true;
}

export async function checkS3BucketAccess() {
  if (!env.integrations.s3) {
    return {
      ok: false,
      configured: false,
      reason: 'AWS_S3_BUCKET is not set',
    };
  }
  const client = getS3Client();
  await client.send(new HeadBucketCommand({ Bucket: env.AWS_S3_BUCKET }));
  return {
    ok: true,
    configured: true,
    bucket: env.AWS_S3_BUCKET,
    region: env.AWS_REGION,
    authMode: env.AWS_ACCESS_KEY_ID ? 'static-credentials' : 'iam-role-or-default-chain',
  };
}

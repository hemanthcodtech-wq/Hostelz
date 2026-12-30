import {
  getProtectedAssetDownloadUrl,
  requestPresignedS3Upload,
  resolvePrivateLocalAsset,
  resolvePublicMediaRedirect,
  storeUploadedFile,
} from '../services/upload.service.js';
import { asyncHandler, sendResponse } from '../utils/http.js';

export const requestPresignedUploadCtrl = asyncHandler(async (req, res) => {
  const data = await requestPresignedS3Upload({
    folder: req.body.folder,
    fileName: req.body.fileName,
    mimeType: req.body.mimeType,
    userId: req.user._id,
    organizationId: req.tenant?.organizationId || null,
    propertyId: req.body.propertyId || null,
  });
  return sendResponse(res, { data });
});

export const uploadFileCtrl = asyncHandler(async (req, res) => {
  const asset = await storeUploadedFile({
    file: req.file,
    folder: req.body.folder || 'properties',
    userId: req.user._id,
    organizationId: req.tenant?.organizationId || null,
    propertyId: req.body.propertyId || null,
  });
  return sendResponse(res, { statusCode: 201, message: 'File uploaded', data: { asset } });
});

export const getSignedDownloadCtrl = asyncHandler(async (req, res) => {
  const data = await getProtectedAssetDownloadUrl(req.params.assetId, req.user);
  return sendResponse(res, { data });
});

export const servePublicMediaCtrl = asyncHandler(async (req, res) => {
  const targetUrl = await resolvePublicMediaRedirect({
    folder: req.params.folder,
    fileName: req.params.fileName,
  });
  res.setHeader('Cache-Control', 'public, max-age=300');
  return res.redirect(302, targetUrl);
});

export const servePrivateMediaCtrl = asyncHandler(async (req, res) => {
  const { buffer, mimeType, fileName } = await resolvePrivateLocalAsset({
    assetId: req.params.assetId,
    exp: req.query.exp,
    sig: req.query.sig,
  });
  res.setHeader('Content-Type', mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${String(fileName).replace(/"/g, '')}"`);
  res.setHeader('Cache-Control', 'private, max-age=0, no-store');
  return res.send(buffer);
});

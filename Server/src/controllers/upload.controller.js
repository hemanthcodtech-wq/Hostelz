import {
  getProtectedAssetDownloadUrl,
  requestPresignedS3Upload,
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

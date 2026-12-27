import api from './api';
import { appEnv } from '../config/env';

export async function uploadMediaFile(file, { folder = 'properties', propertyId = null } = {}) {
  if (appEnv.standaloneDemo) {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read file'));
      reader.readAsDataURL(file);
    });
    return {
      url: dataUrl,
      key: file.name,
      originalName: file.name,
    };
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', folder);
  if (propertyId) {
    formData.append('propertyId', propertyId);
  }

  const res = await api.post('/uploads/file', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  const asset = res.data?.data?.asset;
  return {
    url: asset?.publicUrl || '',
    key: asset?.objectKey || '',
    assetId: asset?._id || '',
    originalName: asset?.originalName || file.name,
  };
}

export async function getProtectedAssetUrl(assetId) {
  if (!assetId) return '';
  const res = await api.get(`/uploads/${assetId}/url`);
  return res.data?.data?.url || '';
}

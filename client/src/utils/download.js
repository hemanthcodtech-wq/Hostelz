import { toast } from 'sonner';
import api from '../services/api';
import { appEnv } from '../config/env';
import { getErrorMessage } from './format';

function extractFilename(contentDisposition, fallback) {
  if (!contentDisposition) return fallback;
  const match = contentDisposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
  return match?.[1] ? decodeURIComponent(match[1].trim()) : fallback;
}

export async function downloadAuthenticatedFile(url, fallbackFilename = 'download') {
  if (!url) return;

  if (appEnv.standaloneDemo || url.startsWith('data:') || url.startsWith('blob:')) {
    const a = document.createElement('a');
    a.href = url;
    a.download = fallbackFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }

  try {
    const response = await api.get(url, { responseType: 'blob' });
    const filename = extractFilename(response.headers?.['content-disposition'], fallbackFilename);
    const blobUrl = URL.createObjectURL(response.data);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
  } catch (err) {
    toast.error(getErrorMessage(err, 'Failed to download file'));
  }
}

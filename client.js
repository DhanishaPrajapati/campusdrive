import axios from 'axios';
import { extractFilenameFromDisposition, triggerBlobDownload } from '../utils/format';

export const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const TOKEN_KEY = 'campusdrive_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
});

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const code = error.response?.data?.code;
    if (status === 401 && ['TOKEN_EXPIRED', 'TOKEN_INVALID', 'USER_INACTIVE'].includes(code)) {
      setStoredToken(null);
      window.dispatchEvent(new CustomEvent('campusdrive:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  return err?.response?.data?.message || err?.message || fallback;
}

export async function downloadAuthenticatedFile(url, fallbackFilename) {
  const res = await api.get(url, { responseType: 'blob' });
  const filename = extractFilenameFromDisposition(
    res.headers['content-disposition'],
    fallbackFilename
  );
  triggerBlobDownload(res.data, filename);
}

export async function fetchAuthenticatedBlobUrl(url) {
  const res = await api.get(url, { responseType: 'blob' });
  const contentType = res.headers['content-type'] || 'application/octet-stream';
  const blob = new Blob([res.data], { type: contentType });
  return { blobUrl: URL.createObjectURL(blob), blob, contentType };
}

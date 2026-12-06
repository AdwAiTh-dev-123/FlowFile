import axios from 'axios';

export const TOKEN_KEY = 'flowfile_token';
export const ACCOUNTS_KEY = 'flowfile_accounts';

const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export const api = axios.create({
  baseURL: `${API_ORIGIN}/api`,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function buildFileUrl(fileId, mode = 'download', folderPassword = '') {
  const token = localStorage.getItem(TOKEN_KEY);
  const params = new URLSearchParams();
  if (token) params.set('token', token);
  if (folderPassword) params.set('password', folderPassword);
  const qs = params.toString();
  return `${API_ORIGIN}/api/files/${fileId}/${mode}${qs ? `?${qs}` : ''}`;
}

export function buildFolderZipUrl(shortId, folderPassword = '') {
  const token = localStorage.getItem(TOKEN_KEY);
  const params = new URLSearchParams();
  if (token) params.set('token', token);
  if (folderPassword) params.set('password', folderPassword);
  const qs = params.toString();
  return `${API_ORIGIN}/api/folders/${shortId}/download${qs ? `?${qs}` : ''}`;
}

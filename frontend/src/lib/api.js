export const TOKEN_KEY = 'panambas_token';
export const USER_KEY = 'panambas_user';

// Frontend dan API dapat berada pada origin berbeda (mis. dua project Vercel).
// VITE_API_URL adalah nama kanonik; VITE_API_BASE_URL tetap didukung agar
// konfigurasi lama/local tidak perlu diubah. Nilai kosong berarti satu origin.
const rawBase = String(import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || '')
  .trim()
  .replace(/\/+$/, '');
export const API_BASE_URL = rawBase;

/** Ubah referensi gambar relatif (/uploads/...) menjadi URL yang dapat dimuat. */
export function assetUrl(value) {
  const url = String(value || '').trim();
  if (!url) return '';
  if (/^(https?:)?\/\//i.test(url) || url.startsWith('data:') || url.startsWith('blob:')) return url;
  if (url.startsWith('/') && API_BASE_URL) return `${API_BASE_URL}${url}`;
  return url;
}

/** Avatar privat hanya tersedia lewat endpoint aplikasi yang memeriksa auth. */
export function isAvatarProxy(value) {
  return /^\/api\/uploads\/avatar(?:\/|$)/.test(String(value || '').trim());
}

/** Ambil avatar privat sebagai Blob dengan bearer token, lalu ubah jadi object URL. */
export async function fetchAvatarBlob(path) {
  const token = localStorage.getItem(TOKEN_KEY);
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    credentials: 'omit',
  });
  if (!response.ok) throw new Error('Avatar tidak tersedia.');
  return response.blob();
}

export async function apiRequest(path, { method = 'GET', body, headers = {}, isForm = false } = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  const options = {
    method,
    headers: {
      ...(isForm ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  };
  if (body !== undefined) {
    options.body = isForm ? body : JSON.stringify(body);
  }

  const response = await fetch(`${API_BASE_URL}/api${path}`, options);
  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: 'Respons server tidak valid.' };
  }
  if (!response.ok) {
    const publicPaths = ['/auth/login', '/auth/forgot-password', '/auth/verify-otp', '/auth/reset-password'];
    if (response.status === 401 && !publicPaths.some((item) => path.startsWith(item))) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login';
      }
    }
    const error = new Error(data.message || 'Terjadi kesalahan.');
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

export const api = {
  get: (path) => apiRequest(path),
  post: (path, body) => apiRequest(path, { method: 'POST', body }),
  put: (path, body) => apiRequest(path, { method: 'PUT', body }),
  del: (path) => apiRequest(path, { method: 'DELETE' }),
  upload: (file) => {
    const form = new FormData();
    form.append('image', file);
    return apiRequest('/uploads', { method: 'POST', body: form, isForm: true });
  },
  uploadAvatar: (file) => {
    const form = new FormData();
    form.append('image', file);
    return apiRequest('/uploads/avatar', { method: 'POST', body: form, isForm: true });
  },
  deleteAvatar: () => apiRequest('/uploads/avatar', { method: 'DELETE' }),
  forgotPassword: (email) => apiRequest('/auth/forgot-password', { method: 'POST', body: { email } }),
  verifyOtp: (email, otp) => apiRequest('/auth/verify-otp', { method: 'POST', body: { email, otp } }),
  resetPassword: (payload) => apiRequest('/auth/reset-password', { method: 'POST', body: payload }),
};

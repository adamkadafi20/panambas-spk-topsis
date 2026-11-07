export const TOKEN_KEY = 'panambas_token';
export const USER_KEY = 'panambas_user';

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

  const response = await fetch(`/api${path}`, options);
  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: 'Respons server tidak valid.' };
  }
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth/login')) {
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
};

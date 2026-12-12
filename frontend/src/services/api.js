import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'https://placementpro-m9vp.onrender.com/api',
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('placementpro_token');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config;
    const url = request?.url || '';
    const isAuthRequest = /\/auth\/(login|register-student|register-recruiter|refresh-token)/.test(url);

    if (error.response?.status === 401 && request && !request._retry && !isAuthRequest) {
      const refreshToken = localStorage.getItem('placementpro_refresh_token');
      if (refreshToken) {
        request._retry = true;
        try {
          const response = await axios.post(`${api.defaults.baseURL}/auth/refresh-token`, { token: refreshToken });
          const { accessToken, refreshToken: nextRefreshToken } = response.data.data;
          localStorage.setItem('placementpro_token', accessToken);
          if (nextRefreshToken) localStorage.setItem('placementpro_refresh_token', nextRefreshToken);
          window.dispatchEvent(new CustomEvent('placementpro:token-refreshed', { detail: { accessToken } }));
          request.headers = request.headers || {};
          request.headers.Authorization = `Bearer ${accessToken}`;
          return api(request);
        } catch {
          // Invalid or expired refresh token: clear the session below.
        }
      }

      localStorage.removeItem('placementpro_token');
      localStorage.removeItem('placementpro_refresh_token');
      localStorage.removeItem('placementpro_user');
      if (!window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/register')) {
        window.location.href = '/login?expired=true';
      }
    }
    return Promise.reject(error);
  }
);

export default api;

export async function downloadApiFile(url, fallbackFilename) {
  const response = await api.get(url, { responseType: 'blob' });
  const disposition = response.headers['content-disposition'] || '';
  const match = disposition.match(/filename\*?=(?:UTF-8''|"?)([^";]+)/i);
  const filename = (match?.[1] || fallbackFilename).replace(/[\\/:*?"<>|]/g, '_');
  const objectUrl = window.URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);
}

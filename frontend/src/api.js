const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
function buildUrl(path) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return API_BASE ? `${API_BASE}${normalizedPath}` : normalizedPath;
}

const TOKEN_KEY = 'farm_admin_token';

export function getAdminToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setAdminToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(path, options = {}) {
  const token = getAdminToken();
  const res = await fetch(buildUrl(path), {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.error || `HTTP ${res.status}`);
  }
  return data;
}

export const api = {
  health: () => request('/api/health'),
  registerAdmin: (payload) =>
    request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  logoutAdmin: () => request('/api/auth/logout', { method: 'POST' }).catch(() => {}),
  loginAdmin: (payload) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  getMe: () => request('/api/auth/me'),
  getAuditLogs: () => request('/api/auth/logs'),

  getFarms: () => request('/api/farms'),
  createFarm: (payload) => request('/api/farms', { method: 'POST', body: JSON.stringify(payload) }),
  updateFarm: (id, payload) => request(`/api/farms/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteFarm: (id) => request(`/api/farms/${id}`, { method: 'DELETE' }),

  getPlots: () => request('/api/plots'),
  createPlot: (payload) => request('/api/plots', { method: 'POST', body: JSON.stringify(payload) }),
  updatePlot: (id, payload) => request(`/api/plots/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deletePlot: (id) => request(`/api/plots/${id}`, { method: 'DELETE' }),

  getCrops: () => request('/api/crops'),
  createCrop: (payload) => request('/api/crops', { method: 'POST', body: JSON.stringify(payload) }),
  updateCrop: (id, payload) => request(`/api/crops/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteCrop: (id) => request(`/api/crops/${id}`, { method: 'DELETE' }),

  getInputs: () => request('/api/inputs'),
  createInput: (payload) => request('/api/inputs', { method: 'POST', body: JSON.stringify(payload) }),
  updateInput: (id, payload) => request(`/api/inputs/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteInput: (id) => request(`/api/inputs/${id}`, { method: 'DELETE' }),

  getActivities: () => request('/api/activities'),
  createActivity: (payload) => request('/api/activities', { method: 'POST', body: JSON.stringify(payload) }),
  updateActivity: (id, payload) => request(`/api/activities/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteActivity: (id) => request(`/api/activities/${id}`, { method: 'DELETE' }),
};

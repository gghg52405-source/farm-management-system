async function request(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || data.error || `HTTP ${res.status}`);
  }
  return data;
}

export const api = {
  health: () => request('/api/health'),
  getFarms: () => request('/api/farms'),
  getPlots: () => request('/api/plots'),
  getCrops: () => request('/api/crops'),
  getInputs: () => request('/api/inputs'),
  getActivities: () => request('/api/activities'),
  createActivity: (payload) =>
    request('/api/activities', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

import { apiFetch } from './http.js';

async function request(path, options = {}) {
  const response = await apiFetch(path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.details?.join('; ') || data.error || 'Request failed');
  return data;
}

export const api = {
  accessInfo: () => request('/access'),
  verifyAccess: (code) => request('/access/verify', { headers: { 'X-Access-Code': code } }),
  questions: () => request('/questions'),
  assignments: (signal) => request('/assignments', { signal }),
  sendQuestions: (data) => request('/assignments', { method: 'POST', body: JSON.stringify(data) }),
  candidateQuestions: (email, signal) =>
    request(`/assignments/current?email=${encodeURIComponent(email)}`, { signal }),
  reports: (signal) => request('/reports', { signal }),
  report: (id) => request(`/sessions/${id}/report`),
  createSession: (candidate) =>
    request('/sessions', { method: 'POST', body: JSON.stringify(candidate) }),
  startSession: (session, startedAt) =>
    request(`/sessions/${session.id}/start`, {
      method: 'POST',
      token: session.writeToken,
      body: JSON.stringify({ startedAt }),
    }),
  publishReport: (session, data) =>
    request(`/sessions/${session.id}/report`, {
      method: 'POST',
      token: session.writeToken,
      body: JSON.stringify(data),
    }),
  submit: (session, data) =>
    request(`/sessions/${session.id}/submissions`, {
      method: 'POST',
      token: session.writeToken,
      body: JSON.stringify(data),
    }),
};

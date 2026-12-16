// Public endpoint configuration; access codes are entered by the user at runtime.
const apiBase = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
const accessKey = 'aegisproctor-access-code';
export const apiUrl = (path) => `${apiBase}${path}`;
export const rememberAccessCode = (code) => sessionStorage.setItem(accessKey, code);
export const accessHeaders = () => {
  const code = sessionStorage.getItem(accessKey);
  return code ? { 'X-Access-Code': code } : {};
};

export async function apiFetch(path, { token, ...options } = {}) {
  return fetch(apiUrl(path), {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...accessHeaders(),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
}

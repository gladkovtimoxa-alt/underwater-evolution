/**
 * API-клиент фронтенда.
 * База URL берётся из VITE_API_BASE_URL (frontend/.env), по умолчанию localhost:8080.
 * Никаких захардкоженных http://localhost:8080 в компонентах — только через сюда.
 */

const BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    throw new ApiError(`Сеть недоступна: ${err.message}`, 0);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* пустое тело */
  }

  if (!res.ok) {
    throw new ApiError(data?.error || `HTTP ${res.status}`, res.status, data?.details);
  }
  return data;
}

export const api = {
  get: (path, opts) => request(path, opts),
  post: (path, body, opts) => request(path, { ...opts, method: 'POST', body: body ?? {} }),
};

export default api;

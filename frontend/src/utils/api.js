/**
 * API-клиент фронтенда.
 * База URL берётся из VITE_API_BASE_URL (frontend/.env):
 *  - "http://localhost:8080" — dev (vite :5173 → backend :8080)
 *  - "" (пустая строка)      — same-origin (production: backend раздаёт и API, и фронт)
 *  - переменная отсутствует   — fallback на localhost:8080
 * Никаких захардкоженных адресов в компонентах — только через сюда.
 */

const raw = import.meta.env.VITE_API_BASE_URL;
const BASE = raw === undefined ? 'http://localhost:8080' : String(raw).replace(/\/+$/, '');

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

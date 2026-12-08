/**
 * Валидация TON-адресов.
 * Принимаем raw-формат `<workchain>:<64 hex>` и user-friendly base64url (48 символов).
 */

const RAW_ADDRESS_RE = /^(?:0|-1):[0-9a-fA-F]{64}$/;
const USER_FRIENDLY_RE = /^[A-Za-z0-9_-]{48}$/;

export function isValidTonAddress(value) {
  if (typeof value !== 'string') return false;
  const v = value.trim();
  return RAW_ADDRESS_RE.test(v) || USER_FRIENDLY_RE.test(v);
}

/** Нормализация: пробелы по краям убираем, регистр hex сохраняем как есть. */
export function normalizeAddress(value) {
  return typeof value === 'string' ? value.trim() : '';
}

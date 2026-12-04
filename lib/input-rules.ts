// Strict input rules shared by the patient form (typing + submit) and the
// server (validation), so both always agree.

/**
 * Philippine contact numbers, mobile or landline (after removing spaces,
 * dashes and brackets):
 *   mobile    09XXXXXXXXX
 *   landline  area code + number, e.g. 0331234567 or 0281234567
 * Each may also be written with +63 / 63 instead of the leading 0.
 */
const PH_MOBILE = /^09\d{9}$/;
const PH_LANDLINE = /^0[2-8]\d{7,9}$/;

/** While typing: keep only digits (and a single leading +), capped in length. */
export function sanitizePhone(raw: string): string {
  const plus = raw.trimStart().startsWith("+");
  const digits = raw.replace(/\D/g, "");
  const value = plus ? `+${digits}` : digits;

  return value.slice(0, plus ? 13 : 11);
}

/** Returns the canonical local form (09XXXXXXXXX / 0AAXXXXXXX) or null. */
export function normalizePhContact(raw: string): string | null {
  let compact = raw.replace(/[\s()-]/g, "");

  if (compact.startsWith("+63")) compact = `0${compact.slice(3)}`;
  else if (compact.startsWith("63")) compact = `0${compact.slice(2)}`;

  if (!/^\d+$/.test(compact)) return null;

  return PH_MOBILE.test(compact) || PH_LANDLINE.test(compact) ? compact : null;
}

/** Digits only, capped. For ages and similar whole numbers. */
export function sanitizeDigits(raw: string, max: number): string {
  return raw.replace(/\D/g, "").slice(0, max);
}

/** PhilHealth PIN: 12 digits, displayed as 12-345678901-2. */
export function formatPhilhealth(raw: string): string {
  const d = raw.replace(/\D/g, "").slice(0, 12);

  if (d.length <= 2) return d;
  if (d.length <= 11) return `${d.slice(0, 2)}-${d.slice(2)}`;

  return `${d.slice(0, 2)}-${d.slice(2, 11)}-${d.slice(11)}`;
}

export function isValidPhilhealth(raw: string): boolean {
  return /^\d{12}$/.test(raw.replace(/\D/g, ""));
}

/** HMO member numbers: letters, digits, dash, slash and spaces only. */
export function sanitizeMemberNumber(raw: string): string {
  return raw.replace(/[^A-Za-z0-9\-/ ]/g, "").slice(0, 40);
}

export function isValidMemberNumber(raw: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9\-/ ]{3,39}$/.test(raw.trim());
}

export const MAX_AGE = 120;

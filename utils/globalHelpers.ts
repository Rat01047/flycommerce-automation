/**
 * Global helpers — role-agnostic PURE functions shared across features.
 *
 * Keep these tiny and obviously named. Data/pure helpers live here; page-interaction
 * helpers (click/fill/wait/assert) live on BasePage (utils/base.ts) — don't mix them (§13).
 */

/** '৳190.00' → 190 — strip any currency symbol/locale and parse the number. */
export const parsePrice = (text: string): number => Number(text.replace(/[^0-9.]/g, ''));

/** Today as an ISO date string, e.g. '2026-06-25'. */
export const todayISO = (): string => new Date().toISOString().slice(0, 10);

/** 'Wild West Store' → 'wild-west-store'. */
export const slugify = (s: string): string =>
  s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Small retry wrapper for flaky async steps. */
export const retry = async <T>(fn: () => Promise<T>, times = 2): Promise<T> => {
  let lastError: unknown;
  for (let attempt = 0; attempt <= times; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
};

/** Keep SDK/provider diagnostics in the console, with actionable text in the UI. */
export function userFacingError(error: unknown, fallback = 'That action could not be completed. Please retry.'): string {
  console.warn('[DevMentor] Action failed:', error);
  const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  if (/permission-denied|unauthenticated|auth\/|insufficient permissions|access denied/i.test(`${code} ${message}`)) {
    return 'DevMentor couldn’t access this data. Please retry or sign out and sign in again. If it continues, check the project’s Firebase access rules.';
  }
  if (/unavailable|network|offline|failed to fetch/i.test(`${code} ${message}`)) {
    return 'DevMentor couldn’t connect. Check your connection and retry; your saved work is still available.';
  }
  if (/resource-exhausted|quota|429/i.test(`${code} ${message}`)) return 'The service is busy. Please wait a moment and retry.';
  if (/^(Mentor AI returned an incomplete feature plan|Feature planning needs live Mentor AI)/.test(message)) return message;
  return fallback;
}

// Tavoworkbench is the public canonical hostname. The original
// devblueprint Hosting site stays available for existing links and drafts.
export const currentProductionSite = 'https://tavoworkbench.web.app/';

export function publishedSite(value) {
  if (!value || value === 'preview') return undefined;
  // Copy-pasting the URL into the Actions variable can smuggle in
  // invisible characters (narrow no-break space, word joiner, zero-width
  // marks) that percent-encode into canonical/sitemap/robots URLs.
  const cleaned = value.replace(/[\u00A0\u200B-\u200D\u202F\u2060\uFEFF]/g, '').trim();
  const url = new URL(cleaned);
  if (url.protocol !== 'https:' || url.username || url.password || url.hash || url.search) {
    throw new Error('HEY_TAVO_PUBLIC_SITE_URL must be an HTTPS site URL without credentials, query or fragment.');
  }
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url;
}

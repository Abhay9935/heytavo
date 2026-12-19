// Tavoworkbench is the public canonical hostname. The original
// devblueprint Hosting site stays available for existing links and drafts.
export const currentProductionSite = 'https://tavoworkbench.web.app/';

export function publishedSite(value) {
  if (!value || value === 'preview') return undefined;
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.hash || url.search) {
    throw new Error('HEY_TAVO_PUBLIC_SITE_URL must be an HTTPS site URL without credentials, query or fragment.');
  }
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url;
}

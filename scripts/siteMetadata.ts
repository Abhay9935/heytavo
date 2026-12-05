import type { Plugin } from 'vite';
import { currentProductionSite, publishedSite } from './productionSite.mjs';

export function siteMetadata(): Plugin {
  const configuredSite = process.env.HEY_TAVO_PUBLIC_SITE_URL ?? currentProductionSite;
  const site = publishedSite(configuredSite);
  const absolute = (path: string) => new URL(path, site).href;
  const description = 'Turn ideas into software blueprints and build with guidance for development, testing, security, and deployment.';
  return {
    name: 'heytavo-site-metadata',
    apply: 'build',
    transformIndexHtml() {
      if (!site) return [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex, nofollow' } }];
      const socialImage = absolute('brand/heytavo-social.jpg');
      return [
        { tag: 'link', attrs: { rel: 'canonical', href: site.href } },
        { tag: 'meta', attrs: { property: 'og:url', content: site.href } },
        { tag: 'meta', attrs: { property: 'og:image', content: socialImage } },
        { tag: 'meta', attrs: { property: 'og:image:alt', content: 'HeyTavo cobalt T logo and wordmark' } },
        { tag: 'meta', attrs: { name: 'twitter:image', content: socialImage } },
        {
          tag: 'script', attrs: { type: 'application/ld+json' },
          children: JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebApplication', name: 'HeyTavo', url: site.href, description, applicationCategory: 'DeveloperApplication', operatingSystem: 'Web' }).replace(/</g, '\\u003c'),
        },
      ];
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: site ? `User-agent: *\nAllow: /\nSitemap: ${absolute('sitemap.xml')}\n` : 'User-agent: *\nDisallow: /\n' });
      if (site) this.emitFile({
        type: 'asset', fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${site.href.replace(/&/g, '&amp;')}</loc></url></urlset>\n`,
      });
    },
  };
}

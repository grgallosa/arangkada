import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DEFAULT_SITE_URL = 'https://grgallosa.github.io/arangkada/';

function normalizeSiteUrl(raw) {
  const value = (raw || '').trim() || DEFAULT_SITE_URL;
  return value.endsWith('/') ? value : `${value}/`;
}

function seoAndPreloadPlugin() {
  let outDir = 'dist';
  const vercelUrl = (process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || '').trim();
  const configuredSiteUrl = (process.env.SITE_URL || '').trim() || (vercelUrl ? `https://${vercelUrl}/` : '');
  const siteUrl = normalizeSiteUrl(configuredSiteUrl);

  return {
    name: 'lto-seo-and-preload',
    configResolved(cfg) { outDir = path.resolve(cfg.root, cfg.build.outDir); },
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        let out = html.replaceAll('__SITE_URL__', siteUrl);
        if (ctx.bundle) {
          const fontFile = Object.keys(ctx.bundle).find((k) => k.endsWith('.woff2') && k.includes('inter-latin'));
          if (fontFile) {
            const tag = `    <link rel="preload" as="font" type="font/woff2" href="./${fontFile}" crossorigin />\n`;
            out = out.replace('  </head>', `${tag}  </head>`);
          }
        }
        return out;
      },
    },
    closeBundle() {
      const sitemap = configuredSiteUrl
        ? `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${siteUrl}</loc>\n    <changefreq>monthly</changefreq>\n    <priority>1.0</priority>\n  </url>\n</urlset>\n`
        : `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>\n`;
      fs.writeFileSync(path.join(outDir, 'sitemap.xml'), sitemap);

      const robotsPath = path.join(outDir, 'robots.txt');
      if (fs.existsSync(robotsPath) && configuredSiteUrl) {
        const robots = fs.readFileSync(robotsPath, 'utf8').trimEnd();
        fs.writeFileSync(robotsPath, `${robots}\n\nSitemap: ${siteUrl}sitemap.xml\n`);
      }
    },
  };
}

// Cache the app shell for offline launch; question data is cached at runtime.
function serviceWorkerPlugin() {
  let outDir = 'dist';
  return {
    name: 'lto-service-worker',
    apply: 'build',
    enforce: 'post',
    configResolved(cfg) { outDir = path.resolve(cfg.root, cfg.build.outDir); },
    closeBundle() {
      const files = [];
      const walk = (dir) => {
        for (const name of fs.readdirSync(dir)) {
          const full = path.join(dir, name);
          if (fs.statSync(full).isDirectory()) walk(full);
          else files.push(path.relative(outDir, full).split(path.sep).join('/'));
        }
      };
      walk(outDir);
      const precache = files.filter((f) => !f.startsWith('data/') && f !== 'sw.js' && !f.endsWith('.map'));
      const hash = crypto.createHash('sha1');
      for (const f of precache) hash.update(f).update(fs.readFileSync(path.join(outDir, f)));
      const tpl = fs.readFileSync(path.resolve('src/service-worker.template.js'), 'utf8');
      hash.update(tpl);
      const out = tpl
        .replace('__VERSION__', hash.digest('hex').slice(0, 10))
        .replace('__PRECACHE__', JSON.stringify(['./', ...precache]));
      fs.writeFileSync(path.join(outDir, 'sw.js'), out);
    },
  };
}

export default defineConfig({
  base: './', // relative URLs so it works from any sub-path (GitHub Pages etc.)
  plugins: [react(), seoAndPreloadPlugin(), serviceWorkerPlugin()],
});

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Cache the app shell for offline launch. Question data is always fetched online.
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
  plugins: [react(), serviceWorkerPlugin()],
});

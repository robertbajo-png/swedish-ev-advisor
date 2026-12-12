import { defineConfig, normalizePath, resolveConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { publicImagePresentation } from './scripts/runtime_image_presentation.mjs';
import { legacyAdvisorRedirect } from './src/advisor-redirect.js';

function redirectLegacyAdvisor(request, response, next) {
  const url = new URL(request.url, 'http://localhost');
  const target = legacyAdvisorRedirect(url.pathname, url.search);
  if (!target || !['GET', 'HEAD'].includes(request.method)) return next();
  response.writeHead(301, { Location: target }).end();
}

const basePath = process.env.VITE_APP_BASE_PATH || '/';
const responsiveImages = normalizePath(fileURLToPath(new URL('./src/image-variants.json', import.meta.url)));
const imageRights = normalizePath(fileURLToPath(new URL('./src/image-rights.json', import.meta.url)));
const imagePresentation = normalizePath(fileURLToPath(new URL('./src/image-presentation.json', import.meta.url)));
const newsArt = normalizePath(fileURLToPath(new URL('./src/news-illustrations.json', import.meta.url)));

export default defineConfig(async () => {
  // Extend the installed Vite defaults; do not replace its built-in secret rules.
  const defaults = await resolveConfig({ configFile: false, envFile: false }, 'serve');
  const privateData = normalizePath(fileURLToPath(new URL('./data', import.meta.url)));
  return {
    define: { 'import.meta.env.VITE_DESIGN': JSON.stringify(process.env.VITE_DESIGN === 'classic' ? 'classic' : 'studio') },
    base: basePath.endsWith('/') ? basePath : `${basePath}/`,
    plugins: [react(), {
      name: 'reviewed-news-art',
      // Only the browser can read the embedded manifest. A bundled SSR
      // renderer needs the actual JSON when generating article markup.
      apply: (config, env) => env.command === 'build' && !config.build?.ssr,
      load(id) {
        if (normalizePath(id) === newsArt) return '{}';
      },
      async transformIndexHtml() {
        const art = JSON.parse(await readFile(newsArt, 'utf8'));
        const entries = Object.fromEntries(Object.entries(art).map(([slug, {key,sha256,...item}]) => [slug,item]));
        return [{tag:'script',attrs:{id:'news-art',type:'application/json'},injectTo:'head',
          children:JSON.stringify(entries).replaceAll('<','\\u003c')}];
      },
    }, {
      name: 'exact-image-presentation',
      async load(id) {
        if (normalizePath(id) !== imagePresentation) return null;
        this.addWatchFile(responsiveImages);
        const presentation = JSON.parse(await readFile(imagePresentation, 'utf8'));
        const responsive = JSON.parse(await readFile(responsiveImages, 'utf8'));
        return JSON.stringify(publicImagePresentation(presentation, responsive));
      },
    }, {
      name: 'public-image-manifests',
      apply: 'build',
      async load(id) {
        const source = normalizePath(id);
        if (source === imageRights) {
          const registry = JSON.parse(await readFile(imageRights, 'utf8'));
          // Production UI needs the attribution fields. Audits use the complete source file.
          const assets = registry.assets.map(({ asset_url, author, changes, credit, license_id, license_url, source_url, title, model_image_notice, full_frame }) =>
            ({ asset_url, changes, credit: credit || author, license_id, license_url, source_url, title, model_image_notice, full_frame }));
          return JSON.stringify({ assets });
        }
        if (source !== responsiveImages) return null;
        const registry = JSON.parse(await readFile(responsiveImages, 'utf8'));
        // Derivative digests are checked before release, not by the browser.
        return JSON.stringify(Object.fromEntries(Object.entries(registry).map(([url, image]) => [
          url, { width: image.width, height: image.height, variants: image.variants.map(({ url, width }) => ({ url, width })) },
        ])));
      },
    }, {
      name: 'canonical-static-preview',
      configureServer(server) {
        server.middlewares.use(redirectLegacyAdvisor);
      },
      configurePreviewServer(server) {
        server.middlewares.use(redirectLegacyAdvisor);
        server.middlewares.use((request, response, next) => {
          const url = new URL(request.url, 'http://localhost');
          // Match Pages' directory indexes, not Vite's generic SPA root fallback.
          if (/^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\/?$/.test(url.pathname)) {
            const index = path.join(server.config.build.outDir, url.pathname, 'index.html');
            if (existsSync(index)) request.url = url.pathname.replace(/\/$/, '') + '/index.html' + url.search;
          }
          next();
        });
      },
    }],
    server: {
      fs: { deny: [...defaults.server.fs.deny, `${privateData}/**`, '**/.dev.vars*', '**/.wrangler/**'] },
      watch: { ignored: [`${privateData}/**`, '**/.wrangler/**'] },
    },
  };
});

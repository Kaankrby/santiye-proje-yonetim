import fs from 'node:fs';
import path from 'node:path';

import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/postcss';
import { defineConfig, loadEnv, type Plugin } from 'vite';

import {
  applyWhiteLabelToHtml,
  applyWhiteLabelToManifestJson,
  resolveWhiteLabelMetadata,
  type WhiteLabelMetadata,
} from './lib/white-label-meta.ts';

function whiteLabelBrandingPlugin(meta: WhiteLabelMetadata): Plugin {
  let outDir = 'dist-hostinger';

  return {
    name: 'santiye-white-label-branding',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    transformIndexHtml(html) {
      return applyWhiteLabelToHtml(html, meta);
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url && req.url.split('?')[0].endsWith('/manifest.webmanifest')) {
          const sourcePath = path.resolve(
            import.meta.dirname,
            'public/manifest.webmanifest',
          );
          if (fs.existsSync(sourcePath)) {
            const raw = fs.readFileSync(sourcePath, 'utf-8');
            res.setHeader('Content-Type', 'application/manifest+json');
            res.end(applyWhiteLabelToManifestJson(raw, meta));
            return;
          }
        }
        next();
      });
    },
    writeBundle() {
      const manifestPath = path.resolve(
        import.meta.dirname,
        outDir,
        'manifest.webmanifest',
      );
      if (fs.existsSync(manifestPath)) {
        const raw = fs.readFileSync(manifestPath, 'utf-8');
        fs.writeFileSync(
          manifestPath,
          applyWhiteLabelToManifestJson(raw, meta),
          'utf-8',
        );
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const fileEnv = loadEnv(mode, import.meta.dirname, 'VITE_');
  const mergedEnv = {
    VITE_BASE_PATH: process.env.VITE_BASE_PATH || fileEnv.VITE_BASE_PATH,
    VITE_APP_NAME: process.env.VITE_APP_NAME || fileEnv.VITE_APP_NAME,
    VITE_APP_SHORT_NAME:
      process.env.VITE_APP_SHORT_NAME || fileEnv.VITE_APP_SHORT_NAME,
    VITE_PROJECT_NAME:
      process.env.VITE_PROJECT_NAME || fileEnv.VITE_PROJECT_NAME,
  };
  const whiteLabelMeta = resolveWhiteLabelMetadata(mergedEnv);

  return {
    base: mergedEnv.VITE_BASE_PATH || '/',
    plugins: [react(), whiteLabelBrandingPlugin(whiteLabelMeta)],
    css: { postcss: { plugins: [tailwindcss()] } },
    resolve: { alias: { '@': path.resolve(import.meta.dirname) } },
    build: {
      outDir: 'dist-hostinger',
      emptyOutDir: true,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'vendor-supabase', test: /node_modules\/@supabase/ },
              { name: 'vendor-icons', test: /node_modules\/lucide-react/ },
              { name: 'vendor-xlsx', test: /node_modules\/xlsx/ },
              {
                name: 'vendor-react',
                test: /node_modules\/(react|react-dom|scheduler)\//,
              },
            ],
          },
        },
      },
    },
  };
});

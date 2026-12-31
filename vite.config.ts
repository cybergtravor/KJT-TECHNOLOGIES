import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite';

/**
 * Local development only: serves the Vercel functions in /api through the
 * Vite dev server so forms such as the newsletter work with `npm run dev`.
 * In production, Vercel runs the same files as serverless functions.
 */
function vercelApiDevPlugin(): Plugin {
  return {
    name: 'kjt-vercel-api-dev',
    apply: 'serve',
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url || '/', 'http://localhost');
        // Same rewrite as vercel.json: /sitemap.xml is served by api/sitemap.ts.
        if (url.pathname === '/sitemap.xml') url.pathname = '/api/sitemap';
        const match = url.pathname.match(/^\/api\/([a-z0-9-]+)\/?$/);
        if (!match) return next();

        try {
          const mod = await server.ssrLoadModule(`/api/${match[1]}.ts`);
          const chunks: Buffer[] = [];
          for await (const chunk of req) chunks.push(chunk as Buffer);
          const raw = Buffer.concat(chunks).toString('utf8');
          let body: unknown = raw;
          try {
            body = raw ? JSON.parse(raw) : undefined;
          } catch {
            /* leave as string */
          }

          const apiReq = {
            method: req.method,
            headers: req.headers,
            body,
            query: Object.fromEntries(url.searchParams.entries()),
            url: req.url,
          };
          const apiRes = {
            status(code: number) {
              res.statusCode = code;
              return apiRes;
            },
            setHeader(name: string, value: string) {
              res.setHeader(name, value);
            },
            json(payload: unknown) {
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify(payload));
            },
            send(body: string) {
              res.end(body);
            },
            end(body?: string) {
              res.end(body);
            },
          };
          await mod.default(apiReq, apiRes);
        } catch (err) {
          if ((err as Error)?.message?.includes('Failed to load url')) return next();
          server.config.logger.error(`[api] ${(err as Error)?.stack || err}`);
          res.statusCode = 500;
          res.end(JSON.stringify({ success: false, error: 'Internal error' }));
        }
      });
    },
  };
}

/** The canonical site address: SITE_URL or VITE_SITE_URL (https only), else the current live address. */
const DEFAULT_SITE_URL = 'https://kjt-technologies.vercel.app';
function resolveSiteUrl(): string {
  const raw = process.env.VITE_SITE_URL || process.env.SITE_URL || '';
  return (/^https:\/\/[^\s/]+/.test(raw) ? raw : DEFAULT_SITE_URL).replace(/\/+$/, '');
}

/**
 * Keeps the site address in ONE place. index.html is written with the
 * placeholder %SITE_URL%, replaced here, and robots.txt is generated at build
 * time, so connecting a custom domain only means changing VITE_SITE_URL and
 * SITE_URL in Vercel and redeploying.
 */
function siteUrlPlugin(): Plugin {
  return {
    name: 'kjt-site-url',
    transformIndexHtml(html) {
      return html.replaceAll('%SITE_URL%', resolveSiteUrl());
    },
    // Unknown URLs get a real HTTP 404 (vercel.json rewrites only known routes);
    // 404.html is the app itself, so visitors still see the "Page not found" screen.
    writeBundle(options, bundle) {
      const html = bundle['index.html'];
      if (html && html.type === 'asset' && options.dir) {
        fs.writeFileSync(path.join(options.dir, '404.html'), html.source);
      }
    },
    generateBundle() {
      const site = resolveSiteUrl();
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: [
          '# Generated at build time by vite.config.ts (siteUrlPlugin).',
          'User-agent: *',
          'Allow: /',
          '',
          '# Staff area, API endpoints, previews and private document links',
          'Disallow: /admin',
          'Disallow: /api/',
          'Disallow: /d/',
          'Disallow: /newsletter/unsubscribe',
          'Disallow: /*?*preview=*',
          'Disallow: /*?*draft=*',
          '',
          `Sitemap: ${site}/sitemap.xml`,
          '',
        ].join('\n'),
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Make server-only variables from .env.local (e.g. SUPABASE_SERVICE_ROLE_KEY)
  // available to the /api functions during local development. They are NOT
  // exposed to browser code — only VITE_* variables are.
  const env = loadEnv(mode, process.cwd(), '');
  for (const [key, value] of Object.entries(env)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }

  return {
    plugins: [react(), tailwindcss(), vercelApiDevPlugin(), siteUrlPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    build: {
      chunkSizeWarningLimit: 1600,
      rollupOptions: {
        output: {
          // Split vendor libraries into separate cacheable chunks
          manualChunks: {
            'vendor-react': ['react', 'react-dom', 'react-router-dom'],
            'vendor-motion': ['motion'],
            'vendor-icons': ['lucide-react', 'react-icons'],
            'vendor-supabase': ['@supabase/supabase-js'],
          },
        },
      },
    },
  };
});

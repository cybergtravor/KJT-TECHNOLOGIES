# Development guide

## Requirements

Node.js 20 or later, and npm.

## Run locally

```bash
npm install
```

```bash
npm run dev
```

The site is at http://localhost:3000. Copy `.env.example` to `.env.local` and fill in the
`VITE_*` values. `DEPLOYMENT_STATUS.md` lists every variable, what it is for and where
to find its value.

- **Never commit `.env*` files.**
- **Never prefix a secret with `VITE_`.** Anything with `VITE_` is published in the browser bundle.

The `api/` functions run under `vercel dev`, or behind any server that maps `/api/*` to
them. Without the server keys they answer `503`.

## Checks before committing

| Command | Purpose |
|---|---|
| `npm run lint` | Type check (`tsc --noEmit`) |
| `npm run build` | Production build into `dist/` |
| `npm run sitemap` | Regenerate `public/sitemap.xml` after adding a public route |
| `npm run test:db` | Database tests (local PostgreSQL) |
| `npm run test:api` | API tests |
| `npm run test:e2e` | End-to-end CMS workflows (Playwright) |

The tests use a **local** database and test accounts. Never point them at production.

## Conventions

- **Pages:** one per route, lazy-loaded in `App.tsx`. A new public route also goes in `scripts/generate-sitemap.mts`.
- **Styling:** Tailwind utilities with brand tokens from `src/index.css`.
  - Use navy, brand, accent and ink.
  - SKULORA uses its own `skulora-*` tokens.
  - Electric blue (`accent-400`) and SKULORA teal are never used as text on white. Use `skulora-teal-700` for teal text.
- **Motion:** add `reveal`, `tilt-card`, `magnetic` or `spotlight` classes. `src/lib/interactions.ts` drives them and switches them off under reduced motion.
- **Forms:** no simulated success.
  - Show success only when the server, or a configured fallback such as Web3Forms, confirms receipt.
  - Validate on both the client and the server.
- **Data:** never use fake data to hide a failed request. Show an error state instead.
- **Logos:** use the files in `public/images/branding/` and `public/images/products/skulora/` exactly as supplied.

## Updating SKULORA content

Edit `src/data/skulora.ts`. Change a module's `status` only after the feature has been
confirmed. See `SKULORA_FEATURE_VERIFICATION.md`. To regenerate the sharing image, run
`node scripts/render-skulora-og.cjs` (needs Playwright with Chromium).

## Deployment

Vercel builds every push. The live site follows `main`; other branches get preview URLs.

**Database migrations** are applied by hand in the Supabase SQL editor:
1. Take a backup first.
2. Apply the files in the order listed in `DATABASE_STRUCTURE.md`.
3. Only apply after the site owner has approved it.

Do not deploy or merge to `main` without the owner's go-ahead.

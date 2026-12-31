# System architecture

```
 Browser (React single-page app, built by Vite)
   │   public pages ── read published content ──▶ Supabase REST (anon key, RLS)
   │   /admin CMS  ── signed-in staff session ──▶ Supabase REST / Auth / Storage (RLS by role)
   │   forms ─────────────────────────────────▶ Vercel functions /api/*  ──▶ Supabase (service role)
   │                                                     └──▶ Resend (email), when configured
   └── PDFs are generated in the browser (@react-pdf/renderer)
```

## Front end — `src/`

| Folder | Purpose |
|---|---|
| `pages/` | One component per route. Public pages at the top level, CMS pages in `pages/admin/`. Most pages are lazy-loaded from `App.tsx` |
| `components/layout/` | Header (`Navbar`), `Footer`, `Layout` (scroll handling, interactions, back-to-top) |
| `components/home/` | Homepage sections, including `SkuloraShowcase` |
| `components/skulora/` | SKULORA brand helpers, illustrative interface previews, enquiry form |
| `components/effects/NetworkCanvas.tsx` | Animated network behind the homepage hero. A still frame under reduced motion; pauses when off screen |
| `components/admin/` | CMS shell (`AdminLayout`: grouped, collapsible, responsive sidebar) |
| `admin/` | CMS session and roles (`session.tsx`), plus data-access modules in `admin/lib/` |
| `documents/` | Document Centre: type catalogue, totals, PDF template (`pdf/DocumentPdf.tsx`) |
| `data/` | Static content: services, FAQs, SKULORA content (`skulora.ts`) |
| `lib/` | Shared helpers: CMS-overridable site content (`siteContent.tsx`), published products, interactions (reveal, tilt, magnetic buttons) |
| `config/` | Company details (`company.ts`), SEO defaults (`seo.ts`) |

**Routing** (`App.tsx`):
- Public pages sit under `Layout`. `/d/:token` is the public shared-document view.
- `/admin/*` is the CMS. Every CMS page is wrapped in a permission gate that shows an "access" notice when a role lacks a capability.
- `/products/skulora` is the SKULORA product page. `/solutions/skulora` and `/products` redirect to it and to `/solutions`.

**Content sources:**
- Website text and settings: `site_settings`, edited in CMS → Website content, with defaults in code.
- Solutions: the `products` table.
- Portfolio: `projects`.
- Articles: `articles`.
- SKULORA marketing copy: `src/data/skulora.ts`, kept in code because it is reviewed product copy.

## Server functions — `api/`

These are Vercel serverless functions. They use the Supabase **service-role key**, which
exists only on the server and never in `VITE_` variables. Each one validates its input,
rate-limits by IP, and returns honest errors. See `API_DOCUMENTATION.md`.

## Database — Supabase

PostgreSQL with Row Level Security on every table.
- **Public visitors** can read only published content.
- **CMS users** get access according to their role (`cms_role()`, `is_manager()`, `is_finance()` and similar).
- **Document numbers** are allocated on the server by `kjt_next_number()`.
- **Activity** is written to `activity_log` by triggers.

See `DATABASE_STRUCTURE.md`.

## Security model (summary)

- **Roles:** Super Administrator, Administrator, Content Manager, Finance Officer, Project Manager, Staff Member.
- **Enforcement:** the database enforces roles through RLS and checks inside functions. The interface only hides what a role cannot do, as a convenience.
- **Forms:** a honeypot field, an IP rate limit, and server-side validation against fixed option lists.
- **Shared documents:** reached by a random token through a `SECURITY DEFINER` function that returns only that one document. A share can be revoked or expire.
- **Secrets:** none in the front-end bundle. The anon key is public by design and limited by RLS.

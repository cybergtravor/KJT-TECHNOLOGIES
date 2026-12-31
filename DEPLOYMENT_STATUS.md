# KJT TECHNOLOGIES — Deployment Status and Environment Variable Inventory

Production URL: **https://kjt-technologies.vercel.app**
Vercel project: `kjt-technologies` (team *KJT TECHNOLOGIES*), framework Vite, Node 24.x
Supabase project: `KJT TECHNOLOGIES` (ref `qgtscyyydsbmzyyiftmj`, eu-central-1)

No custom domain is connected. Everything uses the Vercel address. When a
domain is bought later, change `VITE_SITE_URL` and `SITE_URL` in Vercel and
redeploy. No code change is needed.

## Environment variables

Values are never written here. "Prod" = Production, "Prev" = Preview.

| Variable | Used for | Required? | Runs in | Vercel targets | Status | Where to get the value |
|---|---|---|---|---|---|---|
| `VITE_SUPABASE_URL` | Browser connection to the database, login, storage | Required | Browser (public) | Prod, Prev | Set | Supabase → Project Settings → API → Project URL |
| `VITE_SUPABASE_ANON_KEY` | Public (anon) API key; access controlled by Row Level Security | Required | Browser (public) | Prod, Prev | Set | Supabase → Project Settings → API Keys → `anon` / publishable |
| `VITE_SITE_URL` | Canonical and Open Graph URLs, password-reset link target | Required | Browser (public) | Prod, Prev | Set to `https://kjt-technologies.vercel.app` | Your live site address |
| `VITE_WEB3FORMS_ACCESS_KEY` | Quotation and consultation confirmation forms | Required for those forms | Browser (public by design) | Prod, Prev | Set | web3forms.com dashboard |
| `SUPABASE_SERVICE_ROLE_KEY` | Server functions: newsletter subscribe/unsubscribe, contact enquiries, newsletter campaigns | **Required** | Server only (never `VITE_`) | Prod (and Prev if you want those forms on previews) | Set (Production, sensitive) | Supabase → Project Settings → API Keys → `service_role` secret (Reveal) |
| `SITE_URL` | Links inside newsletter emails (unsubscribe, logo) | Required | Server only | Prod, Prev | Set to `https://kjt-technologies.vercel.app` | Your live site address |
| `RESEND_API_KEY` | Sending newsletter welcome emails and campaigns | Optional | Server only | Prod | Set | resend.com → API Keys |
| `RESEND_SENDER_EMAIL` | "From" address for newsletter email | Optional until you own a domain | Server only | — | Not set (uses `onboarding@resend.dev`) | An address on a domain verified in Resend |
| `SUPABASE_URL` | Server-side override of the Supabase URL | Optional (falls back to `VITE_SUPABASE_URL`) | Server only | — | Not set (not needed) | — |
| `SUPABASE_ANON_KEY` | Server-side override of the anon key | Optional (falls back) | Server only | — | Not set (not needed) | — |
| `RESEND_API_URL` | Test-only override for the Resend API address | Never set in production | Server only | — | Not set (correct) | — |

Notes:

* `VITE_*` variables are embedded into the browser bundle when the site is
  built. After changing one, you must **redeploy** for it to take effect.
* `RESEND_API_KEY` is stored as a readable "encrypted" variable. Vercel flags
  this as `readable-secret`. Consider re-creating it as a **Sensitive**
  variable (Vercel → Settings → Environment Variables → Edit → Sensitive).
* Without `RESEND_SENDER_EMAIL` on a verified domain, Resend can only deliver to
  the Resend account owner's own address. Subscriptions are still saved, but
  welcome emails and campaigns to other people will be rejected.

## Database migrations applied to production (4 December 2026)

All were additive. No table was dropped and no existing row was changed or deleted.

1. `supabase/migration_newsletter.sql`: subscriber table and subscribe/unsubscribe functions.
2. Administrator profile for the existing owner login (role `superadmin`).
3. `supabase/migration_cms_v2.sql`: projects, gallery, contact enquiries,
   website content, FAQs, newsletter campaigns, activity log, `cms-media`
   storage bucket, and the security hardening step.
4. `supabase/migration_security_fixes.sql`: removes visitor access to CMS
   helper functions.

5. `supabase/migration_business_v1.sql` (31 December 2026): business centre, documents, payments, six-role model, products, and the contact-enquiry `organisation` / `preferred_contact` columns. Applied in four parts. Row counts in existing tables were unchanged.

To add another CMS user: create the user in Supabase → Authentication → Users,
then add a row in `public.admin_profiles` with role `admin` or `editor`.

## Pending: founder portfolio and SEO release

Deploy in this order:

1. ✅ Done 31 December 2026: applied `supabase/migration_founder_v1.sql` to production.
   - It is additive and safe to re-run.
   - It creates `founder_profile` and adds `projects.repository_url`.
   - The project editor sends `repository_url`, so the code must not go live first.
2. Merge the branch to `main`. Vercel then deploys it.
3. After deployment, check that:
   - `/sitemap.xml` lists `/founder` and the projects;
   - `/robots.txt` shows the live sitemap URL;
   - an unknown URL returns 404.
4. In CMS → Founder profile, upload a real portrait and publish.
5. Optional: in CMS → SEO, add the Google Search Console code, then submit the sitemap in Search Console.

When the company domain is connected:

- set `VITE_SITE_URL` and `SITE_URL` to it;
- redeploy;
- add the new property in Search Console.

The temporary hosting address then stops appearing in canonical links, the sitemap and robots.txt.


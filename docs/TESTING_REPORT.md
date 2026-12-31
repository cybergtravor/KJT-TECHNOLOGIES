# Testing report — 31 December 2026

**Where tests ran:** a local copy of the stack.
- PostgreSQL with all migrations, PostgREST, the Vite dev server, and the API functions behind a local gateway.
- Local test accounts only.
- Playwright on Chromium.

**Production:** no test wrote to the production database. Production was only read, to check site settings.

## 1. Responsive sweep (Playwright)

There are 34 routes in total: 15 public routes, plus 19 CMS pages signed in as the Super Administrator. Each was loaded at the 5 required viewports, 170 page loads in all.

| Viewport | 1440×900 | 1366×768 | 768×1024 | 390×844 | 360×800 |
|---|---|---|---|---|---|
| Horizontal overflow | none | none | none | none | none |
| Console / page errors | none | none | none | none | none |
| Broken images | none | none | none | none | none |

**Found and fixed:**
- `/admin/documents/new` without a document type showed a dead-end error. It now opens the type picker in the Document Centre.
- At 1024 px, two menu labels wrapped onto two lines. The header was tightened so it fits on one line.
- Scroll-reveal content taller than the screen, such as long card grids on phones, could stay hidden. It now reveals as soon as any part enters the screen.
- Two breadcrumb links were smaller than 24 px. They were enlarged.

The external images in some articles (Unsplash) are blocked only inside the test sandbox; this is not a site defect.

## 2. Reduced motion

Tested with `prefers-reduced-motion: reduce`:
- The hero network draws a still frame.
- The heading entrance animation is off.
- No reveal content stays hidden.
- Tilt and magnetic effects are inactive.

## 3. Roles (direct-URL attempts)

Each role signed in, its sidebar was recorded, and nine restricted pages were opened by typing their URLs.

| Role | Sidebar | Restricted pages |
|---|---|---|
| Super Administrator | All 18 areas | All open |
| Finance Officer | Dashboard, clients, client projects, tasks, documents, payments, activity | Users, business profile, website content, products, enquiries → "no access" |
| Project Manager | As finance, without payments | Payments → "no access"; non-financial documents allowed |
| Staff Member | Dashboard, clients, client projects, tasks, activity | Documents, payments and all admin areas → "no access" |
| Content Manager | Solutions & products, portfolio, articles, media, quote requests, consultations | Business, documents, enquiries, website content → "no access" |

Row Level Security enforces the same rules in the database. They are covered by `npm run test:db`.

## 4. SKULORA integration — 21 automated checks, all passing

- **Redirects:** `/solutions/skulora` goes to `/products/skulora`, and `/products` goes to `/solutions`.
- **Links:** the Solutions list links to the product page. The homepage "Introducing SKULORA" section renders. Its "Request a Demo" button opens `/products/skulora#demo` and scrolls to the form.
- **On the page:** "Explore Features" scrolls to the modules. The Solutions menu item is highlighted. Module cards expand. Preview tabs switch on click and with the arrow keys. FAQ items open. The quotation and sales links are correct.
- **Form:** an empty submit shows 10 field errors, and focus moves to the first one. A valid submit shows a confirmation with reference `KJT-E-20261231-AC297C`.
- **Stored data:** the database row holds the school name in `organisation`, the service "SKULORA school management platform", the structured details in `message`, the email lower-cased, and source `/products/skulora`.
- **API checks (bypassing the browser):** a one-letter school name, an unknown curriculum value and unknown interest values are each rejected with `400`.
- **Metadata:**
  - Unique title, description and canonical URL.
  - Absolute `og:image` (`skulora-og.jpg`).
  - JSON-LD graph containing SoftwareApplication and FAQPage.
  - Sitemap entry with priority 0.9.
- **Logo:** keeps its exact aspect ratio (4.55) at every viewport. It is never recoloured; on dark backgrounds it sits on a white tile.
- **Responsive:** no horizontal overflow on the SKULORA page or the homepage at any of the 5 viewports.

## 5. Earlier functional tests (this release cycle)

- **Contact form:** `?subject=` pre-fill, client validation, a stored row with organisation and preferred contact.
- **Document Centre:** server numbering, PDF rendering (Manrope fonts embedded, official letterhead), approval flow, share links, payments, receipts.
- **Email:** document email returns `503` with a clear message when Resend is not configured.

## Not tested

- **Real email delivery:** no Resend sending domain is verified.
- **The contact API's fallback** for when the new columns are missing, that is, production before `migration_business_v1.sql` is applied.
- **Lighthouse scores** in production.
- **The SKULORA application itself:** it is not in this repository. See `SKULORA_FEATURE_VERIFICATION.md`.

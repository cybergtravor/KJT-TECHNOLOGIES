# Changelog

## 31 December 2026 — merged to main

### Database
- `migration_business_v1.sql` applied to production. It is additive: no existing rows were changed, and 28 document types, 12 workflow stages and the business profile row were seeded.

### SKULORA flagship product
- New product page at `/products/skulora` with the complete section set from the product brief.
- Homepage section "Introducing SKULORA – A Smarter Way to Manage Schools.", loaded on demand.
- Official SKULORA logo added unmodified. A symbol was derived only by cropping, and a 1200×630 sharing image was rendered from the logo.
- SKULORA palette tokens (`skulora-*`) taken from the logo.
- Labelled interface previews, drawn with fictional sample data: dashboard, learner records, AoI scoring, fee statement, parent portal, timetable.
- Demonstration request form:
  - It uses `/api/contact-enquiry` with server-side validation against fixed lists.
  - It is stored in CMS → Enquiries.
- Content and status model in `src/data/skulora.ts`, plus a verification checklist for KJT.
- Redirects from `/solutions/skulora` and `/products`. A footer link. The Solutions menu item is highlighted on product pages.
- SEO:
  - Dedicated title, description and canonical URL.
  - SoftwareApplication and FAQPage structured data.
  - Sitemap priority 0.9.

### Website
- Hero with the brief's headline and CTAs over an animated network.
- New 7-item menu; the header goes from navy to white on scroll.
- Solutions pages, scroll reveal, tilt, magnetic buttons and spotlight effects, all respecting reduced motion.
- Contact form: organisation, preferred contact and subject pre-fill.
- Links to sections of other pages (`/page#section`) now scroll to the target after the page loads.
- Share-image URLs are made absolute for social networks.

### Fixes
- Scroll-reveal content taller than the screen no longer stays hidden.
- The header fits on one line at 1024 px.
- `/admin/documents/new` without a type opens the type picker instead of showing an error.

### Documentation
- `docs/`: project overview, architecture, website features, CMS guide, database, API, development guide, testing report, changelog, SKULORA verification checklist.

## 850f841 — Official logo package and Document & Business Management Centre
- Logo package from Brand Usage Guide v1.0, Manrope font, updated palette, favicons, OG image.
- Document Centre: 28 document types, server-side numbering, PDF templates, approval, share links, email, payments, receipts.
- Six CMS roles with database-enforced permissions; grouped, collapsible CMS navigation.

## Earlier
- `a85d52f` / `77aac8f`: production configuration and the environment-variable inventory.
- `2b86b42` / `35d40af`: CMS v2 (portfolio, articles, media, enquiries, newsletter, website content).
- `f0732e0`: newsletter and forms repaired (no simulated success), redesign, logo and SEO fixes.

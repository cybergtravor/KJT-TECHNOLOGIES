# KJT TECHNOLOGIES website and CMS — project overview

## What this project is

This repository is the KJT TECHNOLOGIES company website and the private content and
business management system (CMS) behind it.

- **Public website**:
  - Who KJT is and the services it offers.
  - The products it builds, with SKULORA as the flagship.
  - Portfolio work and articles.
  - Enquiry, quotation, consultation and newsletter forms.
- **CMS** (`/admin`), for KJT staff:
  - Website content, the portfolio, articles, media and products.
  - Enquiries, quotation requests, consultations and the newsletter.
  - Clients, client projects and tasks.
  - A Document Centre for quotations, invoices, receipts and other business documents, with PDF output, share links, email and payments.
  - Users, roles and the activity log.

## Live addresses

| | |
|---|---|
| Live site | https://kjt-technologies.vercel.app |
| Hosting | Vercel (static build plus serverless functions in `api/`) |
| Database, auth and storage | Supabase project `qgtscyyydsbmzyyiftmj` |
| Repository | `cybergtravor/KJT-TECHNOLOGIES` |

## Main technologies

React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router 7, Supabase (PostgreSQL with
Row Level Security, Auth, Storage), `@react-pdf/renderer` for PDFs, Resend for email,
and Web3Forms as a fallback for form notifications.

## Brand

- Official logo package from the KJT TECHNOLOGIES Brand Usage Guide v1.0, stored in `public/images/branding/`. Its README explains which file to use where.
- Font: Manrope.
- Colours:
  - Navy `#071B3D`
  - Corporate blue `#0756A8`
  - Electric blue `#00B9F1` (on navy only)
  - Charcoal `#303846`
- **SKULORA** has its own product identity, taken from its official logo: navy `#142B4A` and teal `#16B8A6`. Assets are in `public/images/products/skulora/`.

## Documentation map

| Document | Contents |
|---|---|
| `SYSTEM_ARCHITECTURE.md` | How the pieces fit together |
| `WEBSITE_FEATURES.md` | Every public page and what it does |
| `CMS_USER_GUIDE.md` | How staff use the CMS |
| `DATABASE_STRUCTURE.md` | Tables, security rules and migrations |
| `API_DOCUMENTATION.md` | Server functions in `api/` |
| `DEVELOPMENT_GUIDE.md` | Running, testing and deploying |
| `TESTING_REPORT.md` | What was tested, and the results |
| `CHANGELOG.md` | What changed, release by release |
| `SKULORA_FEATURE_VERIFICATION.md` | SKULORA claims to confirm before publication |
| `../DEPLOYMENT_STATUS.md` | Environment variables and their status |
| `../SECURITY.md` | Security notes |

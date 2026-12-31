# Website features

## Navigation and layout

- **Header:** sticky. On the homepage it starts in navy (colour-on-dark logo) and turns solid white once you scroll.
  - Menu: Home, About Us, Services (mega-menu), Solutions, Our Work, Insights, Contact.
  - From 1024 px wide it fits on one line. Below that it becomes a drawer menu.
- **Footer:** the on-dark logo, company links (including the SKULORA platform), featured services, contact details and social links.
- **Floating controls:** a WhatsApp button and a back-to-top button.
- **Links to page sections:** a link to a section of another page, such as `/products/skulora#demo`, scrolls to that section after the page loads.

## Pages

| Route | Page | Notes |
|---|---|---|
| `/` | Home | Network-animation hero, services, SKULORA showcase (loaded on demand), audiences, reasons, process, insights, CTA |
| `/about` | About | Company information; no invented achievements |
| `/services`, `/services/:slug` | Services | Seven service pages, including Software Development, Website Design & Development, Cybersecurity and more |
| `/solutions` | Solutions | Published products from the CMS. Shows loading, empty and error states |
| `/products/skulora` | **SKULORA product page** | See below |
| `/solutions/:slug` | Generic solution page | For future products. `skulora` redirects to the product page |
| `/projects`, `/projects/:slug` | Our Work | CMS portfolio |
| `/blog`, `/blog/:slug` | Insights | CMS articles, with categories, tags and sharing |
| `/contact` | Contact | Form fields: service, name, email, phone, organisation, subject, description, preferred contact. `?subject=` pre-fills the subject |
| `/request-quote`, `/book-consultation` | Quotation and consultation forms | |
| `/faq`, `/privacy-policy`, `/terms` | Information pages | |
| `/d/:token` | Shared document | Public view and PDF download of a document shared from the Document Centre |

## SKULORA product page (`/products/skulora`)

The sections follow the product brief:
1. Hero, with the official logo, slogan, headline, highlights, two CTAs and a dashboard preview.
2. Links to each section of the page.
3. Positioning statement ("A product of KJT TECHNOLOGIES").
4. Problems SKULORA solves (6).
5. Platform modules (10), as expandable cards with status badges.
6. Curriculum support: Uganda, Cambridge, and further systems marked as roadmap.
7. NCDC competency-based assessment, with a note that it has no endorsement.
8. Role-based portals (7 audiences) and tabbed interface previews (5).
9. School finance, highlighting individual learner fee arrangements.
10. Parent portal.
11. Offline/PWA, plus EduConnect (in development).
12. Security and data protection, with the responsibilities statement and legal links.
13. Why SKULORA (9).
14. Four-step onboarding.
15. Pricing enquiry (no prices).
16. About KJT and SKULORA.
17. FAQ (14).
18. Demonstration request form.

**Demonstration request form:**
- Fields: school name, contact person, position, email, phone, location, number of learners, curriculum, areas of interest and message.
- It goes through the existing enquiry API, which validates it on the server, stores it in CMS → Enquiries and returns a reference number.

**Previews:** the previews are illustrations with fictional data, and each is labelled as one.

**Before publishing:** see `SKULORA_FEATURE_VERIFICATION.md`.

## Interactions

- **Effects:** scroll reveal, card tilt, magnetic buttons, cursor spotlight and the hero network.
- **Reduced motion:** all of these switch off when the visitor's device asks for reduced motion.
- **Pointer only:** tilt and magnetic effects run only with a mouse, not on touch screens.
- **Content safety:** revealed content is never hidden if scripts fail. A block reveals as soon as any part of it is on screen.

## SEO

- **Per page:** title, description, canonical URL, Open Graph and Twitter tags. Site-relative share images are made absolute automatically.
- **Structured data:** JSON-LD `@graph` with Organization, WebSite and breadcrumbs. Product pages add SoftwareApplication, and the SKULORA page adds FAQPage.
- **Sitemap:** `public/sitemap.xml` (48 URLs), regenerated with `npm run sitemap`. `public/robots.txt` points to it.
- **SKULORA:** title "SKULORA School Management System | Developed by KJT TECHNOLOGIES"; share image `skulora-og.jpg` (1200×630).

# SEO readiness report — KJT TECHNOLOGIES

Date: 31 December 2026. Tested on the branch `claude/serene-hamilton-1akxp6`, against a local copy of the site and database. It has not been tested on production yet; see "Before go-live".

SEO helps search engines find, understand and trust the site. It does not guarantee any ranking, and nothing here promises first-page results.

## Results

### Lighthouse 12

Run against the development server. Performance is not measured there, so it is not reported.

| Page | SEO | Accessibility | Best practices |
|---|---|---|---|
| `/` | 92* | 100 | 82** |
| `/services` | 92* | 100 | 82** |
| `/contact` | 92* | 100 | 82** |
| `/founder` | 92* | 96 | 82** |
| `/products/skulora` | 92* | 97 | 82** |

\* The only failed SEO audit is "robots.txt is valid". The development server has no `robots.txt`, because it is generated at build time; the built site contains it (`dist/robots.txt`).
\*\* The only best-practices finding is a CORS header from the local test database gateway. That gateway is not part of the website.

### Admin → SEO checklist

Ran on 17 pages, before the fixes below:

- 123 checks passed, 11 were flagged for review and 1 needed fixing.
- The one to fix was the founder sharing image. The local test storage serves `http://` URLs; production storage serves `https://`.
- Titles that were too short or too long, and descriptions over 160 characters, were then fixed.

## In place

| Area | Status |
|---|---|
| Titles and descriptions | Every public page has its own title (25–65 characters, with the brand suffix added automatically) and description. Administrators can override any page in Admin → SEO |
| Headings | One H1 per page |
| Canonical URLs | Every indexable page, built from `VITE_SITE_URL`; none for noindex pages |
| Indexing | Admin, previews, private document links and unknown pages are `noindex`. Unknown URLs return HTTP 404 |
| Sitemap | `/sitemap.xml` is generated on request from published content only, and excludes pages marked hidden |
| robots.txt | Generated at build time; it blocks `/admin`, `/api/`, `/d/` and previews, and points to the sitemap |
| Social sharing | Open Graph and Twitter tags on every page. Link-preview bots get server-rendered tags for projects, articles and the founder page |
| Structured data | Organization, ProfessionalService (with the services as offers), WebSite and BreadcrumbList on every page; Article on posts; SoftwareApplication and FAQPage on SKULORA; Person and ProfilePage on `/founder`. The Organization's `founder` field points to the Person |
| Local SEO | Address from the CMS (Plot 15 Kikubampanga, Bukalango, Wakiso, Uganda); area served: Uganda. No coordinates, ratings, reviews, prices or opening-hours schema, because none are verified |
| Verification and analytics | Google and Bing verification codes and the GA4 ID are set in Admin → SEO. GA4 runs only with the visitor's consent |
| Domain change | Change `VITE_SITE_URL` and `SITE_URL`, then redeploy. No code changes |

## Keyword coverage

The terms are used where the page is genuinely about them. They are not stuffed into the pages.

| Theme | Main page |
|---|---|
| Software development company in Uganda, custom and business software | `/`, `/services`, `/services/web-application-development` |
| Website development company Uganda | `/services/website-design-and-development` |
| Cybersecurity services Uganda | `/services/cybersecurity-services` |
| IT consultancy and digital transformation | `/services/digital-transformation-consulting`, `/services/ict-training-and-consultancy` |
| SaaS and school management (SKULORA) | `/products/skulora`, `/solutions` |
| Katumba Jonah Travor, KJT TECHNOLOGIES founder, technology entrepreneur Uganda, AI-assisted software development | `/founder` |

## Before go-live (owner actions)

1. Done: `migration_founder_v1.sql` was applied and the code merged on 31 December 2026. After the Vercel deployment, check `/sitemap.xml`, `/robots.txt` and that an unknown URL returns 404.
2. Upload a real portrait in Founder profile. Until then, the page uses the company sharing image.
3. Add the Search Console verification code in Admin → SEO, then submit `https://<domain>/sitemap.xml`.
4. Add real social profiles in Website content → Social media. They become `sameAs` links in the structured data.
5. Connect the company domain, then update `VITE_SITE_URL` and `SITE_URL`.
6. Fix the remaining content mismatches found during the audit:
   - Some production articles credit "Katumba Jonathan Travor" or "Jonathan Travor".
   - KAGMS is marked "completed", but its text says it "is being developed". The Founder profile can show its own status label in the meantime.
   - The Sunday hours stored in the CMS mention "Emergency SOC Support". Edit this in Website content → Contact details if that service is not offered.

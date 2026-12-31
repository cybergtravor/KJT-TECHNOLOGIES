# Database structure (Supabase / PostgreSQL)

All tables are in the `public` schema and have **Row Level Security enabled**.

## Migration files (`supabase/`)

All migrations are additive and safe to re-run (`IF NOT EXISTS`, `DROP POLICY IF EXISTS` and
recreate). None of them deletes data.

| File | Adds | Applied to production? |
|---|---|---|
| `schema.sql`, `setup.sql` | Original site tables (articles, projects, FAQs, bookings) | Yes |
| `migration_newsletter.sql` | Newsletter subscribers | Yes |
| `migration_media_files.sql` | Media library | Yes |
| `migration_security_fixes.sql` | Policy hardening | Yes |
| `migration_cms_v2.sql` | CMS v2: roles, portfolio, enquiries, site settings, campaigns | Yes |
| `migration_business_v1.sql` | Business centre: clients, engagements, tasks, documents, payments, shares, numbering, activity log, products, 6-role model; contact-enquiry `organisation` and `preferred_contact` columns; privilege-escalation fix | **Yes — 31 December 2026**, in four parts (`business_v1_part1`–`part4`). Existing rows were unchanged; function bodies, policies and grants were checked against the tested local copy |
| `migration_founder_v1.sql` | `founder_profile` (one row: `draft`, `published`, `is_published`, timestamps); `save_founder_draft`, `publish_founder_profile`, `unpublish_founder_profile`, `founder_profile_admin` (administrators only); `projects.repository_url` (https only) | **Yes — 31 December 2026**, in two parts (`founder_v1_part1_schema`, `founder_v1_part2_seed`). Seed checksum matched the local file; existing projects were unchanged |

## Tables by area

| Area | Tables |
|---|---|
| Website content | `site_settings`, `articles`, `authors`, `categories`, `article_images`, `projects`, `project_categories`, `project_images`, `faqs`, `media_library`, `media_files`, `products` |
| Leads | `contact_enquiries`, `quotation_requests`, `consultation_bookings`, `consultation_availability`, `blocked_dates` |
| Newsletter | `newsletter_subscribers`, `newsletter_campaigns`, `newsletter_deliveries` |
| Business | `business_profile`, `clients`, `client_activities`, `engagements`, `workflow_stages`, `tasks` |
| Documents | `document_types` (28 seeded), `documents`, `document_events`, `document_shares`, `payments`, `kjt_sequences` |
| Administration | `admin_profiles` (role per user), `activity_log` |

### `contact_enquiries` (used by the contact form and the SKULORA form)

The columns are: `reference` (unique), `full_name`, `email` (lower-cased), `phone`,
`service`, `subject`, `message`, `organisation`, `preferred_contact` (email / phone / whatsapp,
enforced by a CHECK constraint), `source_path`, `consent`, plus status and timestamps.

- `organisation` and `preferred_contact` arrive with `migration_business_v1.sql`. Until it is applied, the API appends those details to the message.
- SKULORA requests store the school name in `organisation` and their structured details in `message`. No schema change was needed.

### `documents`

| Column | Values |
|---|---|
| `status` | draft, pending_approval, approved, issued, sent, viewed, partially_paid, paid, overdue, cancelled, archived |
| `template` | modern, minimalist, financial, agreement, technical |
| Snapshots | `client_snapshot` and the business profile are copied at issue, so later edits never change an issued document |

### `founder_profile`

- A single row (`id = 1`).
- Visitors can read only `published`, `is_published`, `published_at` and `updated_at`, and only while it is published.
- The `draft` column is readable only through `founder_profile_admin()`, which checks `is_manager()`.
- Saves pass the `draft_updated_at` they started from. A stale save is refused (`PT409`), so two administrators cannot overwrite each other.
- The seed holds the supplied biography and is inserted only if the row does not exist (`ON CONFLICT DO NOTHING`).

### `site_settings` keys

| Key | Holds |
|---|---|
| `home_hero`, `home_cta`, `about`, `contact`, `social`, `footer` | Website content |
| `seo` | Default description, verification codes, GA4 ID, legal name, structured address, areas served |
| `page_seo` | Per-path title, description and noindex overrides |

Everyone can read these keys. Only administrators can write them. Codes and IDs stored here are public identifiers and never secrets.

## Key functions

| Function | Purpose |
|---|---|
| `cms_role()`, `has_cms_role()`, `is_admin()`, `is_manager()`, `is_finance()`, `is_project_lead()`, `is_business_user()` | Role checks used by policies |
| `kjt_next_number(type)` | Gap-free, per-type, per-year document numbering, done on the server |
| `record_payment()`, `void_payment()`, `refresh_document_payments()` | Payment ledger; voiding keeps an audit trail |
| `create_document_share()`, `revoke_document_share()`, `get_shared_document(token)` | Public share links: a random token, can expire, can be revoked |
| `mark_overdue_documents()` | Marks unpaid invoices that are past their due date |
| `admin_add_cms_user()`, `admin_update_cms_user()` | User management (Super Administrator only) |
| `cms_log_activity()` and table triggers | Writes `activity_log` |

## Known advisories (production)

- **Leaked-password protection** is off in Supabase Auth. Turn it on under Authentication → Settings.
- **`public_booked_slots`** is a `SECURITY DEFINER` view. Review it, or switch it to `security_invoker`.
- **Role privilege escalation** is fixed: `migration_business_v1.sql` (applied 31 December 2026) limits signed-in users to updating their own name and initials.
- **`kjt_sequences` has RLS but no policies.** This is intentional: only the numbering function writes it.
- **SECURITY DEFINER functions callable by signed-in users** (role helpers, payments, shares, user management). This is intentional: each one checks the caller's role itself. `get_shared_document` is callable by visitors on purpose; it only returns a document for a valid, unexpired, unrevoked share token.

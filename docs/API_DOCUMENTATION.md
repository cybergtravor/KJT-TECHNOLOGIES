# Server API (`api/` — Vercel functions)

All endpoints accept and return JSON. They run on the server with the Supabase
service-role key, which is never exposed to the browser.

Common behaviour:
- **Validation:** server-side, with length limits and control characters stripped.
- **Rate limit:** per IP address.
- **Errors:** honest messages. `503` means the server is not configured; nothing pretends to succeed.

## `POST /api/contact-enquiry`

Stores a website enquiry in `contact_enquiries` and returns its reference.

```json
{ "fullName": "…", "email": "…", "phone": "…", "organisation": "…",
  "preferredContact": "email|phone|whatsapp", "service": "…", "subject": "…",
  "message": "…", "consent": true, "sourcePath": "/contact", "botcheck": "" }
```

**SKULORA demonstration requests** add:

```json
{ "product": "skulora",
  "details": { "schoolName": "…", "position": "…", "location": "…",
               "learners": "500–999", "curriculum": "Cambridge International",
               "interests": ["Parent portal"], "notes": "…" } }
```

For these requests the server works as follows:
- It checks `details` against fixed lists in `api/_lib/skulora.ts`. These lists mirror `enquiryOptions` in `src/data/skulora.ts`; keep the two in step.
- It builds `service`, `subject` and `message` itself, and saves the school name as `organisation`.

| Status | Meaning |
|---|---|
| `201` | `{ success: true, reference }` |
| `400` | First validation error, for example "Please choose the curriculum your school uses." |
| `405` | Method not allowed |
| `429` | 5 messages per 10 minutes per IP exceeded |
| `500` | Storage failed |
| `503` | `SUPABASE_SERVICE_ROLE_KEY` is not set |

**Spam protection:** if the hidden `botcheck` field is filled in, the server answers with a generic success and stores nothing.

## `POST /api/newsletter-subscribe` and `POST /api/newsletter-unsubscribe`

Subscribe stores the subscriber (deduplicated by email) and sends a welcome email when
Resend is configured. Unsubscribe uses the signed token included in every email.

## `POST /api/newsletter-campaign`

Sends a campaign to active subscribers. It needs a signed-in CMS manager (the Supabase
access token goes in `Authorization`) and Resend. Each delivery is recorded in
`newsletter_deliveries`.

## `POST /api/document-email`

Emails a Document Centre document, with its share link, to the client.

| Requirement | Detail |
|---|---|
| Caller | A signed-in user allowed to write the document |
| Email service | `RESEND_API_KEY`; otherwise the function returns `503` and the CMS reports that nothing was sent |
| Sender address | A verified sender domain for any recipient other than the Resend account owner |

## `GET /api/social-preview`

Serves Open Graph HTML for article and project links to social-media crawlers.

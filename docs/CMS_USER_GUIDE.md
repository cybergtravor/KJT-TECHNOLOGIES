# CMS user guide

Sign in at **`/admin/login`** with the email and password your administrator gave you. The
sidebar shows only the areas your role can use. On a phone, open the menu (☰). On a
computer, collapse the sidebar with the arrow at its foot.

## Roles

| Role | Can use |
|---|---|
| Super Administrator | Everything, including CMS users and roles |
| Administrator | The whole website, business areas and settings; approves documents |
| Content Manager | Solutions & products, portfolio, articles, media, quote requests, consultations |
| Finance Officer | Clients, client projects, tasks, Document Centre (including financial documents), payments |
| Project Manager | Clients, client projects, tasks, non-financial documents |
| Staff Member | Views clients and projects, updates assigned tasks, adds notes |

If you open a page your role does not include, you see **"You do not have access to this
page"**. The database refuses the action as well, so hiding the menu is not the only protection.

## Website

- **Website content:** homepage hero, company details and other text shown on the site.
  - Leave a field empty to keep the built-in default.
  - The hero photo is optional. Without one, the animated network shows.
- **Solutions & products:** product cards on `/solutions`.
  - Keep SKULORA's slug as `skulora`, so its card links to the dedicated page at `/products/skulora`.
  - The SKULORA page's own text is maintained in code (`src/data/skulora.ts`) because it is reviewed product copy.
- **Portfolio:** projects for "Our Work".
  - Save as a draft, preview, then publish. Deleting asks you to confirm first.
- **Articles & insights:** posts with categories, tags, featured image, SEO fields and scheduled publishing.
- **Media library:** upload images once and reuse them. Always add alt text.

## Enquiries and leads

- **Enquiries:** messages from the contact form and the **SKULORA demonstration form**.
  - SKULORA requests show the service "SKULORA school management platform".
  - The subject is "SKULORA demonstration request — *school name*".
  - The message lists the school, position, location, number of learners, curriculum and areas of interest.
  - Every enquiry has a reference such as `KJT-E-20261231-AC297C`. The visitor sees the same reference.
- **Quote requests** and **Consultations:** requests from those website forms.
- **Newsletter:** subscribers and campaigns. Sending needs the Resend email service to be configured (see `DEPLOYMENT_STATUS.md`).

## Business

- **Clients:** organisations and contacts.
  - A client's page shows its projects, documents, payments and activity.
- **Client projects (engagements)** and **Tasks:** delivery work.
  - Assign tasks to staff and track their status: to do, in progress, done.
- **Document Centre:** 28 document types, including:
  - quotation, proforma invoice, invoice, tax invoice, receipt, payment acknowledgement;
  - credit and debit notes, statement of account, delivery note, purchase order;
  - proposals, agreements, an NDA, project plans, work orders, job cards, reports and minutes.
- **Payments & receipts:** every recorded payment.
  - A payment can be voided with a reason, but never deleted.
- **Business profile:** the company details printed on documents.
  - Fill in only real information. Registration and tax numbers appear only if you enter them.

### Working with a document

1. **Create it.** Choose **New document** and pick a type. The number (for example `KJT-INV-2026-0001`) is given by the server when the document is saved, so numbers never clash.
2. **Fill it in.** Add the client, the line items and the terms. Totals and tax are calculated for you.
3. **Approve it.** Documents that need approval go **Draft → Pending approval → Approved** (an administrator approves).
4. **Issue it.** Download the PDF, or share it.
   - **Share link:** gives the client a secure `/d/…` page. You can revoke a share link at any time.
   - **Email:** sends the document to the client. It works only when Resend is configured; otherwise the CMS says so and nothing is sent.
5. **Record payment.** Record each payment against an invoice. The status moves to *partially paid* or *paid*, and a receipt can be issued. Overdue invoices are marked automatically.
6. **Correct mistakes.** Issue a **credit note** instead of editing an issued document.

## Users & roles and the activity log

- **Users & roles** (Super Administrator only): add CMS users, change roles, deactivate accounts.
- **Activity log:** who created, changed, approved, shared or paid what, and when.

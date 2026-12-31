/**
 * POST /api/contact-enquiry
 * Stores a website contact-form enquiry in public.contact_enquiries so it
 * appears in the CMS (Enquiries). Anonymous visitors cannot read or write
 * the table directly; this endpoint inserts with the service-role key after
 * validating the input. Only the generated reference is returned.
 *
 * Body: { fullName, email, phone, organisation?, preferredContact?, service?,
 *         subject, message, consent: true,
 *         sourcePath?, botcheck?: "" }
 *       SKULORA demonstration requests add { product: "skulora", details: {...} };
 *       subject, service and message are then built server-side (api/_lib/skulora.ts).
 *       Founder-portfolio enquiries add { product: "founder" }: phone becomes optional
 *       and the enquiry is tagged "Founder portfolio" so it is easy to find in the CMS.
 *
 * Responses
 *   201 { success: true, reference }
 *   400 invalid input · 405 wrong method · 429 too many attempts
 *   503 storage not configured · 500 storage failure
 */
import { randomBytes } from 'node:crypto';
import {
  type ApiRequest,
  type ApiResponse,
  clientIp,
  isRateLimited,
  normaliseEmail,
  parseBody,
  sendJson,
  supabaseConfig,
  supabaseRest,
} from './_lib/newsletter.js';
import { composeSkuloraMessage, parseSkuloraDetails } from './_lib/skulora.js';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\u0000/g, '').trim().slice(0, max) : '');

function makeReference(): string {
  const d = new Date();
  const ymd = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
  return `KJT-E-${ymd}-${randomBytes(3).toString('hex').toUpperCase()}`;
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { success: false, error: 'Method not allowed.' });
  }
  const body = parseBody(req);
  if (!body) return sendJson(res, 400, { success: false, error: 'Invalid request.' });

  // Honeypot — bots get a generic success and nothing is stored.
  if (typeof body.botcheck === 'string' && body.botcheck.trim() !== '') {
    return sendJson(res, 201, { success: true, reference: makeReference() });
  }

  const fullName = str(body.fullName, 200);
  const email = normaliseEmail(body.email);
  const phone = str(body.phone, 60);
  const organisationRaw = str(body.organisation, 200);
  const preferredRaw = str(body.preferredContact, 20).toLowerCase();
  const preferredContact = ['email', 'phone', 'whatsapp'].includes(preferredRaw) ? preferredRaw : 'email';
  let service = str(body.service, 200);
  let subject = str(body.subject, 300);
  let message = str(body.message, 5000);
  let organisation = organisationRaw;

  // SKULORA demonstration requests carry structured school details, validated here
  // against fixed option lists and stored as a readable message.
  if (body.product === 'skulora') {
    const parsed = parseSkuloraDetails(body.details);
    if ('error' in parsed) return sendJson(res, 400, { success: false, error: parsed.error });
    organisation = parsed.value.schoolName;
    service = 'SKULORA school management platform';
    subject = `SKULORA demonstration request — ${parsed.value.schoolName}`.slice(0, 300);
    message = composeSkuloraMessage(parsed.value).slice(0, 5000);
  }
  const isFounder = body.product === 'founder';
  if (isFounder) {
    service = 'Founder portfolio enquiry';
    if (subject) subject = `[Founder] ${subject}`.slice(0, 300);
  }
  const sourcePath = str(body.sourcePath, 300);

  const errors: string[] = [];
  if (fullName.length < 2) errors.push('Please enter your full name.');
  if (!email) errors.push('Please enter a valid email address.');
  const phoneDigits = phone.replace(/\D/g, '').length;
  if (isFounder ? phoneDigits > 0 && phoneDigits < 7 : phoneDigits < 7) errors.push('Please enter a valid phone number.');
  if (!subject) errors.push('Please add a subject.');
  if (message.length < 10) errors.push('Please describe your request (at least 10 characters).');
  if (body.consent !== true) errors.push('Please confirm you agree to the privacy policy.');
  if (errors.length) return sendJson(res, 400, { success: false, error: errors[0] });

  if (isRateLimited(`enq:${clientIp(req)}`, 5, 10 * 60 * 1000)) {
    return sendJson(res, 429, { success: false, error: 'Too many messages from your connection. Please wait a few minutes and try again.' });
  }

  const cfg = supabaseConfig();
  if (!cfg) {
    console.error('[enquiry] SUPABASE_SERVICE_ROLE_KEY or Supabase URL is not configured on the server.');
    return sendJson(res, 503, { success: false, error: 'Enquiry storage is not configured.' });
  }

  // organisation / preferred_contact are added by migration_business_v1.sql. Until that
  // migration is applied the columns do not exist (PostgREST PGRST204); the details are
  // then kept by appending them to the message, so nothing the visitor typed is lost.
  let extraColumns = true;
  for (let attempt = 0; attempt < 4; attempt++) {
    const reference = makeReference();
    const row: Record<string, unknown> = {
      reference,
      full_name: fullName,
      email,
      phone: phone || null,
      service: service || null,
      subject,
      message: extraColumns
        ? message
        : `${message}\n\n—\nOrganisation: ${organisation || 'not given'}\nPreferred contact: ${preferredContact}`,
      source_path: sourcePath || null,
      consent: true,
    };
    if (extraColumns) {
      row.organisation = organisation || null;
      row.preferred_contact = preferredContact;
    }
    try {
      await supabaseRest(cfg, 'POST', 'contact_enquiries', row, 'return=minimal');
      return sendJson(res, 201, { success: true, reference });
    } catch (err: any) {
      if (err?.code === '23505') continue; // reference collision — retry
      if (extraColumns && (err?.code === 'PGRST204' || /column/i.test(String(err?.message || '')))) {
        extraColumns = false;
        continue;
      }
      console.error('[enquiry] insert failed:', err?.status, err?.code, err?.message);
      return sendJson(res, 500, { success: false, error: 'Your enquiry could not be stored.' });
    }
  }
  return sendJson(res, 500, { success: false, error: 'Your enquiry could not be stored.' });
}

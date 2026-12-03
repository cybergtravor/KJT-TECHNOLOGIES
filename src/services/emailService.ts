/**
 * =====================================================================
 * EMAIL NOTIFICATION SERVICE - KJT TECHNOLOGIES
 * =====================================================================
 *
 * Dispatch layer for all outbound email across the website:
 *
 *  1. Web3Forms  — contact form, quotation requests, consultation
 *                  booking confirmations. Uses a public access key
 *                  (safe for the browser bundle).
 *
 *  2. Newsletter — the browser POSTs to /api/newsletter-subscribe; the
 *                  Vercel function stores the subscriber in Supabase and
 *                  (optionally) sends a welcome email through Resend.
 *
 * Environment variables required:
 *   VITE_WEB3FORMS_ACCESS_KEY  — client-side (public by design)
 *   SUPABASE_SERVICE_ROLE_KEY  — server-side only (newsletter storage)
 *   RESEND_API_KEY             — server-side only (optional welcome email)
 * =====================================================================
 */

import { companyConfig } from '../config/company';
import { QuotationRequest, ConsultationBooking } from '../types';

export interface EmailDispatchResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export interface ContactFormPayload {
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
  serviceInterest?: string;
}

// Strict email regex — reused across all email functions
const EMAIL_REGEX = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;

/** Resolve the Web3Forms access key from env or config */
function getWeb3FormsKey(): string {
  return (
    ((import.meta as any).env?.VITE_WEB3FORMS_ACCESS_KEY as string) ||
    companyConfig.contactFormKey ||
    ''
  );
}

/** Returns true if the Web3Forms key looks real (not a placeholder) */
function isWeb3FormsConfigured(key: string): boolean {
  return (
    !!key &&
    !key.includes('YOUR_WEB3FORMS') &&
    !key.includes('replace_with') &&
    key !== 'YOUR_WEB3FORMS_ACCESS_KEY_HERE'
  );
}

// =====================================================================
// 1. CONTACT FORM
// =====================================================================

/**
 * Send contact inquiry via Web3Forms (client-safe public key).
 */
export async function sendContactMessageWeb3Forms(
  data: ContactFormPayload
): Promise<EmailDispatchResult> {
  const key = getWeb3FormsKey();
  if (!isWeb3FormsConfigured(key)) {
    return { success: false, error: 'The enquiry service is not configured.' };
  }

  try {
    const response = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        access_key: key,
        subject: `New Inquiry from ${data.name}: ${data.subject || 'Website Contact'}`,
        from_name: `${companyConfig.name} Website Portal`,
        name: data.name,
        email: data.email,
        phone: data.phone || 'Not provided',
        service_interest: data.serviceInterest || 'General',
        message: data.message,
      }),
    });
    const result = await response.json();
    if (result.success) return { success: true, messageId: result.data?.id || 'submitted' };
    return { success: false, error: result.message || 'Submission failed' };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error sending inquiry' };
  }
}

// =====================================================================
// 2. QUOTATION NOTIFICATION
// =====================================================================

export async function sendQuotationNotification(
  quote: QuotationRequest
): Promise<EmailDispatchResult> {
  const key = getWeb3FormsKey();
  if (!isWeb3FormsConfigured(key)) {
    return { success: false, error: 'The enquiry service is not configured.' };
  }

  try {
    const response = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        access_key: key,
        subject: `[Quotation ${quote.referenceNumber}] ${quote.projectTitle} — ${quote.fullName}`,
        from_name: 'KJT Quotation Engine',
        reply_to: quote.email,
        reference_number: quote.referenceNumber,
        client_name: quote.fullName,
        company: quote.company || 'Individual',
        email: quote.email,
        phone: quote.phone,
        whatsapp: quote.whatsapp || 'N/A',
        services: quote.services.join(', '),
        budget_range: `${quote.currency} ${quote.budgetRange}`,
        timeline: quote.timeline,
        project_description: quote.description,
        attached_files_count: quote.files.length,
      }),
    });
    const result = await response.json();
    return { success: result.success, messageId: result.data?.id, error: result.message };
  } catch (err: any) {
    return { success: false, error: err?.message };
  }
}

// =====================================================================
// 3. CONSULTATION BOOKING CONFIRMATION
// =====================================================================

export async function sendConsultationConfirmationEmail(
  booking: ConsultationBooking
): Promise<EmailDispatchResult> {
  const key = getWeb3FormsKey();
  if (!isWeb3FormsConfigured(key)) {
    return { success: false, error: 'The enquiry service is not configured.' };
  }

  try {
    const response = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        access_key: key,
        subject: `[Booking ${booking.bookingReference}] ${booking.service} — ${booking.fullName}`,
        from_name: 'KJT Booking Desk',
        reply_to: booking.email,
        reference: booking.bookingReference,
        client_name: booking.fullName,
        organization: booking.organization || 'Individual',
        email: booking.email,
        phone: booking.phone,
        service: booking.service,
        topic: booking.topic,
        date: booking.date,
        time: `${booking.startTime} - ${booking.endTime} (${booking.timeZone})`,
        meeting_method: booking.meetingMethod,
        notes: booking.additionalNotes || 'None',
      }),
    });
    const result = await response.json();
    return { success: result.success, messageId: result.data?.id, error: result.message };
  } catch (err: any) {
    return { success: false, error: err?.message };
  }
}

// =====================================================================
// 4. NEWSLETTER SUBSCRIPTION
// =====================================================================
// The browser POSTs to /api/newsletter-subscribe (api/newsletter-subscribe.ts).
// That Vercel function stores the subscriber in Supabase using the
// server-only service-role key and, if RESEND_API_KEY is configured,
// sends a welcome email. No secrets are ever bundled into the browser.
// =====================================================================

export type NewsletterStatus = 'subscribed' | 'resubscribed' | 'already_subscribed';

export interface NewsletterResult {
  success: boolean;
  status?: NewsletterStatus;
  welcomeEmailSent?: boolean;
  error?: string;
}

/**
 * Subscribe a visitor to the newsletter.
 * @param honeypot value of the hidden anti-spam field (must be empty for humans)
 */
export async function subscribeToNewsletter(
  email: string,
  options: { source?: string; honeypot?: string } = {}
): Promise<NewsletterResult> {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed || trimmed.length > 254 || !EMAIL_REGEX.test(trimmed)) {
    return { success: false, error: 'Please enter a valid email address.' };
  }

  let res: Response;
  try {
    res = await fetch('/api/newsletter-subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email: trimmed, source: options.source, website: options.honeypot || '' }),
    });
  } catch {
    return { success: false, error: 'We could not reach the server. Please check your connection and try again.' };
  }

  // A non-JSON reply means the API route is not deployed (e.g. the SPA page
  // was returned instead). Treat it as a failure — never as a success.
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return { success: false, error: 'Newsletter sign-up is temporarily unavailable. Please try again later.' };
  }

  const data: any = await res.json().catch(() => null);
  if (res.ok && data?.success) {
    return { success: true, status: data.status, welcomeEmailSent: Boolean(data.welcomeEmailSent) };
  }
  return { success: false, error: data?.error || 'Subscription failed. Please try again.' };
}

/** Unsubscribe using the token from the link in a newsletter email. */
export async function unsubscribeFromNewsletter(
  token: string
): Promise<{ success: boolean; status?: 'unsubscribed' | 'already_unsubscribed'; error?: string }> {
  try {
    const res = await fetch('/api/newsletter-unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ token }),
    });
    const isJson = (res.headers.get('content-type') || '').includes('application/json');
    const data: any = isJson ? await res.json().catch(() => null) : null;
    if (res.ok && data?.success) return { success: true, status: data.status };
    return { success: false, error: data?.error || 'We could not process your request. Please try again later.' };
  } catch {
    return { success: false, error: 'We could not reach the server. Please check your connection and try again.' };
  }
}

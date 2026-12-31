/**
 * =====================================================================
 * CONTACT FORM — KJT TECHNOLOGIES
 * =====================================================================
 * Stores enquiries in the CMS (POST /api/contact-enquiry → Admin → Enquiries)
 * and emails them to the team through Web3Forms (VITE_WEB3FORMS_ACCESS_KEY).
 * - Client-side validation with accessible error messages
 * - Hidden honeypot field (botcheck) for basic spam protection
 * - Shows success ONLY when storage or Web3Forms confirms receipt
 * - If the key is missing, shows a clear error with direct contact details
 * =====================================================================
 */

import React, { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { useCompany } from '../../lib/siteContent';
import { servicesData } from '../../data/servicesData';

interface ContactFormProps {
  defaultService?: string;
  /** Pre-filled subject, e.g. from /contact?subject=… (product demo requests). */
  defaultSubject?: string;
  className?: string;
  title?: string;
}

const GENERAL = 'General enquiry';

/** How the visitor would like to be contacted (stored as preferred_contact). */
const CONTACT_METHODS = [
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone call' },
  { value: 'whatsapp', label: 'WhatsApp' },
] as const;

const emptyForm = (defaultService: string, defaultSubject = '') => ({
  fullName: '',
  email: '',
  phone: '',
  organisation: '',
  preferredContact: 'email',
  service: defaultService || GENERAL,
  subject: defaultSubject || (defaultService ? `Enquiry about ${defaultService}` : ''),
  message: '',
  consent: false,
  botcheck: '',
});

export const ContactForm: React.FC<ContactFormProps> = ({
  defaultService = '',
  defaultSubject = '',
  className = '',
  title = 'Send us a message',
}) => {
  const companyConfig = useCompany();
  const uid = useId();
  const fid = (name: string) => `${uid}-${name}`;

  const [formData, setFormData] = useState(() => emptyForm(defaultService, defaultSubject));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [sentName, setSentName] = useState('');
  const [sentReference, setSentReference] = useState('');

  const accessKey =
    ((import.meta as any).env?.VITE_WEB3FORMS_ACCESS_KEY as string) || companyConfig.contactFormKey;
  const isKeyConfigured = Boolean(accessKey) && !accessKey.includes('YOUR_WEB3FORMS');

  const validateForm = () => {
    const e: Record<string, string> = {};
    if (!formData.fullName.trim()) e.fullName = 'Please enter your full name.';
    if (!formData.email.trim()) e.email = 'Please enter your email address.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) e.email = 'Please enter a valid email address.';
    const digits = formData.phone.replace(/\D/g, '');
    if (!formData.phone.trim()) e.phone = 'Please enter a phone or WhatsApp number.';
    else if (digits.length < 7) e.phone = 'Please enter a valid phone number.';
    if (!formData.subject.trim()) e.subject = 'Please add a subject.';
    if (formData.message.trim().length < 10) e.message = 'Please describe your request (at least 10 characters).';
    if (!formData.consent) e.consent = 'Please confirm you agree to the privacy policy.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const t = e.target;
    const value = t.type === 'checkbox' ? (t as HTMLInputElement).checked : t.value;
    setFormData((prev) => ({ ...prev, [t.name]: value }));
    if (errors[t.name]) setErrors((prev) => ({ ...prev, [t.name]: '' }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Honeypot filled → silently drop (bots only)
    if (formData.botcheck) {
      setStatus('success');
      return;
    }
    if (!validateForm()) return;

    setStatus('submitting');
    setErrorMessage('');

    // 1. Store the enquiry in the CMS (Admin → Enquiries).
    let reference = '';
    let stored = false;
    try {
      const r = await fetch('/api/contact-enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          fullName: formData.fullName,
          email: formData.email,
          phone: formData.phone,
          organisation: formData.organisation,
          preferredContact: formData.preferredContact,
          service: formData.service,
          subject: formData.subject,
          message: formData.message,
          consent: formData.consent,
          sourcePath: typeof window !== 'undefined' ? window.location.pathname : '',
          botcheck: formData.botcheck,
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.success) {
        stored = true;
        reference = data.reference || '';
      } else if ((r.status === 400 || r.status === 429) && data.error) {
        setStatus('error');
        setErrorMessage(data.error);
        return;
      } else {
        console.warn('[ContactForm] enquiry not stored:', r.status, data.error || '');
      }
    } catch (err) {
      console.warn('[ContactForm] enquiry storage unreachable:', err);
    }

    // 2. Email notification to the team through Web3Forms.
    let emailed = false;
    if (isKeyConfigured) {
      try {
        const response = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            access_key: accessKey,
            subject: `[KJT Enquiry${reference ? ` ${reference}` : ''}] ${formData.subject} - from ${formData.fullName}`,
            from_name: formData.fullName,
            name: formData.fullName,
            email: formData.email,
            phone: formData.phone,
            organisation: formData.organisation || '—',
            preferred_contact: formData.preferredContact,
            service: formData.service,
            message: formData.message,
            ...(reference ? { reference } : {}),
          }),
        });
        const data = await response.json().catch(() => ({}));
        emailed = response.ok && Boolean(data.success);
        if (!emailed) console.warn('[ContactForm] Web3Forms did not confirm delivery:', data.message || response.status);
      } catch (err) {
        console.warn('[ContactForm] Web3Forms unreachable:', err);
      }
    } else {
      console.warn('[ContactForm] VITE_WEB3FORMS_ACCESS_KEY is not configured.');
    }

    // Success only when at least one channel confirmed receipt.
    if (stored || emailed) {
      setSentName(formData.fullName.trim());
      setSentReference(reference);
      setFormData(emptyForm(defaultService, defaultSubject));
      setErrors({});
      setStatus('success');
    } else {
      setStatus('error');
      setErrorMessage(
        `We could not send your message. Please try again, email ${companyConfig.contact.primaryEmail} or call ${companyConfig.contact.displayPhone}.`
      );
    }
  };

  const fieldError = (name: string) =>
    errors[name] ? (
      <p id={`${fid(name)}-error`} className="mt-1.5 text-sm text-red-700">
        {errors[name]}
      </p>
    ) : null;

  const aria = (name: string) => ({
    id: fid(name),
    name,
    'aria-invalid': Boolean(errors[name]) || undefined,
    'aria-describedby': errors[name] ? `${fid(name)}-error` : undefined,
  });

  return (
    <div className={`@container rounded-lg border border-line bg-white p-6 sm:p-8 ${className}`}>
      {status === 'success' ? (
        <div className="py-6 text-center" role="status">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" aria-hidden="true" />
          <h3 className="mt-4 text-xl font-semibold text-navy-900">Message sent</h3>
          <p className="mx-auto mt-2 max-w-md text-[0.9375rem] leading-relaxed text-ink-muted">
            Thank you{sentName ? `, ${sentName}` : ''}. Your message has been delivered to our team and we will reply by
            email or phone. For anything urgent, call {companyConfig.contact.displayPhone}.
          </p>
          {sentReference && (
            <p className="mt-3 text-sm text-ink-muted">
              Your reference: <strong className="font-semibold text-navy-900">{sentReference}</strong>
            </p>
          )}
          <button
            type="button"
            onClick={() => setStatus('idle')}
            className="mt-6 text-sm font-semibold text-brand-600 hover:text-brand-700"
          >
            Send another message
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <h3 className="text-lg font-semibold text-navy-900">{title}</h3>

          {/* Honeypot: hidden from people, often filled by bots */}
          <div className="hidden" aria-hidden="true">
            <label>
              Leave this field empty
              <input type="text" name="botcheck" tabIndex={-1} autoComplete="off" value={formData.botcheck} onChange={handleChange} />
            </label>
          </div>

          <div className="grid gap-5 @md:grid-cols-2">
            <div>
              <label htmlFor={fid('fullName')} className="form-label">
                Full name
              </label>
              <input type="text" autoComplete="name" className="form-input" value={formData.fullName} onChange={handleChange} {...aria('fullName')} />
              {fieldError('fullName')}
            </div>
            <div>
              <label htmlFor={fid('email')} className="form-label">
                Email
              </label>
              <input type="email" autoComplete="email" className="form-input" value={formData.email} onChange={handleChange} {...aria('email')} />
              {fieldError('email')}
            </div>
            <div>
              <label htmlFor={fid('phone')} className="form-label">
                Phone / WhatsApp
              </label>
              <input type="tel" autoComplete="tel" className="form-input" value={formData.phone} onChange={handleChange} {...aria('phone')} />
              {fieldError('phone')}
            </div>
            <div>
              <label htmlFor={fid('organisation')} className="form-label">
                Organisation <span className="font-normal text-ink-subtle">(optional)</span>
              </label>
              <input type="text" autoComplete="organization" maxLength={200} className="form-input" value={formData.organisation} onChange={handleChange} {...aria('organisation')} />
            </div>
            <div>
              <label htmlFor={fid('preferredContact')} className="form-label">
                Preferred contact method
              </label>
              <select className="form-input" value={formData.preferredContact} onChange={handleChange} {...aria('preferredContact')}>
                {CONTACT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="@md:col-span-2">
              <label htmlFor={fid('service')} className="form-label">
                Service of interest
              </label>
              <select className="form-input" value={formData.service} onChange={handleChange} {...aria('service')}>
                <option value={GENERAL}>{GENERAL}</option>
                {servicesData.map((s) => (
                  <option key={s.slug} value={s.title}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor={fid('subject')} className="form-label">
              Subject
            </label>
            <input type="text" className="form-input" value={formData.subject} onChange={handleChange} {...aria('subject')} />
            {fieldError('subject')}
          </div>

          <div>
            <label htmlFor={fid('message')} className="form-label">
              Project or request description
            </label>
            <textarea rows={5} maxLength={5000} placeholder="What do you need, for whom, and by when?" className="form-input resize-y" value={formData.message} onChange={handleChange} {...aria('message')} />
            {fieldError('message')}
          </div>

          <div>
            <label htmlFor={fid('consent')} className="flex items-start gap-3 text-sm text-ink-muted">
              <input
                type="checkbox"
                checked={formData.consent}
                onChange={handleChange}
                className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-slate-300 accent-brand-600"
                {...aria('consent')}
              />
              <span>
                I agree that KJT TECHNOLOGIES may use these details to respond to my enquiry, as described in the{' '}
                <Link to="/privacy-policy" className="text-brand-600 underline underline-offset-2">
                  privacy policy
                </Link>
                .
              </span>
            </label>
            {fieldError('consent')}
          </div>

          {status === 'error' && errorMessage && (
            <div role="alert" className="flex gap-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={status === 'submitting'}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-brand-600 px-5 py-3 font-semibold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {status === 'submitting' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {status === 'submitting' ? 'Sending…' : 'Send message'}
          </button>
        </form>
      )}
    </div>
  );
};

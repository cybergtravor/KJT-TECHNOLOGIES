/**
 * Founder portfolio enquiry form ("Have an Idea? Let's Talk Technology.").
 *
 * Delivery (no simulated success):
 *  1. POST /api/contact-enquiry with product "founder" — validated on the server
 *     and stored in CMS → Enquiries (tagged "Founder portfolio enquiry").
 *  2. If storage is unavailable, the message goes to the team through Web3Forms,
 *     only when VITE_WEB3FORMS_ACCESS_KEY is configured.
 * Success is shown only when one of those channels confirmed receipt.
 * Spam protection: hidden honeypot field + server-side rate limit.
 */
import React, { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, Send } from 'lucide-react';
import { useCompany } from '../../lib/siteContent';

interface FormState { fullName: string; email: string; organisation: string; subject: string; message: string; consent: boolean; botcheck: string }
const empty: FormState = { fullName: '', email: '', organisation: '', subject: '', message: '', consent: false, botcheck: '' };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const FounderEnquiryForm: React.FC<{ founderFirstName: string; disabled?: boolean }> = ({ founderFirstName, disabled }) => {
  const company = useCompany();
  const uid = useId();
  const fid = (n: string) => `${uid}-${n}`;
  const [f, setF] = useState<FormState>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [reference, setReference] = useState('');

  const accessKey = ((import.meta as any).env?.VITE_WEB3FORMS_ACCESS_KEY as string) || company.contactFormKey;
  const web3Configured = Boolean(accessKey) && !String(accessKey).includes('YOUR_WEB3FORMS');

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setF((p) => ({ ...p, [k]: v }));
    if (errors[k as string]) setErrors((e) => ({ ...e, [k as string]: '' }));
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (f.fullName.trim().length < 2) e.fullName = 'Please enter your name.';
    if (!EMAIL_RE.test(f.email.trim())) e.email = 'Please enter a valid email address.';
    if (f.subject.trim().length < 3) e.subject = 'Please add a short subject.';
    if (f.message.trim().length < 10) e.message = 'Please write a message of at least 10 characters.';
    if (!f.consent) e.consent = 'Please confirm you agree to the privacy policy.';
    setErrors(e);
    const first = Object.keys(e)[0];
    if (first) document.getElementById(fid(first))?.focus();
    return !first;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (disabled) return;
    if (!validate()) return;
    setStatus('sending');
    setMessage('');
    let stored = false;
    let ref = '';
    try {
      const r = await fetch('/api/contact-enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          product: 'founder',
          fullName: f.fullName,
          email: f.email,
          organisation: f.organisation,
          preferredContact: 'email',
          subject: f.subject,
          message: f.message,
          consent: f.consent,
          sourcePath: window.location.pathname,
          botcheck: f.botcheck,
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.success) {
        stored = true;
        ref = data.reference || '';
      } else if ((r.status === 400 || r.status === 429) && data.error) {
        setStatus('error');
        setMessage(data.error);
        return;
      } else {
        console.warn('[FounderEnquiryForm] enquiry not stored:', r.status, data.error || '');
      }
    } catch (err) {
      console.warn('[FounderEnquiryForm] enquiry storage unreachable:', err);
    }

    let emailed = false;
    if (!stored && web3Configured && !f.botcheck) {
      try {
        const r = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            access_key: accessKey,
            subject: `[Founder portfolio] ${f.subject} — from ${f.fullName}`,
            from_name: f.fullName, name: f.fullName, email: f.email,
            organisation: f.organisation, message: f.message,
          }),
        });
        const data = await r.json().catch(() => ({}));
        emailed = r.ok && Boolean(data.success);
      } catch (err) {
        console.warn('[FounderEnquiryForm] Web3Forms unreachable:', err);
      }
    }

    if (stored || emailed) {
      setReference(ref);
      setStatus('done');
      setF(empty);
    } else {
      setStatus('error');
      setMessage(`Your message could not be sent. Please try again, use WhatsApp, or email ${company.contact.primaryEmail}.`);
    }
  };

  if (status === 'done') {
    return (
      <div role="status" className="rounded-2xl bg-white p-8 text-center text-ink shadow-xl">
        <CheckCircle2 className="mx-auto h-12 w-12 text-green-600" aria-hidden="true" />
        <h3 className="mt-4 text-2xl font-bold text-navy-900">Thank you — your message has been received</h3>
        <p className="mx-auto mt-3 max-w-md text-ink-muted">
          {founderFirstName} will reply by email.
          {reference && <> Your reference is <strong className="text-navy-900">{reference}</strong>.</>}
        </p>
        <button type="button" onClick={() => setStatus('idle')} className="mt-6 text-sm font-semibold text-brand-600 underline underline-offset-4">
          Send another message
        </button>
      </div>
    );
  }

  const input = 'block w-full min-h-11 rounded-lg border bg-white px-3.5 py-2.5 text-[0.9375rem] text-ink placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500';
  const cls = (n: string) => `${input} ${errors[n] ? 'border-red-500' : 'border-slate-300'}`;
  const label = 'mb-1.5 block text-sm font-medium text-navy-900';
  const err = (n: string) => (errors[n] ? <p id={`${fid(n)}-error`} className="mt-1.5 text-sm text-red-700">{errors[n]}</p> : null);
  const a = (n: string) => ({
    id: fid(n), name: n, 'aria-invalid': Boolean(errors[n]) || undefined,
    'aria-describedby': errors[n] ? `${fid(n)}-error` : undefined,
  });
  const req = <span className="text-red-700" aria-hidden="true">*</span>;

  return (
    <form onSubmit={submit} noValidate aria-label={`Send ${founderFirstName} a message`} className="rounded-2xl bg-white p-5 text-ink shadow-xl sm:p-8">
      <h3 className="text-xl font-bold text-navy-900">Send {founderFirstName} a message</h3>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor={fid('fullName')} className={label}>Your name {req}</label>
          <input {...a('fullName')} required autoComplete="name" maxLength={200} value={f.fullName} onChange={(e) => set('fullName', e.target.value)} className={cls('fullName')} />
          {err('fullName')}
        </div>
        <div>
          <label htmlFor={fid('email')} className={label}>Email address {req}</label>
          <input {...a('email')} type="email" required autoComplete="email" maxLength={200} value={f.email} onChange={(e) => set('email', e.target.value)} className={cls('email')} />
          {err('email')}
        </div>
        <div>
          <label htmlFor={fid('organisation')} className={label}>Organisation <span className="font-normal text-ink-subtle">(optional)</span></label>
          <input {...a('organisation')} autoComplete="organization" maxLength={200} value={f.organisation} onChange={(e) => set('organisation', e.target.value)} className={cls('organisation')} />
        </div>
        <div>
          <label htmlFor={fid('subject')} className={label}>Subject {req}</label>
          <input {...a('subject')} required maxLength={200} value={f.subject} onChange={(e) => set('subject', e.target.value)} className={cls('subject')} placeholder="e.g. A school management idea" />
          {err('subject')}
        </div>
      </div>
      <div className="mt-5">
        <label htmlFor={fid('message')} className={label}>Message {req}</label>
        <textarea {...a('message')} required rows={5} maxLength={5000} value={f.message} onChange={(e) => set('message', e.target.value)} className={cls('message')}
          placeholder={`Tell ${founderFirstName} about your idea, project or question.`} />
        {err('message')}
      </div>

      {/* Honeypot: hidden from people, filled in by bots. */}
      <div className="hidden" aria-hidden="true">
        <label>Leave this field empty <input type="text" name="botcheck" tabIndex={-1} autoComplete="off" value={f.botcheck} onChange={(e) => set('botcheck', e.target.value)} /></label>
      </div>

      <div className="mt-5">
        <label htmlFor={fid('consent')} className="flex items-start gap-3 text-sm text-ink-muted">
          <input type="checkbox" {...a('consent')} checked={f.consent} onChange={(e) => set('consent', e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0756A8]" />
          <span>
            I agree that KJT TECHNOLOGIES may use these details to reply to my message, as described in the{' '}
            <Link to="/privacy-policy" className="font-medium text-brand-600 underline underline-offset-2">privacy policy</Link>.
          </span>
        </label>
        {err('consent')}
      </div>

      {status === 'error' && (
        <div role="alert" className="mt-5 flex gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertCircle className="h-5 w-5 flex-shrink-0" aria-hidden="true" /> {message}
        </div>
      )}
      {disabled && <p className="mt-5 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Preview: the form is shown but does not send.</p>}

      <button type="submit" disabled={status === 'sending' || disabled}
        className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-6 text-base font-semibold text-white transition-colors hover:bg-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:opacity-70 sm:w-auto">
        {status === 'sending' ? (<><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Sending…</>) : (<><Send className="h-4 w-4" aria-hidden="true" /> Send message</>)}
      </button>
    </form>
  );
};

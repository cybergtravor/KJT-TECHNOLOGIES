/**
 * SKULORA demonstration / enquiry form.
 *
 * Delivery (no simulated success):
 *  1. POST /api/contact-enquiry with product "skulora" — the server validates the school
 *     details against fixed lists and stores the enquiry in CMS → Enquiries.
 *  2. If storage is unavailable, the same details go to the team through Web3Forms
 *     (only when VITE_WEB3FORMS_ACCESS_KEY is configured).
 * Success is shown only when at least one channel confirmed receipt.
 * Spam protection: hidden honeypot field + server rate limit.
 */
import React, { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { enquiryOptions } from '../../data/skulora';
import { useCompany } from '../../lib/siteContent';

type Interest = string;
interface FormState {
  schoolName: string; fullName: string; position: string; email: string; phone: string; location: string;
  learners: string; curriculum: string; interests: Interest[]; notes: string; consent: boolean; botcheck: string;
}
const empty: FormState = {
  schoolName: '', fullName: '', position: '', email: '', phone: '', location: '', learners: '', curriculum: '',
  interests: [], notes: '', consent: false, botcheck: '',
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const SkuloraEnquiryForm: React.FC<{ defaultInterest?: string }> = ({ defaultInterest }) => {
  const company = useCompany();
  const uid = useId();
  const fid = (n: string) => `${uid}-${n}`;
  const [f, setF] = useState<FormState>(() => ({ ...empty, interests: defaultInterest ? [defaultInterest] : [] }));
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
  const toggleInterest = (i: string) =>
    set('interests', f.interests.includes(i) ? f.interests.filter((x) => x !== i) : [...f.interests, i]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (f.schoolName.trim().length < 2) e.schoolName = 'Please enter the name of your school.';
    if (f.fullName.trim().length < 2) e.fullName = 'Please enter your name.';
    if (f.position.trim().length < 2) e.position = 'Please enter your position or role.';
    if (!EMAIL_RE.test(f.email.trim())) e.email = 'Please enter a valid email address.';
    if (f.phone.replace(/\D/g, '').length < 7) e.phone = 'Please enter a valid phone number.';
    if (f.location.trim().length < 2) e.location = 'Please enter the school’s location.';
    if (!f.learners) e.learners = 'Please choose the approximate number of learners.';
    if (!f.curriculum) e.curriculum = 'Please choose the curriculum your school uses.';
    if (!f.interests.length) e.interests = 'Please choose at least one area of interest.';
    if (!f.consent) e.consent = 'Please confirm you agree to the privacy policy.';
    setErrors(e);
    const first = Object.keys(e)[0];
    if (first) document.getElementById(fid(first))?.focus();
    return !first;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validate()) return;
    setStatus('sending');
    setMessage('');
    const details = {
      schoolName: f.schoolName, position: f.position, location: f.location, learners: f.learners,
      curriculum: f.curriculum, interests: f.interests, notes: f.notes,
    };

    let stored = false;
    let ref = '';
    try {
      const r = await fetch('/api/contact-enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          product: 'skulora',
          details,
          fullName: f.fullName,
          email: f.email,
          phone: f.phone,
          preferredContact: 'email',
          subject: `SKULORA demonstration request — ${f.schoolName}`,
          message: 'SKULORA demonstration request',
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
        console.warn('[SkuloraEnquiryForm] enquiry not stored:', r.status, data.error || '');
      }
    } catch (err) {
      console.warn('[SkuloraEnquiryForm] enquiry storage unreachable:', err);
    }

    let emailed = false;
    if (!stored && web3Configured && !f.botcheck) {
      try {
        const r = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            access_key: accessKey,
            subject: `[SKULORA demo request] ${f.schoolName} — from ${f.fullName}`,
            from_name: f.fullName,
            name: f.fullName,
            email: f.email,
            phone: f.phone,
            ...details,
            interests: f.interests.join('; '),
          }),
        });
        const data = await r.json().catch(() => ({}));
        emailed = r.ok && Boolean(data.success);
      } catch (err) {
        console.warn('[SkuloraEnquiryForm] Web3Forms unreachable:', err);
      }
    }

    if (stored || emailed) {
      setReference(ref);
      setStatus('done');
      setF(empty);
    } else {
      setStatus('error');
      setMessage(`We could not send your request. Please try again, email ${company.contact.primaryEmail} or call ${company.contact.displayPhone}.`);
    }
  };

  if (status === 'done') {
    return (
      <div role="status" className="rounded-2xl border border-skulora-teal/40 bg-white p-8 text-center shadow-sm">
        <CheckCircle2 className="mx-auto h-12 w-12 text-skulora-teal-700" aria-hidden="true" />
        <h3 className="mt-4 text-2xl font-bold text-navy-900">Thank you — your request has been received</h3>
        <p className="mx-auto mt-3 max-w-md text-ink-muted">
          The KJT TECHNOLOGIES team will contact you to arrange a SKULORA demonstration.
          {reference && (
            <>
              {' '}Your reference is <strong className="text-navy-900">{reference}</strong>.
            </>
          )}
        </p>
        <button type="button" onClick={() => setStatus('idle')} className="mt-6 text-sm font-semibold text-skulora-teal-700 underline underline-offset-4">
          Send another request
        </button>
      </div>
    );
  }

  const input = 'block w-full min-h-11 rounded-lg border bg-white px-3.5 py-2.5 text-[0.9375rem] text-ink placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-skulora-teal';
  const cls = (n: string) => `${input} ${errors[n] ? 'border-red-500' : 'border-slate-300'}`;
  const label = 'mb-1.5 block text-sm font-medium text-navy-900';
  const err = (n: string) => errors[n] ? <p id={`${fid(n)}-error`} className="mt-1.5 text-sm text-red-700">{errors[n]}</p> : null;
  const a = (n: string) => ({
    id: fid(n), name: n, 'aria-invalid': Boolean(errors[n]) || undefined,
    'aria-describedby': errors[n] ? `${fid(n)}-error` : undefined,
  });
  const field = (n: keyof FormState, text: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={fid(n)} className={label}>{text} <span className="text-red-700" aria-hidden="true">*</span></label>
      <input {...a(n)} {...props} required value={f[n] as string} onChange={(e) => set(n, e.target.value as never)} className={cls(n)} />
      {err(n)}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className="rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        {field('schoolName', 'School name', { autoComplete: 'organization', maxLength: 200 })}
        {field('fullName', 'Contact person', { autoComplete: 'name', maxLength: 200 })}
        {field('position', 'Position or role', { autoComplete: 'organization-title', maxLength: 120, placeholder: 'e.g. Headteacher, Director, Bursar' })}
        {field('email', 'Email address', { type: 'email', autoComplete: 'email', maxLength: 200 })}
        {field('phone', 'Telephone number', { type: 'tel', autoComplete: 'tel', maxLength: 60 })}
        {field('location', 'School location', { maxLength: 200, placeholder: 'Town or district, country' })}
        <div>
          <label htmlFor={fid('learners')} className={label}>Number of learners <span className="text-red-700" aria-hidden="true">*</span></label>
          <select {...a('learners')} required value={f.learners} onChange={(e) => set('learners', e.target.value)} className={cls('learners')}>
            <option value="">Choose…</option>
            {enquiryOptions.learners.map((o) => <option key={o}>{o}</option>)}
          </select>
          {err('learners')}
        </div>
        <div>
          <label htmlFor={fid('curriculum')} className={label}>Curriculum currently used <span className="text-red-700" aria-hidden="true">*</span></label>
          <select {...a('curriculum')} required value={f.curriculum} onChange={(e) => set('curriculum', e.target.value)} className={cls('curriculum')}>
            <option value="">Choose…</option>
            {enquiryOptions.curricula.map((o) => <option key={o}>{o}</option>)}
          </select>
          {err('curriculum')}
        </div>
      </div>

      <fieldset className="mt-6" aria-describedby={errors.interests ? `${fid('interests')}-error` : undefined}>
        <legend className={label}>Main areas of interest <span className="text-red-700" aria-hidden="true">*</span></legend>
        <div id={fid('interests')} tabIndex={-1} className="grid gap-2 sm:grid-cols-2">
          {enquiryOptions.interests.map((i) => (
            <label key={i} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm transition-colors ${
              f.interests.includes(i) ? 'border-skulora-teal bg-skulora-teal-50 text-navy-900' : 'border-slate-200 text-ink hover:border-slate-300'
            }`}>
              <input type="checkbox" checked={f.interests.includes(i)} onChange={() => toggleInterest(i)} className="h-4 w-4 accent-[#0B7A6F]" />
              {i}
            </label>
          ))}
        </div>
        {err('interests')}
      </fieldset>

      <div className="mt-6">
        <label htmlFor={fid('notes')} className={label}>Additional message <span className="font-normal text-ink-subtle">(optional)</span></label>
        <textarea id={fid('notes')} name="notes" rows={4} maxLength={3000} value={f.notes} onChange={(e) => set('notes', e.target.value)}
          placeholder="Tell us about your school, current systems or anything you would like to see in the demonstration."
          className={`${input} border-slate-300`} />
      </div>

      {/* Honeypot: hidden from people, filled in by bots. */}
      <div className="hidden" aria-hidden="true">
        <label>Leave this field empty <input type="text" name="botcheck" tabIndex={-1} autoComplete="off" value={f.botcheck} onChange={(e) => set('botcheck', e.target.value)} /></label>
      </div>

      <div className="mt-6">
        <label htmlFor={fid('consent')} className="flex items-start gap-3 text-sm text-ink-muted">
          <input type="checkbox" {...a('consent')} checked={f.consent} onChange={(e) => set('consent', e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0B7A6F]" />
          <span>
            I agree that KJT TECHNOLOGIES may use these details to respond to this request, as described in the{' '}
            <Link to="/privacy-policy" className="font-medium text-skulora-teal-700 underline underline-offset-2">privacy policy</Link>.
          </span>
        </label>
        {err('consent')}
      </div>

      {status === 'error' && (
        <div role="alert" className="mt-6 flex gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertCircle className="h-5 w-5 flex-shrink-0" aria-hidden="true" /> {message}
        </div>
      )}

      <button type="submit" disabled={status === 'sending'}
        className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-skulora-navy px-6 text-base font-semibold text-white transition-colors hover:bg-skulora-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-skulora-teal focus-visible:ring-offset-2 disabled:opacity-70 sm:w-auto">
        {status === 'sending' ? (<><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Sending…</>) : 'Request a demonstration'}
      </button>
    </form>
  );
};

/**
 * =====================================================================
 * NEWSLETTER SIGN-UP FORM — KJT TECHNOLOGIES
 * =====================================================================
 * Submits to /api/newsletter-subscribe (see api/newsletter-subscribe.ts),
 * which stores the address in Supabase and optionally sends a welcome
 * email. Messages shown here reflect the real server response:
 *   - "subscribed" / "resubscribed" / "already_subscribed"
 *   - whether a welcome email was actually sent
 * =====================================================================
 */

import React, { useId, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { subscribeToNewsletter, type NewsletterResult } from '../../services/emailService';

interface NewsletterFormProps {
  /** "dark" when the form sits on a navy background. */
  theme?: 'dark' | 'light';
  /** Where the form is placed — stored with the subscriber for reporting. */
  source?: 'footer' | 'homepage' | 'blog' | 'article' | 'website';
  className?: string;
}

export const NewsletterForm: React.FC<NewsletterFormProps> = ({ theme = 'light', source = 'website', className = '' }) => {
  const id = useId();
  const [email, setEmail] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<NewsletterResult | null>(null);
  const dark = theme === 'dark';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setResult(null);
    const res = await subscribeToNewsletter(email, { source, honeypot });
    setResult(res);
    setLoading(false);
    if (res.success) setEmail('');
  };

  let successText = '';
  if (result?.success) {
    if (result.status === 'already_subscribed') {
      successText = 'This email address is already subscribed. Thank you for following us.';
    } else if (result.welcomeEmailSent) {
      successText = 'You are subscribed. A welcome email is on its way — please check your inbox.';
    } else {
      successText = 'You are subscribed. Thank you — we will be in touch with our next update.';
    }
  }

  return (
    <div className={`w-full ${className}`}>
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5" aria-describedby={`${id}-msg`}>
        <label htmlFor={`${id}-email`} className="sr-only">
          Email address
        </label>
        <input
          id={`${id}-email`}
          type="email"
          name="email"
          required
          maxLength={254}
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (result && !result.success) setResult(null);
          }}
          placeholder="Your email address"
          disabled={loading}
          className={`min-w-0 flex-1 rounded-md px-3.5 py-2.5 text-[0.9375rem] transition focus:outline-none focus:ring-2 disabled:opacity-70 ${
            dark
              ? 'bg-white/5 border border-white/20 text-white placeholder:text-slate-400 focus:border-accent-300 focus:ring-accent-300/30'
              : 'bg-white border border-slate-300 text-ink placeholder:text-slate-400 focus:border-brand-600 focus:ring-brand-600/20'
          }`}
        />
        {/* Honeypot: hidden from people and assistive tech, attractive to bots */}
        <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
          <label htmlFor={`${id}-website`}>Website</label>
          <input
            id={`${id}-website`}
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-brand-600 px-5 py-2.5 text-[0.9375rem] font-semibold text-white hover:bg-brand-700 disabled:opacity-70 transition-colors flex-shrink-0"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          {loading ? 'Subscribing…' : 'Subscribe'}
        </button>
      </form>

      <div id={`${id}-msg`} role="status" aria-live="polite" className="mt-2.5 min-h-[1.25rem]">
        {result?.success && (
          <p className={`flex items-start gap-2 text-sm ${dark ? 'text-emerald-300' : 'text-emerald-700'}`}>
            <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
            {successText}
          </p>
        )}
        {result && !result.success && (
          <p className={`flex items-start gap-2 text-sm ${dark ? 'text-rose-300' : 'text-rose-700'}`}>
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
            {result.error}
          </p>
        )}
        {!result && (
          <p className={`text-sm ${dark ? 'text-slate-400' : 'text-ink-subtle'}`}>
            We respect your privacy. Unsubscribe with one click at any time.
          </p>
        )}
      </div>
    </div>
  );
};

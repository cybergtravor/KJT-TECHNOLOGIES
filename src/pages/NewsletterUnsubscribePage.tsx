/**
 * /newsletter/unsubscribe?token=…  — linked from every newsletter email.
 * The visitor confirms with a button (a POST), so email link scanners that
 * pre-fetch URLs cannot unsubscribe anyone by accident.
 */
import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { SEOHead } from '../components/common/SEOHead';
import { unsubscribeFromNewsletter } from '../services/emailService';
import { useCompany } from '../lib/siteContent';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const NewsletterUnsubscribePage: React.FC = () => {
  const companyConfig = useCompany();
  const [params] = useSearchParams();
  const token = (params.get('token') || '').trim();
  const validToken = UUID.test(token);
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const confirm = async () => {
    setState('loading');
    const res = await unsubscribeFromNewsletter(token);
    if (res.success) {
      setState('done');
      setMessage(
        res.status === 'already_unsubscribed'
          ? 'This email address was already unsubscribed. You will not receive further newsletters.'
          : 'You have been unsubscribed. You will not receive further newsletters from us.'
      );
    } else {
      setState('error');
      setMessage(res.error || 'Something went wrong. Please try again.');
    }
  };

  return (
    <section className="section-y bg-surface-muted">
      <SEOHead title="Newsletter preferences" description="Manage your KJT TECHNOLOGIES newsletter subscription." canonicalPath="/newsletter/unsubscribe" noIndex />
      <div className="container-page">
        <div className="mx-auto max-w-lg rounded-lg border border-line bg-white p-8 sm:p-10">
          <h1 className="text-2xl font-semibold text-navy-900">Unsubscribe from our newsletter</h1>

          {!validToken && (
            <p className="mt-4 text-ink-muted">
              This link is incomplete or invalid. Please use the unsubscribe link from one of our emails, or contact us at{' '}
              <a className="text-brand-600 underline" href={`mailto:${companyConfig.contact.primaryEmail}`}>
                {companyConfig.contact.primaryEmail}
              </a>{' '}
              and we will remove you.
            </p>
          )}

          {validToken && state !== 'done' && (
            <>
              <p className="mt-4 text-ink-muted">
                Click the button below to stop receiving the KJT TECHNOLOGIES newsletter.
              </p>
              <button
                type="button"
                onClick={confirm}
                disabled={state === 'loading'}
                className="mt-6 inline-flex items-center gap-2 rounded-md bg-navy-900 px-5 py-2.5 font-semibold text-white hover:bg-navy-800 disabled:opacity-70"
              >
                {state === 'loading' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {state === 'loading' ? 'Processing…' : 'Unsubscribe'}
              </button>
            </>
          )}

          <div role="status" aria-live="polite">
            {state === 'done' && (
              <p className="mt-6 flex items-start gap-2 text-emerald-700">
                <CheckCircle2 className="mt-0.5 h-5 w-5 flex-shrink-0" aria-hidden="true" /> {message}
              </p>
            )}
            {state === 'error' && (
              <p className="mt-4 flex items-start gap-2 text-rose-700">
                <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" aria-hidden="true" /> {message}
              </p>
            )}
          </div>

          <p className="mt-8 text-sm">
            <Link to="/" className="text-brand-600 hover:text-brand-700">
              ← Back to the homepage
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
};

/**
 * Privacy notice and analytics consent.
 *
 * Without a Google Analytics 4 measurement ID (Admin → SEO) the site uses no
 * analytics at all and this shows a short notice about essential storage.
 * With an ID, visitors choose: Google Analytics is loaded ONLY after they
 * accept, and never for the admin area. Declining is remembered.
 */
import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSiteContent } from '../../lib/siteContent';

const STORAGE_KEY = 'kjt_cookie_consent';
type Choice = 'acknowledged' | 'analytics' | 'essential';
const GA_ID = /^G-[A-Z0-9]{4,20}$/;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function loadGa(id: string) {
  if (window.gtag || document.getElementById('kjt-ga4')) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag('js', new Date());
  // Page views are sent on route changes below (single-page app).
  window.gtag('config', id, { send_page_view: false, anonymize_ip: true });
  const s = document.createElement('script');
  s.id = 'kjt-ga4';
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(s);
}

export const CookieConsent: React.FC = () => {
  const { content, loaded } = useSiteContent();
  const gaId = GA_ID.test(content.seo.ga4MeasurementId) ? content.seo.ga4MeasurementId : '';
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');
  const [choice, setChoice] = useState<Choice | null>(() => (localStorage.getItem(STORAGE_KEY) as Choice | null) || null);
  const [visible, setVisible] = useState(false);

  // Ask again if analytics was added after the visitor only saw the essential-storage notice.
  const needsAnswer = gaId ? choice !== 'analytics' && choice !== 'essential' : !choice;

  useEffect(() => {
    if (!loaded || isAdmin || !needsAnswer) return;
    const t = window.setTimeout(() => setVisible(true), 1200);
    return () => window.clearTimeout(t);
  }, [loaded, isAdmin, needsAnswer]);

  const analyticsOn = Boolean(gaId) && choice === 'analytics' && !isAdmin;
  useEffect(() => {
    if (analyticsOn) loadGa(gaId);
  }, [analyticsOn, gaId]);
  useEffect(() => {
    if (analyticsOn && window.gtag) {
      window.gtag('event', 'page_view', { page_path: location.pathname, page_location: window.location.href, page_title: document.title });
    }
  }, [analyticsOn, location.pathname]);

  if (!visible || isAdmin) return null;

  const decide = (c: Choice) => {
    localStorage.setItem(STORAGE_KEY, c);
    setChoice(c);
    setVisible(false);
  };

  return (
    <div
      role="region"
      aria-label={gaId ? 'Cookie choices' : 'Privacy notice'}
      className="fixed inset-x-3 bottom-3 sm:inset-x-auto sm:left-6 sm:bottom-6 sm:max-w-sm z-50 rounded-lg border border-line bg-white p-4 shadow-[0_8px_30px_rgba(11,31,58,0.15)]"
    >
      <p className="text-sm leading-relaxed text-ink-muted">
        {gaId
          ? 'With your permission we use Google Analytics to understand which pages are useful. It is not used for advertising. Essential storage keeps the site working either way.'
          : 'We only use essential browser storage to make this website work. We do not use advertising or tracking cookies.'}{' '}
        <Link to="/privacy-policy" className="text-brand-600 underline underline-offset-2">
          Privacy policy
        </Link>
      </p>
      {gaId ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => decide('essential')}
            className="rounded-md border border-line px-3 py-2 text-sm font-semibold text-navy-900 hover:bg-slate-50"
          >
            Essential only
          </button>
          <button
            type="button"
            onClick={() => decide('analytics')}
            className="rounded-md bg-navy-900 px-3 py-2 text-sm font-semibold text-white hover:bg-navy-800"
          >
            Allow analytics
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => decide('acknowledged')}
          className="mt-3 w-full rounded-md bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800"
        >
          OK, got it
        </button>
      )}
    </div>
  );
};

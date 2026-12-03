/**
 * Privacy notice. The site does not use advertising or analytics cookies;
 * it only stores essential preferences in the browser (e.g. this notice,
 * staff login sessions). Update the wording here if analytics are added.
 */
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const STORAGE_KEY = 'kjt_cookie_consent';

export const CookieConsent: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem(STORAGE_KEY)) {
      const t = window.setTimeout(() => setVisible(true), 1200);
      return () => window.clearTimeout(t);
    }
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    localStorage.setItem(STORAGE_KEY, 'acknowledged');
    setVisible(false);
  };

  return (
    <div
      role="region"
      aria-label="Privacy notice"
      className="fixed inset-x-3 bottom-3 sm:inset-x-auto sm:left-6 sm:bottom-6 sm:max-w-sm z-50 rounded-lg border border-line bg-white p-4 shadow-[0_8px_30px_rgba(11,31,58,0.15)]"
    >
      <p className="text-sm leading-relaxed text-ink-muted">
        We only use essential browser storage to make this website work. We do not use advertising or tracking cookies.{' '}
        <Link to="/privacy-policy" className="text-brand-600 underline underline-offset-2">
          Privacy policy
        </Link>
      </p>
      <button
        type="button"
        onClick={dismiss}
        className="mt-3 w-full rounded-md bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800"
      >
        OK, got it
      </button>
    </div>
  );
};

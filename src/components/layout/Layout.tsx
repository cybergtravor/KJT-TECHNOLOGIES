import React, { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ArrowUp } from 'lucide-react';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { CookieConsent } from '../common/CookieConsent';
import { WhatsAppButton } from '../common/WhatsAppButton';
import { SiteContentProvider } from '../../lib/siteContent';
import { initInteractions } from '../../lib/interactions';

export const Layout: React.FC = () => {
  const { pathname, hash } = useLocation();
  const [showBackToTop, setShowBackToTop] = useState(false);

  // Start every new page at the top, or at #section when the link names one. Pages are
  // lazy-loaded, so the target is looked for for up to ~3 s after navigation.
  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      return;
    }
    let tries = 0;
    let timer = 0;
    const find = () => {
      const el = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (el) el.scrollIntoView({ block: 'start' });
      else if (tries++ < 30) timer = window.setTimeout(find, 100);
    };
    find();
    return () => window.clearTimeout(timer);
  }, [pathname, hash]);

  // Scroll reveal, card tilt, magnetic buttons (all off under reduced motion).
  useEffect(() => initInteractions(), []);

  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 600);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <SiteContentProvider>
    <div className="min-h-screen flex flex-col bg-white text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:text-navy-900 focus:shadow"
      >
        Skip to main content
      </a>
      <Navbar />

      <main id="main-content" className="flex-grow">
        <Suspense
          fallback={
            <div className="min-h-[60vh] flex items-center justify-center" role="status">
              <span className="h-6 w-6 rounded-full border-2 border-slate-300 border-t-brand-600 animate-spin" />
              <span className="sr-only">Loading…</span>
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>

      <Footer />
      <CookieConsent />

      {/* Floating actions */}
      <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end gap-3 pointer-events-none">
        {showBackToTop && (
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="pointer-events-auto w-10 h-10 rounded-full bg-white text-navy-900 border border-line shadow-md flex items-center justify-center hover:bg-slate-50"
            aria-label="Back to top"
          >
            <ArrowUp className="w-5 h-5" />
          </button>
        )}
        <WhatsAppButton />
      </div>
    </div>
    </SiteContentProvider>
  );
};

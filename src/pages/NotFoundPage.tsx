import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/common/Button';
import { useCompany } from '../lib/siteContent';
import { SEOHead } from '../components/common/SEOHead';

const popular = [
  { to: '/services', label: 'All services' },
  { to: '/request-quote', label: 'Request a quote' },
  { to: '/book-consultation', label: 'Book a consultation' },
  { to: '/blog', label: 'Insights' },
  { to: '/contact', label: 'Contact us' },
];

export const NotFoundPage: React.FC = () => {
  const companyConfig = useCompany();
  return (
  <section className="container-page flex min-h-[60vh] flex-col justify-center py-20">
    <SEOHead title="Page not found" description="The page you requested could not be found." noIndex />
    <p className="eyebrow">Error 404</p>
    <h1 className="mt-3 text-3xl font-semibold text-navy-900 sm:text-4xl">We couldn't find that page</h1>
    <p className="mt-4 max-w-xl text-lg text-ink-muted">
      The page may have moved or the link may be incorrect. Try one of these instead, or contact us at{' '}
      <a href={`mailto:${companyConfig.contact.primaryEmail}`} className="text-brand-600 underline underline-offset-2 break-all">
        {companyConfig.contact.primaryEmail}
      </a>
      .
    </p>
    <div className="mt-8 flex flex-wrap gap-3">
      <Button to="/" variant="primary">
        Go to the homepage
      </Button>
      <Button to="/services" variant="outline">
        Explore services
      </Button>
    </div>
    <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-[0.9375rem]">
      {popular.map((l) => (
        <li key={l.to}>
          <Link to={l.to} className="text-brand-600 hover:text-brand-700">
            {l.label}
          </Link>
        </li>
      ))}
    </ul>
  </section>
);
};

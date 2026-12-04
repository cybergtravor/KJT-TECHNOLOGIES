import React from 'react';
import { Phone } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import { Button } from '../common/Button';
import { useSiteContent } from '../../lib/siteContent';

/** Closing call-to-action used on the homepage and service pages. */
export const CTASection: React.FC<{ title?: string; text?: string }> = (props) => {
  const { content, company: companyConfig } = useSiteContent();
  // Pages may pass their own wording; otherwise the CMS text is used.
  const title = props.title ?? content.home_cta.title;
  const text = props.text ?? content.home_cta.text;
  return (
  <section className="bg-navy-900 text-white">
    <div className="container-page section-y grid gap-10 lg:grid-cols-12 lg:items-center">
      <div className="lg:col-span-7">
        <h2 className="text-2xl sm:text-3xl font-semibold leading-tight">{title}</h2>
        <p className="mt-4 max-w-2xl text-lg text-slate-300">{text}</p>
        <div className="mt-8 flex flex-col gap-3 min-[420px]:flex-row">
          <Button to="/request-quote" size="lg">
            Request a quote
          </Button>
          <Button to="/book-consultation" variant="outline-white" size="lg">
            Book a consultation
          </Button>
        </div>
      </div>
      <div className="lg:col-span-5 lg:border-l lg:border-white/10 lg:pl-10 space-y-5">
        <p className="text-sm font-semibold uppercase tracking-wide text-slate-400">Prefer to talk?</p>
        <a
          href={`tel:${companyConfig.contact.primaryPhone.replace(/[^+\d]/g, '')}`}
          className="flex items-center gap-3 text-xl font-semibold hover:text-accent-300"
        >
          <Phone className="h-5 w-5 text-accent-400" aria-hidden="true" />
          {companyConfig.contact.displayPhone}
        </a>
        <a
          href={companyConfig.contact.whatsappLink}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 text-lg hover:text-accent-300"
        >
          <span className="text-[#25D366]">
            <FaWhatsapp size={20} />
          </span>
          Message us on WhatsApp
        </a>
        <p className="text-sm text-slate-400">{companyConfig.businessHours.weekdays}</p>
      </div>
    </div>
  </section>
);
};

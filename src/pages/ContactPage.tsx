/**
 * =====================================================================
 * CONTACT — KJT TECHNOLOGIES
 * =====================================================================
 * Contact details come from src/config/company.ts.
 * The enquiry form (ContactForm) is stored in the CMS (POST /api/contact-enquiry)
 * and, when configured, also emailed through Web3Forms.
 * =====================================================================
 */

import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Calendar, Clock, FileText, Mail, MapPin, Phone } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa6';
import { ContactForm } from '../components/common/ContactForm';
import { PageHeader } from '../components/common/PageHeader';
import { SocialMediaIcons } from '../components/common/SocialMediaIcons';
import { SEOHead } from '../components/common/SEOHead';
import { useCompany } from '../lib/siteContent';

const tel = (n: string) => `tel:${n.replace(/[^+\d]/g, '')}`;

export const ContactPage: React.FC = () => {
  const companyConfig = useCompany();
  // /contact?subject=… pre-fills the subject (e.g. "Skulora — Request a demonstration").
  const [params] = useSearchParams();
  const presetSubject = (params.get('subject') || '').replace(/[\u0000-\u001f]/g, '').slice(0, 200);
  const { contact, address, businessHours, maps } = companyConfig;
  const waHref = `https://wa.me/${contact.whatsappNumber.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
    'Hello KJT TECHNOLOGIES, I would like to ask about your services.'
  )}`;
  // Map of the address entered in CMS → Website content → Contact details (no stored coordinates).
  const mapSrc = maps.embedUrl || (address.fullFormatted ? `https://www.google.com/maps?q=${encodeURIComponent(address.fullFormatted)}&output=embed` : '');
  const emails = Array.from(new Set([contact.primaryEmail, contact.supportEmail].filter(Boolean)));

  return (
    <>
      <SEOHead
        title="Contact Us — Phone, WhatsApp and Email"
        description="Contact KJT TECHNOLOGIES in Uganda by phone, WhatsApp or email for software, cybersecurity, networking, CCTV and IT support enquiries."
        canonicalPath="/contact"
        breadcrumbs={[
          { name: 'Home', item: '/' },
          { name: 'Contact', item: '/contact' },
        ]}
        customSchema={{
          '@type': 'ContactPage',
          mainEntity: {
            '@type': 'LocalBusiness',
            name: companyConfig.name,
            telephone: contact.primaryPhone,
            email: contact.primaryEmail,
            address: {
              '@type': 'PostalAddress',
              streetAddress: address.street,
              addressLocality: address.city,
              addressCountry: address.country,
            },
          },
        }}
      />

      <PageHeader
        title="Contact us"
        breadcrumbs={[{ label: 'Contact' }]}
        intro="Tell us what you need and we will get back to you. For a detailed proposal, use the quotation form; to talk it through first, book a consultation."
      />

      <div className="container-page py-14 sm:py-20 grid gap-12 lg:grid-cols-12">
        {/* Contact details */}
        <div className="lg:col-span-5 space-y-8 min-w-0">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <Link
              to="/request-quote"
              className="group rounded-lg border border-line bg-white p-5 hover:border-brand-600/50"
            >
              <FileText className="h-5 w-5 text-brand-600" aria-hidden="true" />
              <h2 className="mt-3 font-semibold text-navy-900 group-hover:text-brand-600">Request a quote</h2>
              <p className="mt-1 text-sm text-ink-muted">A step-by-step form for project details, budget, timeline and files.</p>
              <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-600">
                Start <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </Link>
            <Link
              to="/book-consultation"
              className="group rounded-lg border border-line bg-white p-5 hover:border-brand-600/50"
            >
              <Calendar className="h-5 w-5 text-brand-600" aria-hidden="true" />
              <h2 className="mt-3 font-semibold text-navy-900 group-hover:text-brand-600">Book a consultation</h2>
              <p className="mt-1 text-sm text-ink-muted">Choose a time to meet online or in person (East Africa Time).</p>
              <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-600">
                Book <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </Link>
          </div>

          <div className="divide-y divide-line rounded-lg border border-line bg-white">
            <div className="flex gap-4 p-5">
              <Phone className="mt-0.5 h-5 w-5 flex-shrink-0 text-brand-600" aria-hidden="true" />
              <div>
                <p className="text-sm text-ink-subtle">Phone</p>
                <div className="mt-0.5 flex flex-col font-medium text-navy-900">
                  <a href={tel(contact.primaryPhone)} className="hover:text-brand-600">
                    {contact.displayPhone}
                  </a>
                  {contact.secondaryPhone && (
                    <a href={tel(contact.secondaryPhone)} className="hover:text-brand-600">
                      {contact.secondaryPhone}
                    </a>
                  )}
                </div>
              </div>
            </div>
            <div className="flex gap-4 p-5">
              <span className="mt-0.5 flex-shrink-0 text-[#1f9d55]">
                <FaWhatsapp size={20} />
              </span>
              <div>
                <p className="text-sm text-ink-subtle">WhatsApp</p>
                <div className="mt-0.5">
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-navy-900 hover:text-brand-600"
                  >
                    +{contact.whatsappNumber.replace(/[^0-9]/g, '')} — start a chat
                  </a>
                </div>
              </div>
            </div>
            <div className="flex gap-4 p-5 min-w-0">
              <Mail className="mt-0.5 h-5 w-5 flex-shrink-0 text-brand-600" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm text-ink-subtle">Email</p>
                <div className="mt-0.5 flex flex-col font-medium text-navy-900">
                  {emails.map((e) => (
                    <a key={e} href={`mailto:${e}`} className="break-all hover:text-brand-600">
                      {e}
                    </a>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex gap-4 p-5">
              <MapPin className="mt-0.5 h-5 w-5 flex-shrink-0 text-brand-600" aria-hidden="true" />
              <div>
                <p className="text-sm text-ink-subtle">Office</p>
                <div className="mt-0.5 text-navy-900">{address.fullFormatted}</div>
                <div className="mt-1 text-sm text-ink-muted">Visits by appointment.</div>
              </div>
            </div>
            <div className="flex gap-4 p-5">
              <Clock className="mt-0.5 h-5 w-5 flex-shrink-0 text-brand-600" aria-hidden="true" />
              <div>
                <p className="text-sm text-ink-subtle">Business hours</p>
                <div className="mt-0.5 text-navy-900">{businessHours.weekdays}</div>
                <div className="text-navy-900">{businessHours.saturday}</div>
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-navy-900">Follow us</h2>
            <div className="mt-3">
              <SocialMediaIcons />
            </div>
          </div>
        </div>

        {/* Form */}
        <div className="lg:col-span-7 min-w-0">
          <ContactForm key={presetSubject} defaultSubject={presetSubject} />
        </div>
      </div>

      {mapSrc && (
        <section className="border-t border-line bg-surface-muted" aria-labelledby="map-heading">
          <div className="container-page py-14">
            <h2 id="map-heading" className="text-2xl font-semibold text-navy-900">
              {maps.locationLabel || 'Find us'}
            </h2>
            <div className="mt-6 h-80 overflow-hidden rounded-lg border border-line bg-slate-200 sm:h-96">
              <iframe
                title={`${companyConfig.name} location map`}
                src={mapSrc}
                width="100%"
                height="100%"
                style={{ border: 0 }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-full w-full"
              />
            </div>
          </div>
        </section>
      )}
    </>
  );
};

/**
 * =====================================================================
 * SERVICE DETAIL — KJT TECHNOLOGIES
 * =====================================================================
 * Content for every service comes from src/data/servicesData.ts.
 * Old or short URLs are mapped through `slugAliases` below.
 * =====================================================================
 */

import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowRight, Check, Clock, Phone, Tag } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa6';
import { servicesData } from '../data/servicesData';
import { serviceCategories } from '../data/serviceCategories';
import { ContactForm } from '../components/common/ContactForm';
import { Button } from '../components/common/Button';
import { ServiceIcon } from '../components/common/ServiceIcon';
import { SmartImage } from '../components/common/SmartImage';
import { PageHeader } from '../components/common/PageHeader';
import { CTASection } from '../components/home/CTASection';
import { SEOHead } from '../components/common/SEOHead';
import { useCompany } from '../lib/siteContent';
import { NotFoundPage } from './NotFoundPage';
import { seoConfig } from '../config/seo';

// Friendly or legacy URLs that should resolve to a canonical service
const slugAliases: Record<string, string> = {
  'web-development': 'website-design-and-development',
  'web-app-development': 'web-application-development',
  cybersecurity: 'cybersecurity-services',
  'cctv-installation': 'cctv-and-security-camera-installation',
  'data-protection': 'data-protection-and-backup-solutions',
  'data-backup': 'data-protection-and-backup-solutions',
  networking: 'computer-networking',
  hosting: 'domain-registration-and-web-hosting',
  seo: 'search-engine-optimization',
  'ui-ux': 'ui-ux-design',
  'biometric-systems': 'access-control-and-biometric-systems',
  consulting: 'digital-transformation-consulting',
};

const SectionTitle: React.FC<{ id: string; children: React.ReactNode }> = ({ id, children }) => (
  <h2 id={id} className="text-2xl font-semibold text-navy-900">
    {children}
  </h2>
);

export const ServiceDetailPage: React.FC = () => {
  const companyConfig = useCompany();
  const { slug = '' } = useParams<{ slug: string }>();
  const resolved = slugAliases[slug] || slug;
  const service = servicesData.find((s) => s.slug === resolved || s.id === resolved);

  if (!service) return <NotFoundPage />;

  const category = serviceCategories.find((c) => c.items.some((i) => i.slug === service.slug));
  const waNumber = companyConfig.contact.whatsappNumber.replace(/[^0-9]/g, '');
  const waHref = `https://wa.me/${waNumber}?text=${encodeURIComponent(
    `Hello KJT TECHNOLOGIES, I would like to ask about your ${service.title} service.`
  )}`;
  const telHref = `tel:${companyConfig.contact.primaryPhone.replace(/[^+\d]/g, '')}`;

  const related = (service.relatedServices || [])
    .map((r) => servicesData.find((s) => s.slug === r || s.id === r))
    .filter((s): s is typeof service => Boolean(s) && s!.slug !== service.slug)
    .slice(0, 3);
  const displayRelated =
    related.length > 0
      ? related
      : servicesData
          .filter((s) => s.slug !== service.slug && category?.items.some((i) => i.slug === s.slug))
          .slice(0, 3);

  return (
    <>
      <SEOHead
        title={`${service.title} in Uganda`}
        description={service.shortDescription}
        canonicalPath={`/services/${service.slug}`}
        ogImage={service.image}
        breadcrumbs={[
          { name: 'Home', item: '/' },
          { name: 'Services', item: '/services' },
          { name: service.title, item: `/services/${service.slug}` },
        ]}
        customSchema={{
          '@type': 'Service',
          name: service.title,
          description: service.shortDescription,
          serviceType: service.badge,
          areaServed: 'Uganda',
          provider: {
            '@type': 'LocalBusiness',
            name: companyConfig.name,
            telephone: companyConfig.contact.primaryPhone,
            url: seoConfig.siteUrl,
          },
        }}
      />

      <PageHeader
        title={service.title}
        eyebrow={category?.name || service.badge}
        breadcrumbs={[{ label: 'Services', to: '/services' }, { label: service.title }]}
        intro={
          <>
            <p className="font-medium text-navy-900">{service.tagline}</p>
            <p className="mt-3">{service.shortDescription}</p>
          </>
        }
        aside={
          <SmartImage
            src={service.image}
            alt={service.imageAlt || service.title}
            width={1200}
            height={800}
            priority
            wrapperClassName="aspect-[3/2] rounded-lg"
          />
        }
      >
        <div className="mt-8 flex flex-wrap gap-3">
          <Button to={`/request-quote?service=${service.slug}`} variant="primary">
            Request a quote
          </Button>
          <Button to={`/book-consultation?service=${service.slug}`} variant="outline">
            Book a consultation
          </Button>
        </div>
        {(service.deliveryTimeframe || service.pricingRange) && (
          <dl className="mt-8 flex flex-wrap gap-x-8 gap-y-3 text-sm">
            {service.deliveryTimeframe && (
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-brand-600" aria-hidden="true" />
                <dt className="text-ink-subtle">Typical timeframe:</dt>
                <dd className="font-medium text-ink">{service.deliveryTimeframe}</dd>
              </div>
            )}
            {service.pricingRange && (
              <div className="flex items-center gap-2">
                <Tag className="h-4 w-4 text-brand-600" aria-hidden="true" />
                <dt className="text-ink-subtle">Pricing:</dt>
                <dd className="font-medium text-ink">{service.pricingRange}</dd>
              </div>
            )}
          </dl>
        )}
      </PageHeader>

      <div className="container-page py-14 sm:py-20 grid gap-14 lg:grid-cols-12">
        {/* Main column */}
        <div className="lg:col-span-8 space-y-16 min-w-0">
          <section aria-labelledby="overview">
            <SectionTitle id="overview">Overview</SectionTitle>
            <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-muted">{service.detailedDescription}</p>
          </section>

          {service.keyBenefits.length > 0 && (
            <section aria-labelledby="benefits">
              <SectionTitle id="benefits">Key benefits</SectionTitle>
              <dl className="mt-6 grid gap-6 sm:grid-cols-2">
                {service.keyBenefits.map((b) => (
                  <div key={b.title} className="border-l-2 border-brand-600 pl-4">
                    <dt className="font-semibold text-navy-900">{b.title}</dt>
                    <dd className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-muted">{b.description}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {service.whatIsIncluded.length > 0 && (
            <section aria-labelledby="included">
              <SectionTitle id="included">What is included</SectionTitle>
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {service.whatIsIncluded.map((item) => (
                  <li key={item} className="flex gap-3 text-[0.9375rem] leading-relaxed text-ink">
                    <Check className="mt-1 h-4 w-4 flex-shrink-0 text-brand-600" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {service.workingProcess.length > 0 && (
            <section aria-labelledby="process">
              <SectionTitle id="process">How we deliver it</SectionTitle>
              <ol className="mt-6 space-y-6">
                {service.workingProcess.map((step, i) => (
                  <li key={step.title} className="flex gap-4">
                    <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-brand-600 text-sm font-semibold text-brand-600">
                      {i + 1}
                    </span>
                    <div>
                      <h3 className="font-semibold text-navy-900">{step.title}</h3>
                      <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink-muted">{step.description}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {service.suitableCustomers.length > 0 && (
            <section aria-labelledby="suitable">
              <SectionTitle id="suitable">Who this is for</SectionTitle>
              <ul className="mt-6 flex flex-wrap gap-2">
                {service.suitableCustomers.map((c) => (
                  <li key={c} className="rounded-full border border-line bg-surface-muted px-3.5 py-1.5 text-sm text-ink">
                    {c}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {service.techStack && service.techStack.length > 0 && (
            <section aria-labelledby="tech">
              <SectionTitle id="tech">Technologies we use</SectionTitle>
              <p className="mt-4 text-[0.9375rem] text-ink-muted">{service.techStack.join(' · ')}</p>
            </section>
          )}
        </div>

        {/* Sidebar */}
        <aside className="lg:col-span-4 space-y-6 min-w-0">
          <div className="rounded-lg border border-line bg-white p-6">
            <h2 className="text-lg font-semibold text-navy-900">Talk to us about this service</h2>
            <p className="mt-2 text-[0.9375rem] text-ink-muted">
              Call or message us during business hours and we will advise on scope and next steps.
            </p>
            <div className="mt-5 space-y-3">
              <a
                href={telHref}
                className="flex items-center gap-3 rounded-md border border-line px-4 py-3 text-[0.9375rem] font-medium text-navy-900 hover:border-brand-600"
              >
                <Phone className="h-4 w-4 text-brand-600" aria-hidden="true" />
                {companyConfig.contact.primaryPhone}
              </a>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 rounded-md border border-line px-4 py-3 text-[0.9375rem] font-medium text-navy-900 hover:border-[#1f9d55]"
              >
                <span className="text-[#1f9d55]">
                  <FaWhatsapp size={16} />
                </span>
                Ask on WhatsApp
              </a>
            </div>
            <p className="mt-4 text-sm text-ink-subtle">{companyConfig.businessHours.weekdays}</p>
          </div>

          <div id="service-enquiry" className="lg:sticky lg:top-28">
            <ContactForm defaultService={service.title} />
          </div>
        </aside>
      </div>

      {displayRelated.length > 0 && (
        <section className="section-y bg-surface-muted border-t border-line" aria-labelledby="related">
          <div className="container-page">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <h2 id="related" className="text-2xl font-semibold text-navy-900">
                Related services
              </h2>
              <Link to="/services" className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700">
                All services <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {displayRelated.map((item) => (
                <Link
                  key={item.slug}
                  to={`/services/${item.slug}`}
                  className="group flex flex-col rounded-lg border border-line bg-white p-6 hover:border-brand-600/50"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-brand-50 text-brand-600">
                    <ServiceIcon name={item.iconName} className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-semibold text-navy-900 group-hover:text-brand-600">{item.title}</h3>
                  <p className="mt-2 flex-1 text-[0.9375rem] leading-relaxed text-ink-muted line-clamp-3">
                    {item.shortDescription}
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600">
                    Learn more <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <CTASection />
    </>
  );
};

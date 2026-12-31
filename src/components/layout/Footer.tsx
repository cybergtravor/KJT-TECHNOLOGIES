/**
 * =====================================================================
 * SITE FOOTER — KJT TECHNOLOGIES
 * =====================================================================
 * All contact details come from src/config/company.ts.
 * Social icons are hidden automatically when a link is left empty there.
 * =====================================================================
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone, Clock } from 'lucide-react';
import { FaFacebookF, FaInstagram, FaLinkedinIn, FaYoutube, FaXTwitter, FaTiktok, FaWhatsapp } from 'react-icons/fa6';
import { useCompany } from '../../lib/siteContent';
import { BrandLogo } from '../common/BrandLogo';
import { NewsletterForm } from '../common/NewsletterForm';
import { serviceCategories } from '../../data/serviceCategories';

const companyLinks = [
  { name: 'About us', path: '/about' },
  { name: 'Our founder', path: '/founder' },
  { name: 'Services', path: '/services' },
  { name: 'SKULORA school platform', path: '/products/skulora' },
  { name: 'Projects', path: '/projects' },
  { name: 'Insights & news', path: '/blog' },
  { name: 'FAQ', path: '/faq' },
  { name: 'Contact', path: '/contact' },
];

const getStarted = [
  { name: 'Request a quote', path: '/request-quote' },
  { name: 'Book a consultation', path: '/book-consultation' },
];

// One representative service from each category keeps the footer scannable
const featuredServices = serviceCategories.flatMap((c) => c.items.slice(0, 2));

const socials = [
  { key: 'facebook', label: 'Facebook', Icon: FaFacebookF },
  { key: 'linkedin', label: 'LinkedIn', Icon: FaLinkedinIn },
  { key: 'instagram', label: 'Instagram', Icon: FaInstagram },
  { key: 'twitter', label: 'X (Twitter)', Icon: FaXTwitter },
  { key: 'youtube', label: 'YouTube', Icon: FaYoutube },
  { key: 'tiktok', label: 'TikTok', Icon: FaTiktok },
] as const;

const headingClass = 'text-sm font-semibold text-white mb-4';
const linkClass = 'text-[0.9375rem] text-slate-300 hover:text-white transition-colors';

export const Footer: React.FC = () => {
  const companyConfig = useCompany();
  const year = new Date().getFullYear();
  const telHref = `tel:${companyConfig.contact.primaryPhone.replace(/[^+\d]/g, '')}`;

  return (
    <footer className="bg-navy-950 text-slate-300" aria-labelledby="footer-heading">
      <h2 id="footer-heading" className="sr-only">
        Footer
      </h2>

      {/* Newsletter band */}
      <div className="border-b border-white/10">
        <div className="container-page py-10 grid gap-6 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-lg font-semibold text-white">Practical IT and security insights</p>
            <p className="mt-1 text-[0.9375rem] text-slate-300 max-w-lg">
              Occasional articles and company news from KJT TECHNOLOGIES. No spam — unsubscribe at any time.
            </p>
          </div>
          <NewsletterForm theme="dark" source="footer" />
        </div>
      </div>

      <div className="container-page py-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-12">
        <div className="sm:col-span-2 lg:col-span-4 space-y-5">
          <BrandLogo variant="dark" size="md" />
          <p className="text-[0.9375rem] leading-relaxed text-slate-300 max-w-sm">{companyConfig.shortDescription}</p>
          <ul className="flex flex-wrap gap-2" aria-label="Social media">
            {socials.map(({ key, label, Icon }) => {
              const href = companyConfig.socialLinks[key];
              if (!href) return null;
              return (
                <li key={key}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${companyConfig.name} on ${label}`}
                    className="inline-flex w-9 h-9 items-center justify-center rounded-md border border-white/15 text-slate-300 hover:text-white hover:border-white/40 transition-colors"
                  >
                    <Icon size={16} />
                  </a>
                </li>
              );
            })}
          </ul>
        </div>

        <nav className="lg:col-span-2" aria-label="Company">
          <p className={headingClass}>Company</p>
          <ul className="space-y-2.5">
            {companyLinks.map((l) => (
              <li key={l.path}>
                <Link to={l.path} className={linkClass}>
                  {l.name}
                </Link>
              </li>
            ))}
            {getStarted.map((l) => (
              <li key={l.path}>
                <Link to={l.path} className={linkClass}>
                  {l.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav className="lg:col-span-3" aria-label="Services">
          <p className={headingClass}>Services</p>
          <ul className="space-y-2.5">
            {featuredServices.map((s) => (
              <li key={s.slug}>
                <Link to={`/services/${s.slug}`} className={linkClass}>
                  {s.title}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/services" className="text-[0.9375rem] font-medium text-accent-300 hover:text-white">
                All services →
              </Link>
            </li>
          </ul>
        </nav>

        <div className="lg:col-span-3">
          <p className={headingClass}>Contact</p>
          <ul className="space-y-3.5 text-[0.9375rem]">
            <li className="flex gap-3">
              <MapPin className="w-4 h-4 mt-1 flex-shrink-0 text-slate-400" aria-hidden="true" />
              <span>{companyConfig.address.fullFormatted}</span>
            </li>
            <li className="flex gap-3">
              <Phone className="w-4 h-4 mt-1 flex-shrink-0 text-slate-400" aria-hidden="true" />
              <span className="flex flex-col">
                <a href={telHref} className="inline-block py-1 hover:text-white">
                  {companyConfig.contact.primaryPhone}
                </a>
                <a
                  href={`tel:${companyConfig.contact.secondaryPhone.replace(/[^+\d]/g, '')}`}
                  className="inline-block py-1 hover:text-white"
                >
                  {companyConfig.contact.secondaryPhone}
                </a>
              </span>
            </li>
            <li className="flex gap-3">
              <span className="mt-1 flex-shrink-0 text-slate-400"><FaWhatsapp size={16} /></span>
              <a
                href={companyConfig.contact.whatsappLink}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white"
              >
                Chat on WhatsApp
              </a>
            </li>
            <li className="flex gap-3 min-w-0">
              <Mail className="w-4 h-4 mt-1 flex-shrink-0 text-slate-400" aria-hidden="true" />
              <a href={`mailto:${companyConfig.contact.primaryEmail}`} className="hover:text-white break-all">
                {companyConfig.contact.primaryEmail}
              </a>
            </li>
            <li className="flex gap-3">
              <Clock className="w-4 h-4 mt-1 flex-shrink-0 text-slate-400" aria-hidden="true" />
              <span className="flex flex-col">
                <span>{companyConfig.businessHours.weekdays}</span>
                <span>{companyConfig.businessHours.saturday}</span>
              </span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-page py-6 flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between text-sm text-slate-400">
          <p>
            &copy; {year} {companyConfig.legalName}. All rights reserved.
          </p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            <li>
              <Link to="/privacy-policy" className="hover:text-white">
                Privacy policy
              </Link>
            </li>
            <li>
              <Link to="/terms-and-conditions" className="hover:text-white">
                Terms and conditions
              </Link>
            </li>
            <li>
              <Link to="/admin/login" className="hover:text-white" rel="nofollow">
                Staff login
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
};

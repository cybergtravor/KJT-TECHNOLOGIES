/**
 * =====================================================================
 * SITE HEADER & NAVIGATION — KJT TECHNOLOGIES
 * =====================================================================
 * - Contact utility bar (tablet and up)
 * - Sticky header with the official logo. On the home page it starts in
 *   deep navy, continuous with the hero (colour-on-dark logo), and turns
 *   solid white with the full-colour logo once the page is scrolled.
 * - Services mega menu grouped into five categories (click, hover or
 *   keyboard; Escape and outside-click close it)
 * - Mobile drawer with an accordion for service categories
 *
 * EDIT MENU CONTENT: update src/data/serviceCategories.ts.
 * =====================================================================
 */

import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, Mail, Menu, Phone, X, ArrowRight } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import { useCompany } from '../../lib/siteContent';
import { BrandLogo } from '../common/BrandLogo';
import { serviceCategories } from '../../data/serviceCategories';

const navItems = [
  { name: 'Home', path: '/' },
  { name: 'About Us', path: '/about' },
  { name: 'Founder', path: '/founder' },
  { name: 'Services', path: '/services', isServices: true },
  { name: 'Solutions', path: '/solutions' },
  { name: 'Our Work', path: '/projects' },
  { name: 'Insights', path: '/blog' },
  { name: 'Contact', path: '/contact' },
];


export const Navbar: React.FC = () => {
  const companyConfig = useCompany();
  const telHref = `tel:${companyConfig.contact.primaryPhone.replace(/[^+\d]/g, '')}`;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [mobileServicesOpen, setMobileServicesOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const servicesRef = useRef<HTMLDivElement>(null);
  const hoverTimer = useRef<number | undefined>(undefined);
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close menus whenever the route changes
  useEffect(() => {
    setMobileOpen(false);
    setServicesOpen(false);
    setMobileServicesOpen(false);
  }, [location.pathname]);

  // Prevent background scrolling while the mobile drawer is open
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  useEffect(() => {
    const onPointer = (e: MouseEvent) => {
      if (servicesRef.current && !servicesRef.current.contains(e.target as Node)) setServicesOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setServicesOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const openWithHover = () => {
    window.clearTimeout(hoverTimer.current);
    setServicesOpen(true);
  };
  const closeWithHover = () => {
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => setServicesOpen(false), 150);
  };

  const servicesActive = location.pathname.startsWith('/services');
  // Product pages (/products/...) belong to the Solutions section of the menu.
  const inSection = (path: string) => path === '/solutions' && location.pathname.startsWith('/products');
  // Blend into the navy hero on the home page until the visitor scrolls or opens a menu.
  const overHero = location.pathname === '/' && !scrolled && !mobileOpen && !servicesOpen;
  const idle = overHero ? 'text-slate-200 hover:text-white' : 'text-ink-muted hover:text-navy-900';
  const current = overHero ? 'text-white' : 'text-navy-900';
  const linkBase =
    'relative inline-flex items-center h-full whitespace-nowrap px-2 xl:px-3 text-sm xl:text-[0.9375rem] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded-sm';
  const activeBar = `after:absolute after:left-3 after:right-3 after:-bottom-px after:h-0.5 ${overHero ? 'after:bg-accent-400' : 'after:bg-brand-600'}`;

  return (
    <header className="sticky top-0 z-50 w-full">
      {/* Utility bar */}
      <div className="hidden md:block bg-navy-950 text-slate-300 text-[0.8125rem]">
        <div className="container-page flex h-9 items-center justify-between gap-6">
          <p className="truncate">{companyConfig.businessHours.weekdays}</p>
          <div className="flex items-center gap-5 flex-shrink-0">
            <a href={telHref} className="inline-flex items-center gap-1.5 hover:text-white">
              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
              {companyConfig.contact.displayPhone}
            </a>
            <a
              href={`mailto:${companyConfig.contact.primaryEmail}`}
              className="hidden lg:inline-flex items-center gap-1.5 hover:text-white"
            >
              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
              {companyConfig.contact.primaryEmail}
            </a>
            <a
              href={companyConfig.contact.whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-white"
            >
              <FaWhatsapp size={14} />
              WhatsApp
            </a>
          </div>
        </div>
      </div>

      {/* Main bar */}
      <div
        className={`relative border-b transition-[background-color,border-color,box-shadow] duration-300 ${
          overHero
            ? 'bg-navy-900 border-white/10'
            : `bg-white ${scrolled ? 'border-line shadow-[0_1px_8px_rgba(7,27,61,0.08)]' : 'border-line'}`
        }`}
      >
        <div className="container-page flex h-[4.5rem] lg:h-20 items-center justify-between gap-4">
          <BrandLogo size="md" variant={overHero ? 'dark' : 'light'} className="flex-shrink-0" />

          <nav aria-label="Main navigation" className="hidden lg:flex h-full items-stretch">
            {navItems.map((item) =>
              item.isServices ? (
                <div
                  key={item.name}
                  ref={servicesRef}
                  className="flex items-stretch"
                  onMouseEnter={openWithHover}
                  onMouseLeave={closeWithHover}
                >
                  <button
                    type="button"
                    onClick={() => setServicesOpen((v) => !v)}
                    aria-expanded={servicesOpen}
                    aria-controls="services-menu"
                    className={`${linkBase} gap-1 ${
                      servicesActive ? `${current} ${activeBar}` : idle
                    }`}
                  >
                    Services
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${servicesOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  {servicesOpen && (
                    <div
                      id="services-menu"
                      className="absolute left-0 right-0 top-full bg-white border-b border-line shadow-[0_12px_24px_-12px_rgba(11,31,58,0.18)]"
                    >
                      <div className="container-page grid grid-cols-5 gap-8 py-8">
                        {serviceCategories.map((cat) => (
                          <div key={cat.name}>
                            <p className="text-xs font-semibold uppercase tracking-wide text-ink-subtle mb-3">
                              {cat.name}
                            </p>
                            <ul className="space-y-2">
                              {cat.items.map((svc) => (
                                <li key={svc.slug}>
                                  <Link
                                    to={`/services/${svc.slug}`}
                                    className="text-sm text-ink hover:text-brand-600 leading-snug"
                                  >
                                    {svc.title}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                      <div className="border-t border-line bg-surface-muted">
                        <div className="container-page flex items-center justify-between py-3 text-sm">
                          <span className="text-ink-muted">Not sure which service you need? We'll advise you.</span>
                          <div className="flex items-center gap-6">
                            <Link to="/book-consultation" className="font-medium text-brand-600 hover:text-brand-700">
                              Book a consultation
                            </Link>
                            <Link
                              to="/services"
                              className="inline-flex items-center gap-1 font-medium text-navy-900 hover:text-brand-600"
                            >
                              View all services <ArrowRight className="w-4 h-4" aria-hidden="true" />
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <NavLink
                  key={item.name}
                  to={item.path}
                  end={item.path === '/'}
                  className={({ isActive }) =>
                    `${linkBase} ${isActive || inSection(item.path) ? `${current} ${activeBar}` : idle}`
                  }
                >
                  {item.name}
                </NavLink>
              )
            )}
          </nav>

          <div className="hidden lg:flex items-center gap-3 flex-shrink-0">
            <Link
              to="/book-consultation"
              className={`hidden 2xl:inline-flex px-4 py-2.5 rounded-md text-[0.9375rem] font-semibold border transition-colors ${
                overHero ? 'text-white border-white/30 hover:border-white' : 'text-navy-900 border-slate-300 hover:border-brand-600 hover:text-brand-700'
              }`}
            >
              Book a consultation
            </Link>
            <Link
              to="/request-quote"
              className="magnetic inline-flex whitespace-nowrap px-3 xl:px-4 py-2.5 rounded-md text-sm xl:text-[0.9375rem] font-semibold bg-brand-600 text-white hover:bg-brand-700 transition-colors"
            >
              Request a quote
            </Link>
          </div>

          {/* Mobile controls */}
          <div className="flex lg:hidden items-center gap-2">
            <Link
              to="/request-quote"
              className="hidden min-[400px]:inline-flex px-3 py-2 rounded-md text-sm font-semibold bg-brand-600 text-white hover:bg-brand-700"
            >
              Get a quote
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-menu"
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              className={`inline-flex items-center justify-center w-11 h-11 rounded-md ${overHero ? 'text-white hover:bg-white/10' : 'text-navy-900 hover:bg-slate-100'}`}
            >
              {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile drawer */}
        {mobileOpen && (
          <div
            id="mobile-menu"
            className="lg:hidden absolute left-0 right-0 top-full h-[calc(100dvh-4.5rem)] md:h-[calc(100dvh-6.75rem)] overflow-y-auto overscroll-contain bg-white border-t border-line"
          >
            <nav aria-label="Mobile navigation" className="container-page py-4">
              <ul className="divide-y divide-line">
                {navItems.map((item) =>
                  item.isServices ? (
                    <li key={item.name} className="py-1">
                      <div className="flex items-center justify-between">
                        <NavLink
                          to="/services"
                          className={({ isActive }) =>
                            `flex-1 py-3 text-base font-medium ${isActive ? 'text-brand-600' : 'text-navy-900'}`
                          }
                        >
                          Services
                        </NavLink>
                        <button
                          type="button"
                          onClick={() => setMobileServicesOpen((v) => !v)}
                          aria-expanded={mobileServicesOpen}
                          aria-label="Show service categories"
                          className="w-11 h-11 inline-flex items-center justify-center rounded-md text-ink-muted hover:bg-slate-100"
                        >
                          <ChevronDown
                            className={`w-5 h-5 transition-transform ${mobileServicesOpen ? 'rotate-180' : ''}`}
                          />
                        </button>
                      </div>
                      {mobileServicesOpen && (
                        <div className="pb-3 space-y-5">
                          {serviceCategories.map((cat) => (
                            <div key={cat.name}>
                              <p className="text-xs font-semibold uppercase tracking-wide text-ink-subtle mb-2">
                                {cat.name}
                              </p>
                              <ul className="space-y-1">
                                {cat.items.map((svc) => (
                                  <li key={svc.slug}>
                                    <Link
                                      to={`/services/${svc.slug}`}
                                      className="block py-1.5 text-[0.9375rem] text-ink hover:text-brand-600"
                                    >
                                      {svc.title}
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      )}
                    </li>
                  ) : (
                    <li key={item.name}>
                      <NavLink
                        to={item.path}
                        end={item.path === '/'}
                        className={({ isActive }) =>
                          `block py-3.5 text-base font-medium ${isActive ? 'text-brand-600' : 'text-navy-900'}`
                        }
                      >
                        {item.name}
                      </NavLink>
                    </li>
                  )
                )}
              </ul>

              <div className="mt-6 grid gap-3">
                <Link
                  to="/request-quote"
                  className="w-full text-center px-4 py-3 rounded-md font-semibold bg-brand-600 text-white hover:bg-brand-700"
                >
                  Request a quote
                </Link>
                <Link
                  to="/book-consultation"
                  className="w-full text-center px-4 py-3 rounded-md font-semibold text-navy-900 border border-slate-300"
                >
                  Book a consultation
                </Link>
              </div>

              <div className="mt-8 pt-6 border-t border-line space-y-3 text-[0.9375rem] text-ink-muted">
                <a href={telHref} className="flex items-center gap-2.5 hover:text-brand-600">
                  <Phone className="w-4 h-4" aria-hidden="true" /> {companyConfig.contact.displayPhone}
                </a>
                <a
                  href={`mailto:${companyConfig.contact.primaryEmail}`}
                  className="flex items-center gap-2.5 hover:text-brand-600 break-all"
                >
                  <Mail className="w-4 h-4 flex-shrink-0" aria-hidden="true" /> {companyConfig.contact.primaryEmail}
                </a>
                <a
                  href={companyConfig.contact.whatsappLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 hover:text-brand-600"
                >
                  <FaWhatsapp size={16} /> Chat on WhatsApp
                </a>
              </div>
            </nav>
          </div>
        )}
      </div>
    </header>
  );
};

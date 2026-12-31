/**
 * =====================================================================
 * EDITABLE WEBSITE CONTENT
 * =====================================================================
 * Text and contact details that administrators can change in the CMS
 * (Admin → Website content). Stored in public.site_settings as one JSON
 * value per section. Every field falls back to the original website
 * text / src/config/company.ts, so the site looks exactly as before until
 * something is edited, and keeps working if the database is unreachable.
 * =====================================================================
 */
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { companyConfig, type CompanyConfig } from '../config/company';
import { faqData } from '../data/faqData';
import { isSupabaseConfigured, supabase } from './supabase';
import type { FAQItem } from '../types';

// ---------------------------------------------------------------------
// Section definitions and defaults (= the current live website text)
// ---------------------------------------------------------------------
export interface HeroContent {
  eyebrow: string;
  headline: string;
  description: string;
  assurances: string[];
  imageUrl: string;
  imageAlt: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
}
export interface CtaContent {
  title: string;
  text: string;
}
export interface AboutContent {
  storyHeading: string;
  storyParagraphs: string[];
  mission: string;
  vision: string;
}
export interface ContactContent {
  primaryPhone: string;
  secondaryPhone: string;
  whatsappNumber: string;
  primaryEmail: string;
  address: string;
  weekdays: string;
  saturday: string;
  sunday: string;
}
export interface SocialContent {
  facebook: string;
  instagram: string;
  linkedin: string;
  youtube: string;
  twitter: string;
  tiktok: string;
}
export interface FooterContent {
  description: string;
}
/**
 * Search and local-business settings (Admin → SEO). Verification codes and the
 * GA4 measurement ID are public identifiers, not secrets. Address parts feed the
 * Organization structured data; leave a field empty rather than guess.
 */
export interface SeoContent {
  siteDescription: string;
  googleVerification: string;
  bingVerification: string;
  ga4MeasurementId: string;
  legalName: string;
  streetAddress: string;
  locality: string;
  region: string;
  postalCode: string;
  countryCode: string;
  areaServed: string[];
}
/** Per-page overrides keyed by path, e.g. "/services". */
export interface PageSeoOverride {
  title: string;
  description: string;
  noindex: boolean;
}
export type PageSeoMap = Record<string, PageSeoOverride>;

export interface SiteContent {
  home_hero: HeroContent;
  home_cta: CtaContent;
  about: AboutContent;
  contact: ContactContent;
  social: SocialContent;
  footer: FooterContent;
  seo: SeoContent;
}
export type SectionKey = keyof SiteContent;

export const DEFAULT_CONTENT: SiteContent = {
  home_hero: {
    eyebrow: 'Software · Cybersecurity · IT services',
    headline: 'Engineering the Future. Securing the Digital World.',
    description:
      'KJT TECHNOLOGIES delivers innovative software solutions, secure digital infrastructure and intelligent technology services that help businesses grow, operate efficiently and thrive in a connected world.',
    assurances: [
      'Software, security and infrastructure from one team',
      'Clear written quotations before work begins',
      'Support and maintenance after handover',
    ],
    // Optional photo. Left empty by default: no stock photo is presented as KJT's own team.
    imageUrl: '',
    imageAlt: '',
    primaryCtaLabel: 'Explore Our Solutions',
    secondaryCtaLabel: 'Discuss Your Project',
  },
  home_cta: {
    title: 'Tell us what you need. We will recommend the right solution.',
    text: 'Share a few details about your project or problem. We reply with clear next steps and, where appropriate, a written quotation.',
  },
  about: {
    storyHeading: 'Practical technology, delivered properly',
    storyParagraphs: [
      `${companyConfig.name} helps organisations use technology with confidence. We design and build software, set up networks and security systems, and support the people who rely on them every day.`,
      'Whether it is a school management system, a company website, a structured network, CCTV or a firewall, we focus on sound design rather than short-term fixes, so the systems we deliver stay reliable and secure.',
    ],
    mission:
      'To empower businesses, schools and organisations with reliable, user-friendly digital systems and sound data protection that support sustainable growth.',
    vision:
      "To be a trusted technology partner, known for integrity, strong security practice and dependable support at every stage of our clients' growth.",
  },
  contact: {
    primaryPhone: companyConfig.contact.primaryPhone,
    secondaryPhone: companyConfig.contact.secondaryPhone,
    whatsappNumber: companyConfig.contact.whatsappNumber,
    primaryEmail: companyConfig.contact.primaryEmail,
    address: companyConfig.address.fullFormatted,
    weekdays: companyConfig.businessHours.weekdays,
    saturday: companyConfig.businessHours.saturday,
    sunday: companyConfig.businessHours.sunday,
  },
  social: {
    facebook: companyConfig.socialLinks.facebook,
    instagram: companyConfig.socialLinks.instagram,
    linkedin: companyConfig.socialLinks.linkedin,
    youtube: companyConfig.socialLinks.youtube,
    twitter: companyConfig.socialLinks.twitter,
    tiktok: companyConfig.socialLinks.tiktok,
  },
  footer: {
    description: companyConfig.shortDescription,
  },
  seo: {
    siteDescription:
      'KJT TECHNOLOGIES builds websites, web applications and business software, and provides cybersecurity, networking, CCTV and IT support for organisations in Uganda.',
    googleVerification: '',
    bingVerification: '',
    ga4MeasurementId: '',
    legalName: '',
    streetAddress: 'Plot 15 Kikubampanga',
    locality: 'Bukalango',
    region: 'Wakiso',
    postalCode: '',
    countryCode: 'UG',
    areaServed: ['Uganda'],
  },
};

/** Fields of the seo section that may be saved empty on purpose. */
const SEO_OPTIONAL = new Set(['googleVerification', 'bingVerification', 'ga4MeasurementId', 'legalName', 'streetAddress', 'locality', 'region', 'postalCode']);

/** Cleans the stored page_seo value: known shape only, sane lengths, site paths only. */
export function normalisePageSeo(raw: unknown): PageSeoMap {
  const out: PageSeoMap = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [path, v] of Object.entries(raw as Record<string, any>)) {
    if (!/^\/[a-z0-9\-/]*$/.test(path) || path.length > 200 || !v || typeof v !== 'object') continue;
    const title = typeof v.title === 'string' ? v.title.trim().slice(0, 120) : '';
    const description = typeof v.description === 'string' ? v.description.trim().slice(0, 320) : '';
    const noindex = v.noindex === true;
    if (title || description || noindex) out[path] = { title, description, noindex };
  }
  return out;
}

/** Merges stored values over defaults, ignoring empty/invalid values. */
export function mergeSection<K extends SectionKey>(key: K, stored: unknown): SiteContent[K] {
  const base = DEFAULT_CONTENT[key] as unknown as Record<string, unknown>;
  if (!stored || typeof stored !== 'object') return base as unknown as SiteContent[K];
  const out: Record<string, unknown> = { ...base };
  for (const [field, def] of Object.entries(base)) {
    const v = (stored as Record<string, unknown>)[field];
    if (Array.isArray(def)) {
      if (Array.isArray(v)) {
        const clean = v.filter((x) => typeof x === 'string' && x.trim()).map((x: string) => x.trim());
        if (clean.length) out[field] = clean;
      }
    } else if (typeof v === 'string') {
      // Social links may be intentionally blank (hides the icon).
      if (key === 'social' || (key === 'seo' && SEO_OPTIONAL.has(field)) || v.trim()) out[field] = v.trim();
    }
  }
  return out as unknown as SiteContent[K];
}

const waLink = (number: string) => {
  const digits = number.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=Hello%20KJT%20TECHNOLOGIES%2C%20I%20would%20like%20to%20inquire%20about%20your%20services.`;
};

/** companyConfig with the editable contact/social/description values applied. */
export function applyToCompany(c: SiteContent): CompanyConfig {
  return {
    ...companyConfig,
    shortDescription: c.footer.description || companyConfig.shortDescription,
    whatsappNumber: c.contact.whatsappNumber.replace(/\D/g, '') || companyConfig.whatsappNumber,
    contact: {
      ...companyConfig.contact,
      primaryPhone: c.contact.primaryPhone,
      displayPhone: c.contact.primaryPhone,
      secondaryPhone: c.contact.secondaryPhone,
      whatsappNumber: c.contact.whatsappNumber.replace(/\D/g, ''),
      whatsappLink: waLink(c.contact.whatsappNumber),
      primaryEmail: c.contact.primaryEmail,
    },
    legalName: c.seo.legalName || companyConfig.legalName,
    address: { ...companyConfig.address, fullFormatted: c.contact.address },
    businessHours: { ...companyConfig.businessHours, weekdays: c.contact.weekdays, saturday: c.contact.saturday, sunday: c.contact.sunday },
    socialLinks: { ...companyConfig.socialLinks, ...c.social, whatsapp: waLink(c.contact.whatsappNumber).split('?')[0] },
  };
}

// ---------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------
interface Ctx {
  content: SiteContent;
  pageSeo: PageSeoMap;
  company: CompanyConfig;
  faqs: FAQItem[];
  loaded: boolean;
}
const SiteContentContext = createContext<Ctx>({ content: DEFAULT_CONTENT, pageSeo: {}, company: companyConfig, faqs: faqData, loaded: false });

type Loaded = { content: SiteContent; pageSeo: PageSeoMap; faqs: FAQItem[] };
let cache: Loaded | null = null;

async function fetchSiteContent(): Promise<Loaded> {
  if (!isSupabaseConfigured() || !supabase) return { content: DEFAULT_CONTENT, pageSeo: {}, faqs: faqData };
  const [settings, faqRes] = await Promise.all([
    supabase.from('site_settings').select('key,value'),
    supabase.from('faqs').select('id,question,answer,category,sort_order').eq('is_published', true).order('sort_order').order('created_at'),
  ]);
  const stored = new Map<string, unknown>((settings.data || []).map((r: any) => [r.key, r.value]));
  const content = Object.fromEntries((Object.keys(DEFAULT_CONTENT) as SectionKey[]).map((k) => [k, mergeSection(k, stored.get(k))])) as unknown as SiteContent;
  // Use database FAQs once any exist; otherwise keep the built-in list.
  const dbFaqs = (faqRes.data || []).map((f: any) => ({ id: f.id, question: f.question, answer: f.answer, category: f.category })) as FAQItem[];
  return { content, pageSeo: normalisePageSeo(stored.get('page_seo')), faqs: dbFaqs.length ? dbFaqs : faqData };
}

export const SiteContentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState(cache);
  useEffect(() => {
    let alive = true;
    fetchSiteContent()
      .then((r) => {
        cache = r;
        if (alive) setState(r);
      })
      .catch((e) => console.warn('[siteContent] using built-in content:', e?.message || e));
    return () => {
      alive = false;
    };
  }, []);
  const value = useMemo<Ctx>(() => {
    const content = state?.content || DEFAULT_CONTENT;
    return { content, pageSeo: state?.pageSeo || {}, company: applyToCompany(content), faqs: state?.faqs || faqData, loaded: Boolean(state) };
  }, [state]);
  return <SiteContentContext.Provider value={value}>{children}</SiteContentContext.Provider>;
};

export const useSiteContent = () => useContext(SiteContentContext);
/** Company details with any CMS edits applied (drop-in for companyConfig in components). */
export const useCompany = () => useContext(SiteContentContext).company;

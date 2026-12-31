import React, { useEffect } from 'react';
import { seoConfig } from '../../config/seo';
import { cleanTitle } from '../../lib/contentSanitizer';
import { useSiteContent } from '../../lib/siteContent';
import { servicesData } from '../../data/servicesData';
import { FOUNDER_PATH } from '../../lib/founder';

/** Removes a meta tag if present (used when a CMS value is cleared). */
function removeMetaTag(attributeName: 'name' | 'property', attributeValue: string) {
  document.head.querySelector(`meta[${attributeName}="${attributeValue}"]`)?.remove();
}

export interface BreadcrumbItem {
  name: string;
  item: string;
}

export interface SEOHeadProps {
  title?: string;
  description?: string;
  canonicalPath?: string;
  ogType?: 'website' | 'article' | 'profile';
  type?: 'website' | 'article' | 'profile'; // Friendly alias for ogType
  ogImage?: string;
  image?: string; // Friendly alias for ogImage
  twitterImage?: string;
  robots?: string;
  noIndex?: boolean; // When true, strictly prevents search engine indexing (noindex, nofollow)
  keywords?: string[];
  readCount?: number; // Real article read/view count for interactionStatistic schema
  article?: {
    publishedTime: string;
    modifiedTime?: string;
    author: string;
    section: string;
    tags?: string[];
  };
  breadcrumbs?: BreadcrumbItem[];
  schemaType?: 'WebSite' | 'Organization' | 'LocalBusiness' | 'Service' | 'Article' | 'TechArticle' | 'NewsArticle' | 'FAQPage';
  customSchema?: Record<string, any> | Array<Record<string, any>>;
}

/**
 * Helper to update or create an HTML <meta> tag by name or property attribute.
 */
function updateMetaTag(attributeName: 'name' | 'property', attributeValue: string, content: string) {
  let element = document.head.querySelector(`meta[${attributeName}="${attributeValue}"]`) as HTMLMetaElement | null;
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attributeName, attributeValue);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

/**
 * Helper to update or create a <link rel="..."> tag in document.head.
 */
function updateLinkTag(rel: string, href: string) {
  let element = document.head.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
  if (!element) {
    element = document.createElement('link');
    element.setAttribute('rel', rel);
    document.head.appendChild(element);
  }
  element.setAttribute('href', href);
}

/**
 * Enterprise SEO & Structured Data Management Component.
 * Updates DOM head metadata, Open Graph, Twitter/X cards, canonical URLs,
 * and injects valid JSON-LD structured schemas on route transitions.
 */
export const SEOHead: React.FC<SEOHeadProps> = ({
  title,
  description,
  canonicalPath = '',
  ogType,
  type,
  ogImage,
  image,
  twitterImage,
  robots = 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
  noIndex = false,
  keywords,
  readCount,
  article,
  breadcrumbs,
  schemaType = 'WebSite',
  customSchema,
}) => {
  const { content, company, pageSeo } = useSiteContent();
  const seo = content.seo;
  // Resolve type & image aliases
  const resolvedOgType = (type || ogType || 'website') as 'website' | 'article' | 'profile';
  // Social networks need absolute image URLs; site-relative paths are made absolute here.
  const absolute = (u?: string) => (u && u.startsWith('/') ? `${seoConfig.siteUrl.replace(/\/$/, '')}${u}` : u);
  const resolvedImage = absolute(image || ogImage) || seoConfig.defaultOgImage;
  const resolvedTwitterImage = absolute(twitterImage) || resolvedImage || seoConfig.defaultTwitterImage;

  // Strict hashtag removal on title and description (Ensures hashtags NEVER appear in Page titles, OG titles, or structured data)
  const cleanPath = canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`;
  // Admin → SEO can override the title, description and indexing of any page.
  const override = pageSeo[cleanPath === '/' ? '/' : cleanPath.replace(/\/+$/, '')];
  const baseTitle = override?.title || title || seoConfig.defaultTitle;
  // Brand suffix for titles that do not already name the company ("%s | KJT TECHNOLOGIES").
  const fullTitle = cleanTitle(/KJT TECHNOLOGIES/i.test(baseTitle) ? baseTitle : seoConfig.titleTemplate.replace('%s', baseTitle));
  const metaDescription = cleanTitle(override?.description || description || seo.siteDescription || seoConfig.defaultDescription);
  const canonicalUrl = `${seoConfig.siteUrl}${cleanPath === '/' ? '' : cleanPath}`;
  const keywordsList = keywords && keywords.length > 0 ? keywords.join(', ') : seoConfig.defaultKeywords.join(', ');

  // Strict search engine indexing control: prevent indexing of drafts, preview pages, admin pages, etc.
  const effectiveRobots = noIndex || override?.noindex || robots.includes('noindex')
    ? 'noindex, nofollow, noarchive'
    : robots;

  useEffect(() => {
    // 1. Update Title (sanitized without hashtags)
    document.title = fullTitle;

    // 2. Standard Meta Tags
    updateMetaTag('name', 'description', metaDescription);
    updateMetaTag('name', 'robots', effectiveRobots);
    updateMetaTag('name', 'googlebot', effectiveRobots);
    updateMetaTag('name', 'keywords', keywordsList);
    updateMetaTag('name', 'author', seoConfig.companyName);
    updateMetaTag('name', 'theme-color', seoConfig.themeColor);

    // 2a. Search engine verification codes from Admin → SEO (public values).
    if (seo.googleVerification) updateMetaTag('name', 'google-site-verification', seo.googleVerification);
    else removeMetaTag('name', 'google-site-verification');
    if (seo.bingVerification) updateMetaTag('name', 'msvalidate.01', seo.bingVerification);
    else removeMetaTag('name', 'msvalidate.01');

    // 2b. Preconnect / DNS prefetch hints (injected once — skip if already present)
    const addLinkOnce = (rel: string, href: string, crossorigin?: string) => {
      const existing = document.head.querySelector(`link[href="${href}"]`);
      if (!existing) {
        const el = document.createElement('link');
        el.rel = rel;
        el.href = href;
        if (crossorigin) el.setAttribute('crossorigin', crossorigin);
        document.head.appendChild(el);
      }
    };
    addLinkOnce('preconnect', 'https://fonts.googleapis.com');
    addLinkOnce('preconnect', 'https://fonts.gstatic.com', 'anonymous');

    // 3. Canonical Link (only if page is allowed to be indexed)
    if (!effectiveRobots.includes('noindex')) {
      updateLinkTag('canonical', canonicalUrl);
    }

    // 4. Open Graph Tags (clean headline & valid image)
    updateMetaTag('property', 'og:site_name', seoConfig.companyName);
    updateMetaTag('property', 'og:title', fullTitle);
    updateMetaTag('property', 'og:description', metaDescription);
    updateMetaTag('property', 'og:url', canonicalUrl);
    updateMetaTag('property', 'og:type', resolvedOgType);
    updateMetaTag('property', 'og:image', resolvedImage);
    updateMetaTag('property', 'og:image:alt', fullTitle);
    updateMetaTag('property', 'og:locale', seoConfig.locale);

    // 5. Twitter/X Card Tags
    updateMetaTag('name', 'twitter:card', 'summary_large_image');
    // twitter:site is set only when a verified X profile is entered in the CMS.
    const xHandle = (content.social.twitter.match(/(?:twitter|x)\.com\/([A-Za-z0-9_]{1,15})/) || [])[1];
    if (xHandle) updateMetaTag('name', 'twitter:site', `@${xHandle}`);
    else removeMetaTag('name', 'twitter:site');
    updateMetaTag('name', 'twitter:title', fullTitle);
    updateMetaTag('name', 'twitter:description', metaDescription);
    updateMetaTag('name', 'twitter:image', resolvedTwitterImage);
    updateMetaTag('name', 'twitter:image:alt', fullTitle);

    // 6. Article Meta Tags (if applicable)
    if (resolvedOgType === 'article' && article) {
      updateMetaTag('property', 'article:published_time', article.publishedTime);
      if (article.modifiedTime) {
        updateMetaTag('property', 'article:modified_time', article.modifiedTime);
      }
      updateMetaTag('property', 'article:author', article.author);
      updateMetaTag('property', 'article:section', article.section);
      if (article.tags && article.tags.length > 0) {
        // Strip any remaining hash characters from tags for article:tag meta
        const cleanTagList = article.tags.map((t) => cleanTitle(t.replace(/^#+/, ''))).filter(Boolean);
        updateMetaTag('property', 'article:tag', cleanTagList.join(', '));
      }
    }

    // 7. Structured Data (JSON-LD)
    const scriptId = 'kjt-structured-data-jsonld';
    let scriptTag = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptTag) {
      scriptTag = document.createElement('script');
      scriptTag.id = scriptId;
      scriptTag.type = 'application/ld+json';
      document.head.appendChild(scriptTag);
    }

    // // CUSTOMIZE HERE: Set the official domain so search engines can find the complete logo URL.
    const absoluteLogoUrl = `${seoConfig.siteUrl.replace(/\/$/, '')}/images/branding/kjt-logo.png`;

    // Organization: only facts entered on this website (CMS contact, social and SEO settings).
    const sameAs = (Object.values(content.social) as string[]).filter((u) => /^https:\/\//.test(u));
    const address = seo.streetAddress || seo.locality
      ? {
          '@type': 'PostalAddress',
          ...(seo.streetAddress ? { streetAddress: seo.streetAddress } : {}),
          ...(seo.locality ? { addressLocality: seo.locality } : {}),
          ...(seo.region ? { addressRegion: seo.region } : {}),
          ...(seo.postalCode ? { postalCode: seo.postalCode } : {}),
          addressCountry: seo.countryCode || 'UG',
        }
      : undefined;
    const telephone = company.contact.primaryPhone.replace(/[^+\d]/g, '');
    const organizationSchema = {
      '@type': 'Organization',
      '@id': `${seoConfig.siteUrl}/#organization`,
      name: seoConfig.companyName,
      ...(seo.legalName ? { legalName: seo.legalName } : {}),
      url: seoConfig.siteUrl,
      logo: {
        '@type': 'ImageObject',
        url: absoluteLogoUrl,
        caption: `${seoConfig.companyName} Logo`,
      },
      slogan: seoConfig.motto,
      description: seo.siteDescription || seoConfig.defaultDescription,
      foundingDate: String(company.foundedYear),
      founder: { '@id': `${seoConfig.siteUrl}${FOUNDER_PATH}#person` },
      ...(telephone ? { telephone } : {}),
      email: company.contact.primaryEmail,
      ...(address ? { address } : {}),
      ...(sameAs.length ? { sameAs } : {}),
      contactPoint: [
        {
          '@type': 'ContactPoint',
          ...(telephone ? { telephone } : {}),
          email: company.contact.primaryEmail,
          contactType: 'customer service',
          areaServed: seo.areaServed,
          availableLanguage: ['English'],
        },
      ],
    };

    // ProfessionalService: the services listed on this website, at the CMS address.
    const localBusinessSchema = {
      '@type': 'ProfessionalService',
      '@id': `${seoConfig.siteUrl}/#localbusiness`,
      name: seoConfig.companyName,
      image: seoConfig.defaultOgImage,
      url: seoConfig.siteUrl,
      ...(telephone ? { telephone } : {}),
      email: company.contact.primaryEmail,
      parentOrganization: { '@id': `${seoConfig.siteUrl}/#organization` },
      ...(address ? { address } : {}),
      areaServed: seo.areaServed.map((area) => ({ '@type': 'Country', name: area })),
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: 'Technology services',
        itemListElement: servicesData.map((svc) => ({
          '@type': 'Offer',
          itemOffered: { '@type': 'Service', name: svc.title, url: `${seoConfig.siteUrl}/services/${svc.slug}` },
        })),
      },
    };

    // WebSite Schema
    const websiteSchema = {
      '@type': 'WebSite',
      '@id': `${seoConfig.siteUrl}/#website`,
      url: seoConfig.siteUrl,
      name: seoConfig.companyName,
      description: seoConfig.defaultDescription,
      publisher: {
        '@id': `${seoConfig.siteUrl}/#organization`,
      },
      image: absoluteLogoUrl,
      inLanguage: 'en',
    };

    const graphItems: any[] = [organizationSchema, localBusinessSchema, websiteSchema];

    // Optional BreadcrumbList Schema (Clean names without hashtags)
    if (breadcrumbs && breadcrumbs.length > 0) {
      const breadcrumbSchema = {
        '@type': 'BreadcrumbList',
        '@id': `${canonicalUrl}#breadcrumb`,
        itemListElement: breadcrumbs.map((crumb, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: cleanTitle(crumb.name),
          item: crumb.item.startsWith('http') ? crumb.item : `${seoConfig.siteUrl}${crumb.item}`,
        })),
      };
      graphItems.push(breadcrumbSchema);
    }

    // Comprehensive Article / NewsArticle / TechArticle Schema
    if (resolvedOgType === 'article' || article) {
      const articleCleanHeadline = cleanTitle(fullTitle.replace(/\s*\|\s*KJT TECHNOLOGIES.*$/i, ''));
      const articleStructuredImage = resolvedImage.startsWith('http')
        ? resolvedImage
        : `${seoConfig.siteUrl}${resolvedImage}`;

      const resolvedSchemaType =
        schemaType === 'Article' || schemaType === 'NewsArticle' || schemaType === 'TechArticle'
          ? schemaType
          : 'TechArticle';

      const articleSchema: Record<string, any> = {
        '@type': resolvedSchemaType,
        '@id': `${canonicalUrl}#article`,
        isPartOf: {
          '@id': `${seoConfig.siteUrl}/#website`,
        },
        headline: articleCleanHeadline,
        name: articleCleanHeadline,
        description: metaDescription,
        url: canonicalUrl,
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': canonicalUrl,
        },
        ...(article?.publishedTime ? { datePublished: article.publishedTime } : {}),
        ...(article?.modifiedTime || article?.publishedTime ? { dateModified: article?.modifiedTime || article?.publishedTime } : {}),
        author: article?.author
          ? /^katumba jonah travor$/i.test(article.author.trim())
            ? { '@id': `${seoConfig.siteUrl}${FOUNDER_PATH}#person` }
            : { '@type': 'Person', name: article.author }
          : { '@id': `${seoConfig.siteUrl}/#organization` },
        publisher: {
          '@id': `${seoConfig.siteUrl}/#organization`,
        },
        image: {
          '@type': 'ImageObject',
          url: articleStructuredImage,
          caption: articleCleanHeadline,
        },
        articleSection: article?.section || 'Technology',
        keywords: article?.tags?.map((t) => cleanTitle(t.replace(/^#+/, ''))).join(', ') || keywordsList,
        ...(readCount && readCount > 0
          ? {
              interactionStatistic: {
                '@type': 'InteractionCounter',
                interactionType: { '@type': 'ReadAction' },
                userInteractionCount: readCount,
              },
            }
          : {}),
      };

      graphItems.push(articleSchema);
    }

    // Append custom schema if passed (e.g. Service, FAQPage)
    if (customSchema) {
      if (Array.isArray(customSchema)) {
        graphItems.push(...customSchema);
      } else {
        graphItems.push(customSchema);
      }
    }

    const structuredDataPayload = {
      '@context': 'https://schema.org',
      '@graph': graphItems,
    };

    scriptTag.textContent = JSON.stringify(structuredDataPayload, null, 2);
  }, [
    fullTitle,
    metaDescription,
    canonicalUrl,
    resolvedImage,
    resolvedTwitterImage,
    effectiveRobots,
    keywordsList,
    resolvedOgType,
    readCount,
    article,
    breadcrumbs,
    schemaType,
    customSchema,
    content,
    company,
  ]);

  return null;
};

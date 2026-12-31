/**
 * =====================================================================
 * KJT TECHNOLOGIES - CENTRAL TECHNICAL SEO CONFIGURATION
 * =====================================================================
 * 
 * CUSTOMIZATION GUIDE FOR DEPLOYMENT:
 * 1. DOMAIN: `siteUrl` comes from the VITE_SITE_URL environment variable
 *    (Vercel → Settings → Environment Variables) and falls back to the
 *    live Vercel address. When a custom domain is connected later, change
 *    VITE_SITE_URL and SITE_URL in Vercel and redeploy — no code change.
 * 2. LOCATION, SOCIAL PROFILES, VERIFICATION, ANALYTICS: managed in the CMS
 *    (Admin → SEO, Admin → Website content). Structured data uses only those
 *    entered values — no guessed coordinates, ratings or opening hours.
 * =====================================================================
 */

export interface SEOConfig {
  // --- DOMAIN & BASE URL ---
  /**
   * Official canonical domain. DO NOT include a trailing slash.
   * Update this when deploying to production (e.g. Vercel, Netlify, VPS).
   */
  siteUrl: string;

  // --- CORPORATE BRANDING ---
  companyName: string;
  motto: string;
  tagline: string;

  // --- DEFAULT METADATA (FALLBACK) ---
  defaultTitle: string;
  titleTemplate: string; // e.g. "%s | KJT TECHNOLOGIES"
  defaultDescription: string;
  defaultKeywords: string[];
  defaultOgImage: string;
  defaultTwitterImage: string;
  themeColor: string;
  locale: string;

  // --- OFFICIAL COMMUNICATION CHANNELS ---
  telephone: string;
  telephoneDisplay: string;
  secondaryTelephone?: string;
  whatsappNumber: string;
  email: string;
  supportEmail: string;

}

/** Live production address used until a custom domain is connected. */
export const DEFAULT_SITE_URL = "https://kjt-technologies.vercel.app";

function resolveSiteUrl(): string {
  // import.meta.env is undefined when this file runs under Node (scripts).
  const fromEnv = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_SITE_URL;
  const url = fromEnv && /^https:\/\//.test(fromEnv) ? fromEnv : DEFAULT_SITE_URL;
  return url.replace(/\/+$/, "");
}

const SITE_URL = resolveSiteUrl();

export const seoConfig: SEOConfig = {
  // ===================================================================
  // 1. OFFICIAL DOMAIN (EDIT BEFORE PRODUCTION DEPLOYMENT)
  // ===================================================================
  // Set by VITE_SITE_URL; see the note at the top of this file.
  siteUrl: SITE_URL,

  // ===================================================================
  // 2. COMPANY IDENTITY & MOTTO
  // ===================================================================
  companyName: "KJT TECHNOLOGIES",
  motto: "Accelerating Innovation, Securing Data.",
  tagline: "Software Development, Cybersecurity, Network Infrastructure and Cloud Systems",

  // ===================================================================
  // 3. DEFAULT META TAGS & SOCIAL SHARING
  // ===================================================================
  defaultTitle: "KJT TECHNOLOGIES | Software, Cybersecurity and IT Solutions",
  titleTemplate: "%s | KJT TECHNOLOGIES",
  defaultDescription:
    "KJT TECHNOLOGIES builds websites, web applications and business software, and provides cybersecurity, networking, CCTV and IT support for organisations in Uganda.",
  defaultKeywords: [
    "KJT TECHNOLOGIES",
    "software development company in Uganda",
    "custom software development Uganda",
    "website development company Uganda",
    "web application development",
    "cybersecurity services Uganda",
    "IT consultancy Uganda",
    "business software development",
    "progressive web application development",
    "school management system",
    "CCTV installation Uganda"
  ],
  // Branded share image generated from the official logo (public/images/branding/og-image.jpg)
  defaultOgImage: `${SITE_URL}/images/branding/og-image.jpg`,
  defaultTwitterImage: `${SITE_URL}/images/branding/og-image.jpg`,
  themeColor: "#0A192F",
  locale: "en_UG",

  // ===================================================================
  // 4. BUSINESS CONTACT TELEPHONE & EMAILS
  // ===================================================================
  // CUSTOMIZE HERE: Change the company telephone number.
  telephone: "+256767757802", // <-- EDIT: Add primary business telephone here (e.g. +256 700 000000)
  telephoneDisplay: "+256 767 757 802", // <-- EDIT: Friendly formatted display string
  secondaryTelephone: "+256708947448", // <-- EDIT: Optional secondary phone line
  whatsappNumber: "+256708947448", // <-- EDIT: WhatsApp direct line (international format without + or spaces for wa.me)
  email: "travortechguy@gmail.com", // <-- EDIT: Main inquiries email
  supportEmail: "travortechguy@gmail.com", // <-- EDIT: Support/Incident email

  // Address, social profiles, verification codes, analytics and per-page
  // overrides are managed in the CMS (Admin → SEO and Admin → Website content)
  // and read through src/lib/siteContent.tsx. Nothing here is guessed.
};

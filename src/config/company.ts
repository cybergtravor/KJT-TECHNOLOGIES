/**
 * =====================================================================
 * KJT TECHNOLOGIES - CENTRAL COMPANY CONFIGURATION
 * =====================================================================
 * 
 * CUSTOMIZATION GUIDE:
 * This file is the single source of truth for all corporate details.
 * Any updates made here automatically propagate across the entire website:
 * Navbar, Footer, Hero, Contact Page, About Page, Quotation System,
 * Consultation Booking Calendar, Meta/SEO Tags, and Admin Dashboards.
 * 
 * Instructions for Windows / PowerShell Users:
 * Open this file in your code editor (e.g., VS Code) at `src/config/company.ts`,
 * edit the values below, save the file, and your changes will reflect immediately.
 * =====================================================================
 */
import { seoConfig } from './seo';


export interface CompanyConfig {
  // CUSTOMIZE HERE: Official Company Identity
  name: string;
  legalName: string;
  motto: string;
  tagline: string;
  shortDescription: string;
  fullDescription: string;
  foundedYear: number;

  // CUSTOMIZE HERE: Domain and URL Settings
  domain: string;
  websiteUrl: string;

  // CUSTOMIZE HERE: Branding Assets & Logos
  logoPath: string;
  logo: {
    path: string;
    onDarkPath: string;
    markPath: string;
    appIconPath: string;
    alt: string;
    textLogo: string;
    accentWord: string;
  };

  // CUSTOMIZE HERE: Favicon Icon Paths (located in public/)
  faviconPaths: {
    ico: string;
    png16: string;
    png32: string;
    appleTouchIcon: string;
    manifest: string;
  };

  // CUSTOMIZE HERE: Telephone & Direct Communication Channels
  whatsappNumber: string;
  contact: {
    primaryPhone: string;
    secondaryPhone: string;
    displayPhone: string;
    whatsappNumber: string;
    whatsappLink: string;
    primaryEmail: string;
    supportEmail: string;
    careersEmail: string;
  };

  // CUSTOMIZE HERE: Physical Corporate Office Address
  address: {
    street: string;
    suite: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    fullFormatted: string;
  };

  // CUSTOMIZE HERE: Standard Business Hours
  businessHours: {
    weekdays: string;
    saturday: string;
    sunday: string;
    timezone: string;
    emergencySupport: string;
  };

  // CUSTOMIZE HERE: Social Media Channels
  socialLinks: {
    facebook: string;
    instagram: string;
    linkedin: string;
    youtube: string;
    twitter: string;
    tiktok: string;
    whatsapp: string;
    github?: string;
  };

  // CUSTOMIZE HERE: Currency Configuration (Default: Uganda Shilling)
  currency: {
    defaultCode: string;
    defaultSymbol: string;
    defaultName: string;
    alternateCode: string;
    alternateSymbol: string;
    alternateName: string;
  };

  // CUSTOMIZE HERE: Consultation Booking Availability Settings
  consultationHours: {
    timeZone: string;
    timeZoneLabel: string;
    openingTime: string;
    closingTime: string;
    defaultDurationMinutes: number;
    allowedDurations: number[];
    slotIntervalMinutes: number;
    bufferMinutes: number;
    breakStart: string;
    breakEnd: string;
    workingDays: string[];
    maxAdvanceBookingDays: number;
    minimumNoticeHours: number;
  };

  // CUSTOMIZE HERE: Smart Quotation Budget Ranges
  quotationBudgetRanges: {
    UGX: string[];
    USD: string[];
  };

  // CUSTOMIZE HERE: Contact Form & Integration Keys
  contactFormKey: string;

  // CUSTOMIZE HERE: Interactive Map Embed URL & Coordinates
  maps: {
    embedUrl: string;
    coordinates: {
      lat: number;
      lng: number;
    };
    locationLabel: string;
  };

  // CUSTOMIZE HERE: Verified Corporate Statistics / Counter Metrics
  stats: Array<{
    label: string;
    value: string;
    numericValue: number;
    suffix: string;
    description: string;
  }>;
}

export const companyConfig: CompanyConfig = {
  // CUSTOMIZE HERE: Change the company trade name and registered legal entity name.
  name: "KJT TECHNOLOGIES",
  // Trading name. A registered company name will be added here once confirmed by KJT TECHNOLOGIES.
  legalName: "KJT TECHNOLOGIES",

  // CUSTOMIZE HERE: Official corporate motto (Default: “Accelerating Innovation, Securing Data.”)
  motto: "Accelerating Innovation, Securing Data.",
  tagline: "Smart Technology Solutions for a Connected and Secure Future",
  shortDescription:
    "KJT TECHNOLOGIES helps businesses, schools and organisations grow through dependable software, secure digital systems, professional IT infrastructure and innovative technology solutions.",
  fullDescription:
    "KJT TECHNOLOGIES is a technology company founded in 2025 by Katumba Jonah Travor. It develops software and digital products and provides software, web, cybersecurity, networking, CCTV and IT support services to businesses, schools and organisations.",
  foundedYear: 2025,

  // CUSTOMIZE HERE: Set the primary website domain and URL (used for canonical SEO and OpenGraph tags).
  // Follows VITE_SITE_URL (see src/config/seo.ts).
  domain: new URL(seoConfig.siteUrl).host,
  websiteUrl: seoConfig.siteUrl,

  // OFFICIAL LOGO PACKAGE — KJT Technologies Brand Usage Guide v1.0 (Dec 2026).
  // Vector artwork copied unchanged from the guide into public/images/branding/:
  //   kjt-logo-horizontal.svg          full colour, white/light backgrounds (website header, invoices)
  //   kjt-logo-horizontal-on-dark.svg  colour on dark: white K + name, electric-blue ribbon (navy backgrounds)
  //   kjt-logo-horizontal-white.svg    all white (corporate blue, black, photographs)
  //   kjt-logo-horizontal-black.svg    one-colour printing, stamps
  //   kjt-logo-primary.svg / kjt-logo-secondary.svg  stacked, with / without tagline
  //   kjt-symbol*.svg, kjt-app-icon.svg, kjt-app-icon-square.svg
  // PNG renders of the same artwork (kjt-logo.png, kjt-logo-on-dark.png, kjt-mark.png …) are
  // for email, PDF documents and structured data, where SVG is not supported.
  // Rules: never stretch, recolour, outline, add effects, separate the K from the ribbon,
  // use the full-colour version on dark, or retype the name. Minimum width 140 px (horizontal).
  logoPath: "/images/branding/kjt-logo.png",

  // CUSTOMIZE HERE: Logo metadata and visual text styling
  logo: {
    path: "/images/branding/kjt-logo-horizontal.svg",
    onDarkPath: "/images/branding/kjt-logo-horizontal-on-dark.svg",
    markPath: "/images/branding/kjt-symbol.svg",
    appIconPath: "/images/branding/kjt-app-icon.svg",
    alt: "KJT TECHNOLOGIES — Accelerating Innovation, Securing Data",
    textLogo: "KJT",
    accentWord: "TECHNOLOGIES",
  },

  // CUSTOMIZE HERE: Favicon files placed inside public/ directory.
  // Replace these image files when rebranding:
  // All generated from the official app icon (public/images/branding/kjt-app-icon.svg):
  // - public/favicon.ico (16/32/48) and public/favicon.svg (Standard browser icon)
  // - public/favicon-16x16.png & favicon-32x32.png (Desktop tabs)
  // - public/apple-touch-icon.png (Apple iOS home screen bookmark, 180x180)
  faviconPaths: {
    ico: "/favicon.ico",
    png16: "/favicon-16x16.png",
    png32: "/favicon-32x32.png",
    appleTouchIcon: "/apple-touch-icon.png",
    manifest: "/site.webmanifest",
  },

  // CUSTOMIZE HERE: Enter the KJT TECHNOLOGIES WhatsApp number in international format without +, spaces or brackets.
  // For Uganda numbers, start with 256 (e.g. 256700000000).
  whatsappNumber: "256708947448",

  // CUSTOMIZE HERE: Telephone numbers and department emails.
  contact: {
    primaryPhone: "+256 767 757 802", // Official desk hotline (displayed in header & footer)
    secondaryPhone: "+256 708 947 448", // Secondary engineering line / WhatsApp
    displayPhone: "+256 767 757 802", // Nicely formatted for visual display

    // WhatsApp configuration
    whatsappNumber: "256708947448",
    whatsappLink: "https://wa.me/256708947448?text=Hello%20KJT%20TECHNOLOGIES%2C%20I%20would%20like%20to%20inquire%20about%20your%20services.",

    // Official company email addresses
    primaryEmail: "travortechguy@gmail.com",
    supportEmail: "travortechguy@gmail.com",
    careersEmail: "travortechguy@gmail.com",
  },

  // Physical address. The live value comes from CMS → Website content → Contact details;
  // this default matches the address entered there.
  address: {
    street: "Plot 15 Kikubampanga",
    suite: "",
    city: "Bukalango, Wakiso",
    state: "Wakiso District",
    postalCode: "",
    country: "Uganda",
    fullFormatted: "Plot 15 Kikubampanga, Bukalango, Wakiso, Uganda",
  },

  // CUSTOMIZE HERE: Official business hours
  businessHours: {
    weekdays: "Monday - Friday: 8:00 AM - 6:00 PM EAT",
    saturday: "Saturday: 9:00 AM - 2:00 PM EAT",
    sunday: "Sunday: Closed",
    timezone: "Africa/Kampala (EAT / UTC+3)",
    emergencySupport: "",
  },

  // CUSTOMIZE HERE: Social media channel links.
  // Set any unused social media link to an empty string ("") to automatically hide its icon.
  // Only verified profiles. Add them in CMS → Website content → Social media;
  // an empty link hides its icon and is left out of structured data.
  socialLinks: {
    facebook: "",
    instagram: "",
    linkedin: "",
    youtube: "",
    twitter: "",
    tiktok: "",
    whatsapp: "https://wa.me/256708947448",
    github: "",
  },

  // CUSTOMIZE HERE: Currency settings (Uganda Shilling as primary currency)
  currency: {
    defaultCode: "UGX",
    defaultSymbol: "USh",
    defaultName: "Uganda Shilling",
    alternateCode: "USD",
    alternateSymbol: "$",
    alternateName: "United States Dollar",
  },

  // CUSTOMIZE HERE: Consultation booking schedule rules
  // Timezone must follow IANA standard (e.g. 'Africa/Kampala')
  consultationHours: {
    timeZone: "Africa/Kampala",
    timeZoneLabel: "East Africa Time (EAT, UTC+3)",
    openingTime: "08:30",
    closingTime: "17:30",
    defaultDurationMinutes: 45,
    allowedDurations: [30, 45, 60],
    slotIntervalMinutes: 30,
    bufferMinutes: 15,
    breakStart: "13:00",
    breakEnd: "14:00",
    workingDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
    maxAdvanceBookingDays: 60,
    minimumNoticeHours: 12,
  },

  // CUSTOMIZE HERE: Budget ranges displayed in the smart quotation request form (/request-quote)
  quotationBudgetRanges: {
    UGX: [
      "Under USh 2,000,000 (Small Project / Consultation)",
      "USh 2,000,000 – USh 5,000,000 (Standard Business System)",
      "USh 5,000,000 – USh 15,000,000 (Custom Application / Multi-Cam CCTV)",
      "USh 15,000,000 – USh 35,000,000 (Enterprise Infrastructure / School System)",
      "USh 35,000,000+ (Turnkey Enterprise Platform & Defense Audit)",
      "Not sure / Need consultation",
    ],
    USD: [
      "Under $1,000 (Starter Project)",
      "$1,000 – $3,000 (Core System / Web App)",
      "$3,000 – $8,000 (Enterprise Software / Multi-Site Network)",
      "$8,000 – $20,000 (Turnkey Platform & High-End Security)",
      "$20,000+ (Large Institutional Architecture)",
      "Not sure / Request guidance",
    ],
  },

  // CUSTOMIZE HERE: Web3Forms access key for public forms.
  // You can also define VITE_WEB3FORMS_ACCESS_KEY in your .env.local file.
  contactFormKey: "YOUR_WEB3FORMS_ACCESS_KEY_HERE",

  // The Contact page map is built from the CMS address (no guessed coordinates).
  maps: {
    embedUrl: "",
    coordinates: { lat: 0, lng: 0 },
    locationLabel: "Find us",
  },

  // Company statistics: none published until KJT TECHNOLOGIES supplies verified figures.
  stats: [],

};

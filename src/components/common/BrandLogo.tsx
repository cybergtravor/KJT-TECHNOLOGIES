/**
 * =====================================================================
 * BRAND LOGO — KJT TECHNOLOGIES
 * =====================================================================
 * Renders the official logo. Files live in public/images/branding/:
 *   kjt-logo.png          light backgrounds (header, admin, about)
 *   kjt-logo-on-dark.png  navy/dark backgrounds (footer)
 * Paths are configured in src/config/company.ts (companyConfig.logo).
 *
 * The image keeps its natural aspect ratio (h-* + w-auto + object-contain),
 * so it is never stretched or cropped.
 * =====================================================================
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { companyConfig } from '../../config/company';

interface BrandLogoProps {
  /** "light" = logo is placed on a light background, "dark" = on navy. */
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  disableLink?: boolean;
  to?: string;
}

// Intrinsic pixel sizes of the files, used to reserve space (no layout shift)
const FILES = {
  light: { width: 640, height: 226 },
  dark: { width: 928, height: 220 },
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'light',
  size = 'md',
  className = '',
  disableLink = false,
  to = '/',
}) => {
  const src = variant === 'dark' ? companyConfig.logo.onDarkPath : companyConfig.logo.path;
  const heightClass = {
    sm: 'h-9',
    md: 'h-12 lg:h-14',
    lg: 'h-14 sm:h-16',
  }[size];

  const img = (
    <img
      src={src}
      alt={companyConfig.logo.alt}
      width={FILES[variant].width}
      height={FILES[variant].height}
      className={`${heightClass} w-auto max-w-full object-contain`}
      decoding="async"
    />
  );

  if (disableLink) {
    return <span className={`inline-flex items-center ${className}`}>{img}</span>;
  }

  return (
    <Link
      to={to}
      className={`inline-flex items-center rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${className}`}
      aria-label={`${companyConfig.name} — home`}
    >
      {img}
    </Link>
  );
};

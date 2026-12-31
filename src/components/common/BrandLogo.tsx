/**
 * =====================================================================
 * BRAND LOGO — KJT TECHNOLOGIES
 * =====================================================================
 * Renders the official horizontal logo from the KJT Technologies Brand
 * Usage Guide v1.0 (vector artwork in public/images/branding/):
 *   kjt-logo-horizontal.svg          full colour — white / light backgrounds
 *   kjt-logo-horizontal-on-dark.svg  colour on dark — deep navy backgrounds
 * Paths are configured in src/config/company.ts (companyConfig.logo).
 *
 * The image keeps its natural aspect ratio (h-* + w-auto), so it is never
 * stretched. Sizes stay above the guide's 140 px minimum width.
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

// Intrinsic sizes (viewBox) of the artwork, used to reserve space (no layout shift)
const FILES = {
  light: { width: 255, height: 30 },
  dark: { width: 172, height: 20 },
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
    sm: 'h-[22px]',
    md: 'h-[26px] lg:h-[22px] xl:h-[30px]',
    lg: 'h-8 sm:h-9',
  }[size];

  const img = (
    <img
      src={src}
      alt={companyConfig.logo.alt}
      width={FILES[variant].width}
      height={FILES[variant].height}
      className={`${heightClass} w-auto max-w-full`}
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

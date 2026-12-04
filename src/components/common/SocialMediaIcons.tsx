/**
 * Social media links. Platforms whose link is empty in
 * src/config/company.ts (socialLinks) are hidden automatically.
 */
import React from 'react';
import { FaFacebookF, FaInstagram, FaLinkedinIn, FaYoutube, FaXTwitter, FaTiktok } from 'react-icons/fa6';
import { useCompany } from '../../lib/siteContent';

const platforms = [
  { key: 'facebook', name: 'Facebook', Icon: FaFacebookF },
  { key: 'linkedin', name: 'LinkedIn', Icon: FaLinkedinIn },
  { key: 'instagram', name: 'Instagram', Icon: FaInstagram },
  { key: 'twitter', name: 'X (Twitter)', Icon: FaXTwitter },
  { key: 'youtube', name: 'YouTube', Icon: FaYoutube },
  { key: 'tiktok', name: 'TikTok', Icon: FaTiktok },
] as const;

export const SocialMediaIcons: React.FC<{ className?: string }> = ({ className = '' }) => {
  const companyConfig = useCompany();
  const links = platforms.filter((p) => Boolean(companyConfig.socialLinks[p.key]));
  if (links.length === 0) return null;
  return (
    <ul className={`flex flex-wrap gap-2 ${className}`} aria-label="Social media">
      {links.map(({ key, name, Icon }) => (
        <li key={key}>
          <a
            href={companyConfig.socialLinks[key]}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${companyConfig.name} on ${name}`}
            title={name}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-line text-ink-muted hover:border-brand-600 hover:text-brand-600"
          >
            <Icon size={16} />
          </a>
        </li>
      ))}
    </ul>
  );
};

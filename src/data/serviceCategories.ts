/**
 * SERVICE CATEGORIES — single source for the header mega menu, footer,
 * homepage and services overview. Each `slug` must match a `slug` in
 * src/data/servicesData.ts (that file holds the full service details).
 */
export interface ServiceCategoryGroup {
  name: string;
  /** Short plain-language summary shown on the homepage and services page. */
  summary: string;
  items: { title: string; slug: string }[];
}

export const serviceCategories: ServiceCategoryGroup[] = [
  {
    name: 'Software & Web',
    summary: 'Websites, web and mobile applications, and desktop software built around how your organisation actually works.',
    items: [
      { title: 'Website Design & Development', slug: 'website-design-and-development' },
      { title: 'Web Application Development', slug: 'web-application-development' },
      { title: 'Mobile App Development', slug: 'mobile-app-development' },
      { title: 'Desktop Software Development', slug: 'desktop-software-development' },
      { title: 'UI/UX Design', slug: 'ui-ux-design' },
      { title: 'Database Design & Management', slug: 'database-design-and-management' },
    ],
  },
  {
    name: 'Security & Surveillance',
    summary: 'Protect your systems, data and premises with security assessments, CCTV, access control and reliable backups.',
    items: [
      { title: 'Cybersecurity Services', slug: 'cybersecurity-services' },
      { title: 'CCTV & Security Cameras', slug: 'cctv-and-security-camera-installation' },
      { title: 'Access Control & Biometrics', slug: 'access-control-and-biometric-systems' },
      { title: 'Data Protection & Backup', slug: 'data-protection-and-backup-solutions' },
    ],
  },
  {
    name: 'Infrastructure & Cloud',
    summary: 'Well-planned networks, servers, cloud services, hosting and business email that stay up and are easy to manage.',
    items: [
      { title: 'Computer Networking', slug: 'computer-networking' },
      { title: 'Cloud Solutions', slug: 'cloud-solutions' },
      { title: 'Server Installation & Management', slug: 'server-installation-and-management' },
      { title: 'Domain Registration & Hosting', slug: 'domain-registration-and-web-hosting' },
      { title: 'Business Email Setup', slug: 'email-and-business-communication-setup' },
    ],
  },
  {
    name: 'Business & School Systems',
    summary: 'Management systems for schools and businesses: records, fees, inventory, sales and reporting in one place.',
    items: [
      { title: 'School Management Systems', slug: 'school-management-systems' },
      { title: 'Business Management Systems', slug: 'business-management-systems' },
    ],
  },
  {
    name: 'Support & Consulting',
    summary: 'Ongoing IT support, repairs, staff training and practical advice on modernising your operations.',
    items: [
      { title: 'IT Support & Maintenance', slug: 'it-support-and-maintenance' },
      { title: 'Computer Repair & Upgrades', slug: 'computer-repair-and-upgrades' },
      { title: 'Digital Transformation Consulting', slug: 'digital-transformation-consulting' },
      { title: 'Search Engine Optimisation', slug: 'search-engine-optimization' },
      { title: 'ICT Training & Consultancy', slug: 'ict-training-and-consultancy' },
    ],
  },
];

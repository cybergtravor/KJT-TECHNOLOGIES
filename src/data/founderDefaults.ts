/**
 * Founder portfolio — the content supplied by KJT TECHNOLOGIES.
 *
 * The biography paragraphs below are the supplied text, unchanged and in
 * their original order, grouped under the section headings requested for
 * the About area. Nothing here is invented: no qualifications, university
 * names, employers, awards or dates beyond those provided (only 2025, the
 * year KJT TECHNOLOGIES was established, has a date).
 *
 * This file seeds the database (scripts/founder-seed.mts) and is the
 * fallback when no database is configured. After the migration, the
 * published copy in public.founder_profile is what visitors see.
 */
import type { FounderContent } from '../lib/founder';

const p = (t: string) => `<p>${t}</p>`;

export const FOUNDER_WHATSAPP_MESSAGE =
  'Hello Katumba, I visited your portfolio on the KJT TECHNOLOGIES website and would like to discuss a technology-related opportunity or project with you.';

export const FOUNDER_DEFAULTS: FounderContent = {
  fullName: 'Katumba Jonah Travor',
  title: 'Founder, KJT TECHNOLOGIES',
  roles: ['Founder, KJT TECHNOLOGIES', 'ICT & Business Teacher', 'Self-taught Software Developer', 'Cybersecurity & Digital Forensics Student'],
  headline: 'Building Technology. Exploring Possibilities. Creating Digital Solutions.',
  heroDescription:
    'Technology enthusiast, educator and self-taught software developer passionate about building innovative digital solutions through software engineering, AI-assisted development and continuous learning.',
  portrait: null,
  aboutHeading: 'About Katumba Jonah Travor',
  sections: [
    {
      id: 'introduction',
      heading: 'Introduction',
      visible: true,
      html:
        p('Katumba Jonah Travor is a technology enthusiast, educator and aspiring cybersecurity professional with a strong passion for software development, digital innovation and the transformative power of technology.') +
        p('He is the founder of KJT TECHNOLOGIES, a technology company established in 2025 with a vision of delivering innovative software solutions, developing practical digital products and helping organisations embrace technology to solve real-world challenges.'),
    },
    {
      id: 'software-development-journey',
      heading: 'Software development journey',
      visible: true,
      html: p('A self-taught software developer, Katumba has developed his technical abilities through independent learning, hands-on experimentation, continuous research and building practical software applications. He is particularly interested in the evolving relationship between artificial intelligence and software engineering, exploring how AI-assisted development tools can accelerate the design, development and implementation of useful digital solutions.'),
    },
    {
      id: 'technology-journey',
      heading: 'Technology journey',
      visible: true,
      html: p('His work involves exploring software architecture, web application development, progressive web applications, business management systems, database technologies, automation and emerging technology.'),
    },
    {
      id: 'teaching-and-education',
      heading: 'Teaching and education',
      visible: true,
      html: p('Beyond software development, Katumba has a background in ICT and Business education. His teaching experience has strengthened his interest in technology literacy, problem-solving, digital skills development and making complex technological concepts easier to understand.'),
    },
    {
      id: 'cybersecurity-studies',
      heading: 'Cybersecurity studies',
      visible: true,
      html: p('He is also pursuing university studies in Cybersecurity and Digital Forensics, further developing his understanding of information security, digital investigations, cyber threats and the importance of protecting information systems in an increasingly connected world.'),
    },
    {
      id: 'entrepreneurship',
      heading: 'Entrepreneurship',
      visible: true,
      html: p('Through KJT TECHNOLOGIES, he aims to turn technological ideas into practical solutions, develop meaningful digital products and contribute to the advancement of technology in Uganda and beyond.'),
    },
    {
      id: 'philosophy',
      heading: 'Philosophy',
      visible: true,
      html: p("His philosophy is built around continuous learning, practical innovation and the belief that technology should not simply be impressive; it should solve problems, create opportunities and make people's lives and work better."),
    },
  ],
  motto: 'Learn continuously. Build boldly. Innovate responsibly.',
  timeline: [
    {
      id: 'kjt-established',
      title: 'Establishment of KJT TECHNOLOGIES',
      date: '2025',
      description: 'Founded KJT TECHNOLOGIES with a vision of delivering innovative software solutions, developing practical digital products and helping organisations embrace technology to solve real-world challenges.',
      visible: true,
    },
    {
      id: 'self-directed-learning',
      title: 'Continuous self-directed learning',
      date: '',
      description: 'Developing technical abilities through independent learning, hands-on experimentation, continuous research and building practical software applications.',
      visible: true,
    },
    {
      id: 'ict-business-education',
      title: 'ICT and Business Education',
      date: '',
      description: 'A background in ICT and Business education that strengthened his interest in technology literacy, problem-solving, digital skills development and making complex technological concepts easier to understand.',
      visible: true,
    },
    {
      id: 'cybersecurity-studies',
      title: 'Cybersecurity and Digital Forensics Studies',
      date: '',
      description: 'University studies in Cybersecurity and Digital Forensics: information security, digital investigations, cyber threats and protecting information systems.',
      visible: true,
    },
  ],
  portfolioIntro: 'Software products and systems developed through KJT TECHNOLOGIES. Each links to its full page, with screenshots, technologies and status taken from the portfolio.',
  portfolio: [
    {
      id: 'skulora',
      kind: 'product',
      ref: 'skulora',
      role: '',
      capabilities: [
        'School administration',
        'Academic management',
        'Financial management',
        'Parent and student engagement',
        'Digital learning resources',
        'Institutional reporting',
      ],
      statusLabel: '',
      demoUrl: '',
      relatedArticleSlugs: [],
      featured: true,
      visible: true,
    },
    {
      id: 'kagms',
      kind: 'project',
      ref: 'kikugi-auto-garage-management-system-kagms',
      role: '',
      capabilities: [],
      statusLabel: '',
      demoUrl: '',
      relatedArticleSlugs: [],
      featured: false,
      visible: true,
    },
    {
      id: 'bursarpro',
      kind: 'project',
      ref: 'bursarpro-ug-school-fees-management-and-bursary-system',
      role: '',
      capabilities: [],
      statusLabel: '',
      demoUrl: '',
      relatedArticleSlugs: [],
      featured: false,
      visible: true,
    },
  ],
  interestsIntro: 'Areas Katumba works in and continues to study. These are interests and areas of practice, not claims of certified expertise.',
  interests: [
    {
      id: 'software-engineering',
      category: 'Software engineering',
      items: [
        { id: 'software-development', label: 'Software development', icon: 'code' },
        { id: 'web-apps', label: 'Web application development', icon: 'globe' },
        { id: 'ai-assisted', label: 'AI-assisted software development', icon: 'sparkles' },
        { id: 'pwa', label: 'Progressive Web Applications', icon: 'smartphone' },
      ],
    },
    {
      id: 'data-business',
      category: 'Data and business systems',
      items: [
        { id: 'databases', label: 'Database management', icon: 'database' },
        { id: 'business-tech', label: 'Business technology solutions', icon: 'briefcase' },
        { id: 'automation', label: 'Automation', icon: 'workflow' },
        { id: 'digital-transformation', label: 'Digital transformation', icon: 'trending' },
      ],
    },
    {
      id: 'security',
      category: 'Security',
      items: [
        { id: 'cybersecurity', label: 'Cybersecurity', icon: 'shield' },
        { id: 'digital-forensics', label: 'Digital forensics', icon: 'fingerprint' },
      ],
    },
    {
      id: 'education',
      category: 'Education',
      items: [{ id: 'tech-education', label: 'Technology education', icon: 'graduation' }],
    },
  ],
  teaching: {
    intro: 'As an ICT and Business teacher, Katumba brings a classroom perspective to technology: ideas are only useful when people can understand them and put them to work. His interests in education include:',
    focus: [
      'Technology education',
      'Digital literacy',
      'Computer studies',
      'Practical software skills',
      'Business education',
      'Encouraging innovation and problem-solving among learners',
    ],
    activities: [],
  },
  insights: {
    intro: 'Articles and thoughts from Katumba on software development, AI, cybersecurity, technology entrepreneurship and lessons learned while building products.',
    articleSlugs: [],
  },
  contact: {
    heading: "Have an Idea? Let's Talk Technology.",
    text: 'Whether it is a software idea, a school or business system, a digital product or a conversation about technology, you can reach Katumba directly.',
    whatsappNumber: '256708947448',
    whatsappMessage: FOUNDER_WHATSAPP_MESSAGE,
    email: 'travortechguy@gmail.com',
    showForm: true,
  },
  seo: {
    title: 'Katumba Jonah Travor — Founder of KJT TECHNOLOGIES',
    description:
      'Katumba Jonah Travor, founder of KJT TECHNOLOGIES: a self-taught software developer, ICT and Business teacher and Cybersecurity and Digital Forensics student.',
    imageUrl: '',
    imageAlt: '',
    canonicalPath: '/founder',
    noindex: false,
  },
  visibility: { about: true, timeline: true, portfolio: true, interests: true, teaching: true, insights: true, contact: true },
};

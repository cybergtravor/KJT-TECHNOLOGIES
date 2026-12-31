/**
 * SKULORA product content — the single source for the /products/skulora page and the
 * homepage showcase.
 *
 * SKULORA is developed, owned and marketed by KJT TECHNOLOGIES. Copy here follows the
 * product brief supplied by KJT TECHNOLOGIES. The SKULORA application itself is NOT in
 * this repository, so no capability below has been verified against the running product.
 *
 * `status` controls how a module is presented publicly:
 *   - 'available'   → shown as a current capability (use only after KJT has confirmed it
 *                     works in production — see docs/SKULORA_FEATURE_VERIFICATION.md)
 *   - 'designed'    → shown with "designed to" wording, no production-readiness claim
 *   - 'developing'  → badge "In development"; never described as available
 *   - 'planned'     → badge "On the roadmap"
 * Change a status here once KJT has confirmed it; the page updates automatically.
 */

export type ModuleStatus = 'available' | 'designed' | 'developing' | 'planned';

export const skuloraStatusLabel: Record<ModuleStatus, string | null> = {
  available: null,
  designed: null,
  developing: 'In development',
  planned: 'On the roadmap',
};

export const skulora = {
  name: 'SKULORA',
  category: 'School Management and Education Technology SaaS Platform',
  slogan: 'Everything Your School Needs, Connected in One Place.',
  tagline: 'A Smarter Way to Run a School.',
  headline: 'Run Your School Smarter. Manage Everything Together.',
  heroDescription:
    'SKULORA is an integrated school management platform developed by KJT TECHNOLOGIES to help schools manage their academic, administrative, financial and communication processes through one connected digital environment.',
  positioning:
    'Developed by KJT TECHNOLOGIES, SKULORA brings school administration, academic management, finance, communication and educational intelligence together in one connected platform.',
  logo: '/images/products/skulora/skulora-logo-trimmed.png',
  logoWidth: 955,
  logoHeight: 210,
  symbol: '/images/products/skulora/skulora-symbol.png',
  ogImage: '/images/products/skulora/skulora-og.jpg',
  path: '/products/skulora',
};

export const heroHighlights = [
  'Smarter school administration',
  'Connected academic management',
  'Simplified school finance',
  'Better parent engagement',
  'Intelligent academic reporting',
  'Multi-curriculum support',
];

export type IconName =
  | 'admin' | 'learners' | 'academic' | 'curriculum' | 'assessment' | 'teacher' | 'finance'
  | 'parent' | 'student' | 'dos' | 'calendar' | 'communication' | 'operations' | 'analytics'
  | 'offline' | 'resources' | 'fragmented' | 'monitoring' | 'workload' | 'visibility' | 'security'
  | 'portal' | 'scale' | 'growth' | 'owner' | 'bursar';

export const problems: { icon: IconName; title: string; problem: string; answer: string }[] = [
  {
    icon: 'fragmented',
    title: 'Fragmented school administration',
    problem: 'Many schools rely on several disconnected systems, spreadsheets and paper records.',
    answer: 'SKULORA brings the important school management processes together in one environment.',
  },
  {
    icon: 'monitoring',
    title: 'Difficult academic monitoring',
    problem: 'School leaders struggle to follow learner performance, assessment progress and academic trends.',
    answer: 'Connected academic records, reports and performance information give leaders a clearer view.',
  },
  {
    icon: 'finance',
    title: 'Complicated school finance',
    problem: 'Fees, payments, balances, invoices and receipts are hard to track when records are scattered.',
    answer: 'Integrated school finance keeps fees, payments and statements together, with financial reports.',
  },
  {
    icon: 'communication',
    title: 'Poor parent–school communication',
    problem: 'Parents do not always receive timely information about fees, progress, attendance and activities.',
    answer: 'A dedicated parent portal and school communication tools keep families informed.',
  },
  {
    icon: 'workload',
    title: 'Teacher administrative workload',
    problem: 'Teachers spend considerable time preparing records and entering assessment results.',
    answer: 'Connected teacher tools are designed to streamline routine records and assessment entry.',
  },
  {
    icon: 'visibility',
    title: 'Limited management visibility',
    problem: 'Owners and administrators may lack a clear overview of school performance and operations.',
    answer: 'Management dashboards and reports bring the key figures into one place.',
  },
];

export interface SkuloraModule {
  id: string;
  icon: IconName;
  group: 'Administration' | 'Academics' | 'People' | 'Operations';
  title: string;
  summary: string;
  capabilities: string[];
  status: ModuleStatus;
}

/** Core modules shown in the module explorer. Curriculum, NCDC assessment, finance,
 *  parent portal, offline and EduConnect have their own sections further down. */
export const modules: SkuloraModule[] = [
  {
    id: 'administration',
    icon: 'admin',
    group: 'Administration',
    title: 'School administration and management',
    summary:
      'Manage the school profile, academic years, classes, people and day-to-day administration from one central environment.',
    capabilities: [
      'School registration and onboarding', 'School profile management', 'Academic year and term management',
      'Class and stream management', 'Student admissions and records', 'Parent and guardian records',
      'Teacher and staff management', 'Role-based user accounts', 'Staff assignments', 'School documents',
      'Administrative workflows', 'School announcements', 'Multi-campus management', 'Operational dashboards',
    ],
    status: 'designed',
  },
  {
    id: 'learners',
    icon: 'learners',
    group: 'Administration',
    title: 'Student admissions and learner management',
    summary:
      'Follow each learner from admission to completion. Learners keep their academic identity and history as they move through the school.',
    capabilities: [
      'Student registration and digital admission forms', 'Learner profiles', 'Parent and guardian details',
      'Admission numbers', 'Supporting document uploads', 'Class and stream allocation', 'Academic history',
      'Transfers and promotion', 'Enrolment history', 'Attendance records', 'Student document management',
      'Student identity and QR-code capabilities',
    ],
    status: 'designed',
  },
  {
    id: 'academic',
    icon: 'academic',
    group: 'Academics',
    title: 'Academic management',
    summary:
      'Structured academic management — subjects, assignments, timetables, assessment and reports — rather than a place to store marks.',
    capabilities: [
      'Curriculum configuration', 'Subject management', 'Class, stream and teacher–subject assignments',
      'Academic years and terms', 'Lesson and examination timetables', 'Continuous assessment',
      'Examination management', 'Report-card generation', 'Progress monitoring', 'Promotion management',
      'Academic analytics',
    ],
    status: 'designed',
  },
  {
    id: 'teachers',
    icon: 'teacher',
    group: 'People',
    title: 'Teacher management and teacher portal',
    summary:
      'Teachers get their own working environment for timetables, attendance and assessment, instead of depending on the administrator for every task.',
    capabilities: [
      'Teacher registration and professional profiles', 'Qualifications and employment records',
      'Full-time, part-time and contract arrangements', 'Subject specialisation and teaching assignments',
      'Class allocation and workload', 'Timetables and lesson schedules', 'Attendance and leave',
      'Assessment entry', 'Lesson preparation and teaching resources', 'Teacher notifications',
      'Substitute teacher management',
    ],
    status: 'designed',
  },
  {
    id: 'students',
    icon: 'student',
    group: 'People',
    title: 'Student portal',
    summary: 'Learners can see the academic information that concerns them, in one place.',
    capabilities: [
      'Student profile and class information', 'Timetable and examination schedules', 'Academic progress',
      'Published results', 'Learning resources and activities', 'School announcements', 'Attendance information',
    ],
    status: 'designed',
  },
  {
    id: 'dos',
    icon: 'dos',
    group: 'Academics',
    title: 'Director of Studies and academic intelligence',
    summary:
      'The DOS can monitor assessment completeness, subject and class performance, and identify gaps that need attention.',
    capabilities: [
      'Academic dashboards', 'Subject and class performance analysis', 'Teacher assessment monitoring',
      'Examination analysis', 'Continuous assessment and AoI oversight', 'Project-work monitoring',
      'Subject combination management', 'Timetable and calendar oversight', 'Assessment completeness monitoring',
      'Academic intervention tracking',
    ],
    status: 'designed',
  },
  {
    id: 'calendar',
    icon: 'calendar',
    group: 'Operations',
    title: 'School calendar and timetables',
    summary:
      'Connected scheduling for terms, examinations, events and lessons helps reduce clashes and improve coordination.',
    capabilities: [
      'Academic calendar generation and manual editing', 'Term, examination and holiday dates',
      'Events, staff and parent meetings', 'School-branded calendar documents', 'Calendar publication',
      'Teacher, class and examination timetables', 'Teacher availability', 'Timetable conflict detection',
    ],
    status: 'designed',
  },
  {
    id: 'communication',
    icon: 'communication',
    group: 'Operations',
    title: 'Communication and notifications',
    summary:
      'In-app announcements and notifications for parents, teachers and students — attendance, fees, academics and timetable changes.',
    capabilities: [
      'School announcements', 'Parent, teacher and student notifications', 'Attendance alerts', 'Fee reminders',
      'Academic and examination reminders', 'Timetable and calendar updates', 'In-app communication',
    ],
    status: 'designed',
  },
  {
    id: 'operations',
    icon: 'operations',
    group: 'Operations',
    title: 'School operations',
    summary:
      'Configurable modules for the wider running of a school. Availability differs by module — we confirm which are active during your demonstration.',
    capabilities: [
      'Library management', 'Transport management', 'Boarding management', 'Meals management',
      'Inventory and assets', 'Visitor management', 'Helpdesk and support', 'Operational reporting',
    ],
    status: 'developing',
  },
  {
    id: 'analytics',
    icon: 'analytics',
    group: 'Administration',
    title: 'Management intelligence and analytics',
    summary:
      'Organised school information to help leaders make informed decisions. Insights support people’s judgement; they do not replace it.',
    capabilities: [
      'School-owner dashboard', 'Academic performance summaries', 'Enrolment trends', 'Attendance summaries',
      'Fee collection and outstanding balances', 'Staff information', 'Assessment completeness',
      'Performance trends', 'Early intervention insights', 'Management reporting',
    ],
    status: 'designed',
  },
];

export const curricula = {
  uganda: {
    title: 'Uganda National Curriculum',
    points: [
      'Primary, Lower Secondary and Advanced Secondary pathways',
      'PLE-, UCE- and UACE-related academic reporting',
      'Competency-based assessment support',
      'NCDC-aligned assessment configurations',
      'AoI and project assessment workflows',
      'Configurable assessment descriptors',
      'Curriculum-specific report cards',
    ],
  },
  cambridge: {
    title: 'Cambridge International',
    points: [
      'Early Years, Primary and Lower Secondary',
      'Upper Secondary and Advanced level',
      'Subject and class configurations',
      'Curriculum-specific assessment',
      'Cambridge-oriented academic reports',
    ],
  },
  other: {
    title: 'Designed for further systems',
    intro:
      'The curriculum architecture is designed to accommodate other education systems. These are not yet advertised as operational — ask us about your system.',
    systems: ['Kenya', 'Tanzania', 'Rwanda', 'Burundi', 'South Sudan', 'Sudan', 'International Baccalaureate', 'Canadian curriculum'],
  },
};

export const ncdc = {
  features: [
    'Activities of Integration (AoI) management', 'Configurable competency rubrics', 'Assessment criteria',
    'Teacher scoring interfaces', 'Individual and group project assessment', 'Generic skills tracking',
    'Project work management', 'Assessment evidence attachments', 'Teacher feedback',
    'Remedial and re-assessment records', 'Assessment moderation and history', 'DOS assessment monitoring',
    'Competency-based report cards',
  ],
  benefits: [
    { title: 'Less repetitive administration', text: 'Rubrics and criteria are set up once and reused across classes.' },
    { title: 'Consistent records', text: 'Every learner’s scores, feedback and evidence are kept in the same structure.' },
    { title: 'Organised AoIs and projects', text: 'Teachers plan, score and follow up AoIs and project work in one place.' },
    { title: 'DOS oversight', text: 'Completeness and moderation can be monitored across subjects and classes.' },
  ],
};

export const finance = {
  features: [
    'School fee structures', 'Individual learner fee arrangements', 'Discounts and scholarships',
    'Instalment schedules', 'Fee invoices', 'Payment records and verification', 'Receipt generation',
    'Outstanding balance tracking', 'Learner and parent financial statements', 'Family fees statements',
    'Multiple-child family accounts', 'Expenses', 'Financial reports and reconciliation',
    'Fee collection monitoring', 'Finance role permissions',
  ],
};

export const parentPortal = [
  'Linked accounts for several children', 'Child academic profiles', 'Attendance information',
  'Published report cards and progress', 'Teacher feedback', 'Announcements and school calendar',
  'Fee statements and individual invoices', 'Family fees statement', 'Payment history and official receipts',
  'Proof-of-payment submission', 'Project material notices', 'Communication with the school',
];

export const offline = [
  { title: 'Installable app', text: 'Install SKULORA on supported phones, tablets and computers as a Progressive Web App.' },
  { title: 'Responsive on every screen', text: 'Mobile-friendly workflows designed for the devices staff and parents already use.' },
  { title: 'Previously synchronised information', text: 'Supported information stays available when the connection drops.' },
  { title: 'Synchronise when connected', text: 'Supported records captured offline are synchronised when connectivity returns.' },
];

export const eduConnect = [
  'Educational resources and lesson notes', 'Teacher guidance materials', 'Past, topical and mock papers',
  'Assessment resources and marking guides', 'AoI activities and project ideas', 'Teacher training resources',
  'Educational consultancy services', 'Moderated partner resource contributions',
];

export const audiences: { icon: IconName; title: string; points: string[] }[] = [
  { icon: 'owner', title: 'School owners and proprietors', points: ['Overview of school operations', 'Financial visibility', 'Academic performance', 'Management reports'] },
  { icon: 'admin', title: 'Headteachers and administrators', points: ['Student and staff records', 'Attendance', 'Calendars', 'Communication and reports'] },
  { icon: 'dos', title: 'Directors of Studies', points: ['Academic monitoring', 'Assessment and examinations', 'AoI oversight', 'Curriculum management'] },
  { icon: 'bursar', title: 'Bursars and accountants', points: ['Fees and invoices', 'Payments and receipts', 'Statements', 'Reconciliation and reports'] },
  { icon: 'teacher', title: 'Teachers', points: ['Assignments and timetables', 'Attendance', 'Assessment, AoIs and projects', 'Learner feedback'] },
  { icon: 'parent', title: 'Parents and guardians', points: ['Children’s progress', 'Report cards and attendance', 'Fees, payments and receipts', 'School communication'] },
  { icon: 'student', title: 'Students', points: ['Timetables', 'Learning information', 'Published results', 'School notices'] },
];

export const differentiators: { icon: IconName; title: string; text: string }[] = [
  { icon: 'fragmented', title: 'One connected school environment', text: 'Manage the important school operations from one platform instead of several disconnected systems.' },
  { icon: 'curriculum', title: 'Designed for diverse education systems', text: 'Configurable academic structures for national and international curriculum pathways.' },
  { icon: 'finance', title: 'Individual learner fee management', text: 'Agreed fee arrangements per learner, without changing the standard class fee structure.' },
  { icon: 'parent', title: 'Connected parent engagement', text: 'Parents follow academic and financial information without routine trips to the school.' },
  { icon: 'assessment', title: 'Competency-based assessment support', text: 'Tools for teachers and the DOS to manage AoIs, projects and competency reporting.' },
  { icon: 'offline', title: 'Offline-aware architecture', text: 'Selected workflows are designed for schools where connectivity is unreliable.' },
  { icon: 'portal', title: 'Role-based portals', text: 'Each stakeholder works in an environment suited to their role and permissions.' },
  { icon: 'scale', title: 'Built to scale', text: 'A multi-tenant SaaS design with securely separated environments for each school.' },
  { icon: 'growth', title: 'Continuous development', text: 'KJT TECHNOLOGIES develops and improves SKULORA as an evolving product.' },
];

export const securityPoints = [
  'Secure user authentication',
  'Role-based access to school records',
  'Separation of each school’s data',
  'Protected document storage',
  'Database access controls',
  'Audit trails for important operations',
  'Backup and recovery planning',
  'Secure development practices',
];

export const onboarding = [
  { title: 'Make an enquiry', text: 'Tell KJT TECHNOLOGIES about your school and what you would like SKULORA to help with.' },
  { title: 'Product demonstration', text: 'We demonstrate the capabilities relevant to you and discuss your school’s requirements.' },
  { title: 'School onboarding', text: 'Your school is registered and its academic structure, classes, users and settings are configured.' },
  { title: 'Training and adoption', text: 'Authorised staff receive guidance on the platform and the school begins working in SKULORA.' },
];

export const faqs: { q: string; a: string }[] = [
  { q: 'What is SKULORA?', a: 'SKULORA is an integrated school management platform developed by KJT TECHNOLOGIES to help schools manage academic, administrative, financial and communication activities.' },
  { q: 'Who developed SKULORA?', a: 'SKULORA is developed, owned and marketed by KJT TECHNOLOGIES.' },
  { q: 'Which schools can use SKULORA?', a: 'SKULORA is designed for different types of educational institutions, including schools following national and international curricula, subject to the availability of the configurations they need.' },
  { q: 'Does SKULORA support Uganda’s national curriculum?', a: 'SKULORA is designed to support Uganda’s national curriculum, including primary, lower-secondary and advanced-secondary academic workflows. The specific assessment and reporting configuration for your level is confirmed during the demonstration.' },
  { q: 'Does SKULORA support Cambridge International?', a: 'The platform supports configurable international curriculum pathways, including Cambridge-related structures where the relevant configurations are available.' },
  { q: 'Can parents access the system?', a: 'Yes. SKULORA includes a parent portal for permitted learner information, academic progress and financial records.' },
  { q: 'Can parents manage multiple children?', a: 'The parent experience is designed to link several children to one parent and show consolidated family information, while each child keeps an individual record.' },
  { q: 'Can learners in the same class pay different fees?', a: 'Yes. SKULORA supports individual learner fee arrangements, so a school can record different approved fee agreements for learners in the same class.' },
  { q: 'Can teachers record assessment results?', a: 'Yes. SKULORA includes teacher-facing academic and assessment workflows, including configurable competency-based assessment.' },
  { q: 'Does SKULORA work offline?', a: 'SKULORA is built as an installable Progressive Web App with offline support for selected workflows. Offline availability varies by module.' },
  { q: 'Is SKULORA endorsed by NCDC or UNEB?', a: 'No. SKULORA is designed to help schools manage assessment workflows in line with the published curriculum, but it is not endorsed by NCDC or UNEB.' },
  { q: 'How much does SKULORA cost?', a: 'Pricing depends on your school’s size, the modules you need and your operational requirements. Contact us for a quotation.' },
  { q: 'Can a school request a demonstration?', a: 'Yes. Use the enquiry form on this page, or contact KJT TECHNOLOGIES directly, to arrange a demonstration.' },
  { q: 'Who provides support?', a: 'KJT TECHNOLOGIES is responsible for the SKULORA product and its support arrangements.' },
];

/** Options for the demonstration request form (mirrored and enforced in api/_lib/skulora.ts). */
export const enquiryOptions = {
  learners: ['Fewer than 200', '200–499', '500–999', '1,000–1,999', '2,000 or more'],
  curricula: ['Uganda national curriculum', 'Cambridge International', 'Both national and Cambridge', 'Other national curriculum', 'International Baccalaureate', 'Other / not sure'],
  interests: [
    'Administration and admissions', 'Academic management', 'NCDC competency-based assessment',
    'School finance and fees', 'Parent portal', 'Teacher portal', 'Timetables and calendar',
    'Reports and analytics', 'Offline / mobile use', 'EduConnect resources',
  ],
};

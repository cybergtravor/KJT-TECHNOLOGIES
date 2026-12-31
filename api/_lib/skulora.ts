/**
 * Server-side validation for SKULORA demonstration requests submitted through
 * /api/contact-enquiry with `product: "skulora"`.
 *
 * The option lists mirror `enquiryOptions` in src/data/skulora.ts. Values outside these
 * lists are rejected (select fields) or dropped (areas of interest), so the stored
 * enquiry only ever contains known values plus the visitor's own free text.
 */

export const SKULORA_LEARNERS = ['Fewer than 200', '200–499', '500–999', '1,000–1,999', '2,000 or more'];
export const SKULORA_CURRICULA = [
  'Uganda national curriculum', 'Cambridge International', 'Both national and Cambridge',
  'Other national curriculum', 'International Baccalaureate', 'Other / not sure',
];
export const SKULORA_INTERESTS = [
  'Administration and admissions', 'Academic management', 'NCDC competency-based assessment',
  'School finance and fees', 'Parent portal', 'Teacher portal', 'Timetables and calendar',
  'Reports and analytics', 'Offline / mobile use', 'EduConnect resources',
];

const clean = (v: unknown, max: number) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max) : '';

export interface SkuloraEnquiry {
  schoolName: string;
  position: string;
  location: string;
  learners: string;
  curriculum: string;
  interests: string[];
  notes: string;
}

/** Validates the `details` object. Returns the first error message, or the cleaned values. */
export function parseSkuloraDetails(raw: unknown): { error: string } | { value: SkuloraEnquiry } {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const schoolName = clean(d.schoolName, 200);
  const position = clean(d.position, 120);
  const location = clean(d.location, 200);
  const learners = clean(d.learners, 40);
  const curriculum = clean(d.curriculum, 60);
  const notes = clean(d.notes, 3000);
  const interests = Array.isArray(d.interests)
    ? [...new Set(d.interests.filter((i): i is string => typeof i === 'string' && SKULORA_INTERESTS.includes(i)))]
    : [];

  if (schoolName.length < 2) return { error: 'Please enter the name of your school.' };
  if (position.length < 2) return { error: 'Please enter your position or role.' };
  if (location.length < 2) return { error: 'Please enter the school’s location.' };
  if (!SKULORA_LEARNERS.includes(learners)) return { error: 'Please choose the approximate number of learners.' };
  if (!SKULORA_CURRICULA.includes(curriculum)) return { error: 'Please choose the curriculum your school uses.' };
  if (!interests.length) return { error: 'Please choose at least one area of interest.' };
  return { value: { schoolName, position, location, learners, curriculum, interests, notes } };
}

/** Plain-text message stored with the enquiry (shown in CMS → Enquiries). */
export function composeSkuloraMessage(e: SkuloraEnquiry): string {
  return [
    'SKULORA demonstration request',
    '',
    `School: ${e.schoolName}`,
    `Position or role: ${e.position}`,
    `Location: ${e.location}`,
    `Number of learners: ${e.learners}`,
    `Curriculum: ${e.curriculum}`,
    `Areas of interest: ${e.interests.join('; ')}`,
    '',
    e.notes ? `Message:\n${e.notes}` : 'Message: (none)',
  ].join('\n');
}

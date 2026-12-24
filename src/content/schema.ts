import { z } from 'zod';

// Spec Section 6. Extensions are marked "ext:" and logged in docs/04-DECISIONS.md (C14, C15, C18).

export const Status = z.enum(['verified', 'confirm', 'todo', 'approval']);
// Only 'verified' values render. Anything else is hidden by the content helpers.

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const yearMonth = z.string().regex(/^\d{4}(-\d{2})?$/);

export const Link = z.object({ label: z.string(), href: z.url() });

export const Profile = z.object({
  fullName: z.string(),
  displayName: z.string(),
  role: z.string(),
  company: z.string(),
  headline: z.string(),
  oneLiner: z.string(),
  intro: z.string(),
  background: z.string().optional(), // ext: data §1 Background line, used by /resume (C14)
  goal: z.string(),
  nextDirections: z.array(z.string()),
  location: z.string(),
  email: z.email(),
  github: z.url(),
  linkedin: z.url().optional(),
  photo: z.string().optional(),
  openToWork: z.string().optional(),
  cvPdf: z.string(),
  languages: z.array(z.string()).default([]), // ext: D7
  // ext: siteUrl removed; getEnv().NEXT_PUBLIC_SITE_URL is the single source (C15)
});

export const Severity = z.enum([
  'critical',
  'serious',
  'high',
  'medium',
  'moderate',
  'low',
  'info',
]);

export const Finding = z.object({
  id: z.string(),
  title: z.string(),
  reference: z.string().optional(),
  severity: Severity,
  note: z.string().optional(),
  steps: z.array(z.string()).optional(),
  expected: z.string().optional(),
  actual: z.string().optional(),
  impact: z.string().optional(), // ext: FINDINGS.md Impact / Why it matters (C18)
  recommendation: z.string().optional(), // ext: FINDINGS.md Recommendation (C18)
  trackedBy: z.string().optional(),
  ticketStatus: z.string().optional(),
  evidenceIndex: z.number().int().optional(),
  sourceHref: z.url(),
});

export const Image = z.object({
  src: z.string(),
  alt: z.string().min(20),
  caption: z.string().optional(),
  width: z.number(),
  height: z.number(),
  /** The part shown when the picture is a small thumbnail: how much larger, and around which point (%). */
  thumb: z
    .object({
      zoom: z.number().min(1).max(3),
      x: z.number().min(0).max(100),
      y: z.number().min(0).max(100),
    })
    .optional(),
});

/** What kind of work a project is: the three filters on /projects (C65). */
export const ProjectCategory = z.enum(['app', 'testing', 'automation']);

/** One of Vincent's own repositories, or the capstone (C65). Every field is short on purpose. */
export const Project = z.object({
  slug: z.string(),
  name: z.string(),
  category: ProjectCategory,
  /** Has its own screen in the room on home. */
  featured: z.boolean(),
  order: z.number().int(),
  /** A real picture of the project, 16:10. Without one the project is shown as text. */
  cover: Image.optional(),
  /** What it is or what it proved, in one line: home, lists and cards. */
  line: z.string().max(100),
  /** The project's page opens with this. */
  summary: z.string().max(260),
  repo: z.url().optional(),
  /** The code is private: the page says so instead of linking to it. */
  privateCode: z.boolean().default(false),
  liveUrl: z.url().optional(),
  /** A results page the project publishes by itself. */
  report: Link.optional(),
  team: z.boolean().default(false),
  ciBadge: z.url().optional(),
  ciUrl: z.url().optional(),
  startDate: isoDate.optional(),
  endDate: isoDate.optional(),
  year: z
    .string()
    .regex(/^\d{4}$/)
    .optional(), // ext: C3
  stack: z.array(z.string()).min(1),
  built: z.array(z.string()).min(1).max(4),
  tested: z.array(z.string()).min(1).max(4),
  findings: z.array(Finding).default([]),
  decisions: z.array(z.string()).default([]),
  limits: z.array(z.string()).default([]),
  evidence: z.array(Image).default([]),
  tables: z
    .array(
      z.object({
        title: z.string(),
        columns: z.array(z.string()),
        rows: z.array(z.array(z.string())),
      }),
    )
    .default([]),
  status: Status,
});

export const Experience = z.object({
  slug: z.string(),
  company: z.string(),
  companyDescription: z.string().optional(),
  location: z.string().optional(),
  title: z.string(),
  start: yearMonth.or(isoDate),
  end: yearMonth.optional(),
  kind: z.enum(['job', 'internship', 'scholarship']),
  /** One plain sentence on what he does there (C65). */
  lead: z.string().optional(),
  bullets: z.array(z.string()),
  status: Status,
});

export const Certification = z.object({
  name: z.string(),
  issuer: z.string(),
  date: z.string(),
  credentialUrl: z.url().optional(),
});

export const SkillGroup = z.object({
  group: z.string(),
  skills: z.array(z.string()),
  evidence: z.array(z.object({ label: z.string(), href: z.string() })),
  learning: z.boolean().default(false),
});

export const Education = z.object({
  degree: z.string(),
  school: z.string(),
  graduated: yearMonth,
  gpa: z.string().optional(),
  honors: z.array(z.string()).default([]),
  coursework: z.array(z.string()).default([]),
  capstoneSlug: z.string().optional(),
  status: Status,
});

export const QaArea = z.string(); // ext: data 5.1 checklist areas (C14)

export type Status = z.output<typeof Status>;
export type Profile = z.output<typeof Profile>;
export type Severity = z.output<typeof Severity>;
export type Finding = z.output<typeof Finding>;
export type Image = z.output<typeof Image>;
export type ProjectCategory = z.output<typeof ProjectCategory>;
export type Project = z.output<typeof Project>;
export type Experience = z.output<typeof Experience>;
export type Certification = z.output<typeof Certification>;
export type SkillGroup = z.output<typeof SkillGroup>;
export type Education = z.output<typeof Education>;

export const Note = z.object({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  title: z.string(),
  summary: z.string(),
  date: isoDate,
  // 'selftest' notes exist only in the CI test build (E2E_SELFTEST=1).
  status: z.enum(['published', 'draft', 'selftest']),
});
export type Note = z.output<typeof Note>;

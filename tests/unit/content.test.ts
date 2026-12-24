import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import * as content from '@/content';
import { findBanned } from '@/lib/strings';

const { allContent, certifications, education, experience, profile, projects, qaAreas, skills } =
  content;
const dataFile = readFileSync('docs/01-PORTFOLIO-DATA.md', 'utf8');
const section = (from: string, to: string) =>
  dataFile.slice(dataFile.indexOf(from), dataFile.indexOf(to)).replace(/\s*\n\s*/g, ' ');

/** Every field name in the content, at any depth. */
function keysOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keysOf);
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, inner]) => [key, ...keysOf(inner)]);
}

describe('content integrity', () => {
  it('contains no placeholder markers or emojis', () => {
    expect(findBanned(allContent)).toEqual([]);
  });

  // C65 took these out; the tagline was not true (one finding has no test).
  it('keeps no metrics, tagline, timeline or case studies', () => {
    const gone = /^(metrics?|stats?|tagline|timeline|caseStud(y|ies)|hasCaseStudies|hook)$/i;
    expect(
      [...Object.keys(content), ...keysOf(allContent)].filter((key) => gone.test(key)),
    ).toEqual([]);
    expect(JSON.stringify(allContent)).not.toContain('Every finding has evidence');
  });
});

describe('profile', () => {
  it('omits fields that are TODO or not shown', () => {
    expect(profile.linkedin).toBeUndefined();
    expect(profile.openToWork).toBeUndefined();
  });

  it('carries the verified identity', () => {
    expect(profile.fullName).toBe('Vincent Jerico Alcuran');
    expect(profile.headline).toBe('Software QA/QC Engineer on the path to SDET.');
    expect(profile.languages).toEqual(['English', 'Tagalog']);
  });
});

describe('collections', () => {
  it('lists experience BossLabs first, then internship, then scholarship', () => {
    expect(experience.map((e) => e.kind)).toEqual(['job', 'internship', 'scholarship']);
  });

  it('has the 12 QA checklist areas on record and never claims 13', () => {
    expect(qaAreas).toHaveLength(12);
    expect(section('\n### 5.1 ', '\n## 6. ')).toContain(qaAreas.join(' · '));
  });

  it('has the eight certifications without credential URLs', () => {
    expect(certifications).toHaveLength(8);
    expect(certifications.every((c) => c.credentialUrl === undefined)).toBe(true);
  });

  it('marks only the Learning skill group as learning', () => {
    expect(skills.filter((s) => s.learning).map((s) => s.group)).toEqual(['Learning']);
  });

  it('links every skill to evidence that is a URL or a site path', () => {
    for (const { href } of skills.flatMap((s) => s.evidence)) {
      expect(href).toMatch(/^(https:\/\/|\/)/);
    }
  });

  it('links skills only to projects that exist', () => {
    const slugs = projects.map((p) => p.slug);
    const linked = skills
      .flatMap((s) => s.evidence)
      .flatMap(({ href }) => /^\/projects\/(.+)$/.exec(href)?.[1] ?? []);
    expect(linked.length).toBeGreaterThan(0);
    expect(linked.filter((slug) => !slugs.includes(slug))).toEqual([]);
  });

  it('has one education entry with the capstone linked', () => {
    expect(education).toHaveLength(1);
    expect(education[0]?.capstoneSlug).toBe('legatalink');
  });
});

// C65: "don't name the projects specifically, make it general".
describe('the BossLabs work', () => {
  const job = experience[0]!;
  const text = JSON.stringify(job);

  it('is told in general terms, in the words of the data file', () => {
    expect(job.company).toBe('BossLabs.AI');
    expect(job.end).toBeUndefined();
    const recorded = section('\n### 4.1 ', '\n### 4.2 ');
    for (const words of [job.companyDescription, job.title, job.lead, ...job.bullets]) {
      expect(words).toBeTruthy();
      expect(recorded).toContain(words);
    }
  });

  it('names no project and gives no industry, system, number or link of one', () => {
    expect(projects.filter((p) => text.includes(p.name) || text.includes(p.slug))).toEqual([]);
    expect(text).not.toMatch(/warehouse|accounting|retail|inventory|case stud/i);
    expect(text).not.toMatch(/https?:|\/work\//);
    expect(text.replace(job.start, '')).not.toMatch(/\d/);
  });

  it('sends the three old case-study addresses to /work for good', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://example.dev');
    const { default: config } = await import('../../next.config');
    vi.unstubAllEnvs();
    expect(await config.redirects?.()).toEqual(
      [
        'warehouse-operations-platform',
        'project-accounting-platform',
        'retail-operations-platform',
      ].map((slug) => ({ source: `/work/${slug}`, destination: '/work', permanent: true })),
    );
  });

  it('has no page of its own per project, and nothing links to one', () => {
    expect(JSON.stringify(allContent)).not.toMatch(/\/work\/[a-z]/);
  });
});

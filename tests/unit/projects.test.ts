import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { allContent, projects } from '@/content';
import type { Project } from '@/content/schema';
import { onStage, projectBySlug, projectsInOrder } from '@/lib/content';
import { categoryLabel } from '@/lib/labels';
import anchors from '../fixtures/finding-anchors.json';

const ORDER = [
  'gercon',
  'sentimo',
  'taskflow-under-test',
  'accessibility-testing',
  'performance-testing',
  'playwright-framework-template',
  'security-testing',
  'api-testing-framework',
  'playwright-ci',
  'qa-engineering-journey',
  'legatalink',
  'roll-a-restaurant',
];

const bySlug = projects.map((project) => [project.slug, project] as const);

/** Section 3 of the data file, cut at its headings: project name to the text under that heading. */
const dataFile = readFileSync('docs/01-PORTFOLIO-DATA.md', 'utf8');
const entries = new Map(
  dataFile
    .slice(dataFile.indexOf('\n## 3. '), dataFile.indexOf('\n## 4. '))
    .split(/\n### 3\.\d+ /)
    .slice(1)
    .map((entry) => {
      const [name, ...body] = entry.split('\n');
      return [name!.trim(), body.join('\n')] as const;
    }),
);
const entryOf = ({ name }: Project) => entries.get(name) ?? '';

/** `- Line: ...` */
const valueOf = (entry: string, label: string) =>
  new RegExp(`^- ${label}: (.+)$`, 'm').exec(entry)?.[1]?.trim();
/** `- Built:` and the bullets under it. */
const listOf = (entry: string, label: string) =>
  (new RegExp(`^- ${label}:\\n((?: {2}- .+\\n?)+)`, 'm').exec(entry)?.[1] ?? '')
    .split('\n')
    .filter(Boolean)
    .map((line) => line.replace(/^ {2}- /, '').trim());
/** `- Findings:` and the rows of the table under it, without the header. */
const tableOf = (entry: string, label: string) => {
  const lines = entry.split('\n');
  const from = lines.indexOf(`- ${label}:`);
  if (from < 0) return [];
  const rows = lines.slice(from + 2);
  const end = rows.findIndex((line) => !line.startsWith('|'));
  return rows
    .slice(0, end < 0 ? undefined : end)
    .filter((line) => !/^\| ---/.test(line))
    .map((line) =>
      line
        .slice(1, -1)
        .split('|')
        .map((cell) => cell.trim()),
    );
};

function imageSize(path: string): { width: number; height: number } {
  const bytes = readFileSync(path);
  if (path.endsWith('.png'))
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  if (bytes.readUInt16BE(0) !== 0xffd8) throw new Error(`${path} is not a JPEG`);
  // JPEG: walk segments to the first start-of-frame marker (SOF0–SOF15, except DHT/JPG/DAC).
  let offset = 2;
  while (offset < bytes.length) {
    const marker = bytes[offset + 1]!;
    const length = bytes.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { width: bytes.readUInt16BE(offset + 7), height: bytes.readUInt16BE(offset + 5) };
    }
    offset += 2 + length;
  }
  throw new Error(`No image size found in ${path}`);
}

const filesUnder = (dir: string) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((file) => file.isFile())
    .map((file) => join(file.parentPath, file.name));

describe('projects', () => {
  it('lists the twelve data-file projects in display order', () => {
    expect(projectsInOrder().map((p) => p.slug)).toEqual(ORDER);
    expect(new Set(projects.map((p) => p.order)).size).toBe(12);
    expect([...entries.keys()]).toEqual(projectsInOrder().map((p) => p.name));
  });

  // Word for word, and nothing left out: the data file says these sentences are what the site shows.
  it.each(bySlug)('%s says exactly what the data file records under its heading', (slug, p) => {
    const entry = entryOf(p);
    expect(entry).toContain(`- Slug: \`${slug}\``);
    expect(p.line).toBe(valueOf(entry, 'Line'));
    expect(p.summary).toBe(valueOf(entry, 'Summary'));
    expect(p.built).toEqual(listOf(entry, 'Built'));
    expect(p.tested).toEqual(listOf(entry, 'Tested'));
    expect(p.decisions).toEqual(listOf(entry, 'Decisions'));
    expect(p.limits).toEqual(listOf(entry, 'Limits'));
  });

  it.each(bySlug)('%s has the facts of its data-file entry', (_slug, p) => {
    const entry = entryOf(p);
    expect(categoryLabel(p.category)).toBe(valueOf(entry, 'Category'));
    expect(p.stack.join(' · ')).toBe(valueOf(entry, 'Stack'));
    expect(p.liveUrl).toBe(valueOf(entry, 'Live'));
    expect(p.year ?? [p.startDate, p.endDate].filter(Boolean).join(' to ')).toBe(
      valueOf(entry, 'Dates'),
    );
    if (p.report) expect(p.report.href).toBe(valueOf(entry, p.report.label));
    expect(p.team).toBe(/^- Team project/m.test(entry));
    const tables = [...entry.matchAll(/^- (.+):\n\n\|/gm)].map((match) => match[1]!);
    expect(p.tables.map((table) => table.title)).toEqual(tables.filter((t) => t !== 'Findings'));
    for (const table of p.tables)
      expect([table.columns, ...table.rows]).toEqual(tableOf(entry, table.title));
    expect(p.findings.map((f) => [f.id, f.title, f.reference ?? '', f.severity])).toEqual(
      tableOf(entry, 'Findings').slice(1),
    );
  });

  it('has the data-file finding counts', () => {
    const counts = Object.fromEntries(
      projects.filter((p) => p.findings.length > 0).map((p) => [p.slug, p.findings.length]),
    );
    expect(counts).toEqual({
      'accessibility-testing': 7,
      'security-testing': 8,
      'performance-testing': 5,
    });
  });

  it('has the accessibility severities from the data file', () => {
    const severities = projectBySlug('accessibility-testing')!.findings.map((f) => f.severity);
    expect(severities.filter((s) => s === 'critical')).toHaveLength(1);
    expect(severities.filter((s) => s === 'serious')).toHaveLength(3);
    expect(severities.filter((s) => s === 'moderate')).toHaveLength(3);
  });

  it('points every finding at a heading that exists in its source file', () => {
    const known = anchors as Record<string, { anchors: string[] }>;
    for (const finding of projects.flatMap((p) => p.findings)) {
      const [file, anchor] = finding.sourceHref.split('#');
      expect(known[file!], `${finding.id}: unknown source ${file}`).toBeDefined();
      expect(known[file!]!.anchors, `${finding.id}: missing anchor`).toContain(anchor);
    }
  });

  it('shows no live demo for TaskFlow (none deployed)', () => {
    expect(projectBySlug('taskflow-under-test')!.liveUrl).toBeUndefined();
  });
});

describe('project pictures', () => {
  const covered = projects.flatMap((p) => (p.cover ? [[p.slug, p.cover] as const] : []));

  it.each(covered)('%s ships its cover at 1600 by 1000', (slug, cover) => {
    expect(cover.src).toBe(`/images/projects/${slug}/cover.jpg`);
    expect(existsSync(`public${cover.src}`)).toBe(true);
    expect(imageSize(`public${cover.src}`)).toEqual({ width: 1600, height: 1000 });
    expect(cover).toMatchObject({ width: 1600, height: 1000 });
  });

  // Vincent, 2026-12-25: "remove the roblox ss image".
  it('has no picture of Roll a Restaurant, in the content or in public', () => {
    const roll = projectBySlug('roll-a-restaurant')!;
    expect(roll.cover).toBeUndefined();
    expect(roll.evidence).toEqual([]);
    expect(existsSync('public/images/projects/roll-a-restaurant')).toBe(false);
    expect(filesUnder('public').filter((file) => /roblox|roll-?a-?rest/i.test(file))).toEqual([]);
  });

  it('has a cover for every other project', () => {
    expect(projects.filter((p) => !p.cover).map((p) => p.slug)).toEqual(['roll-a-restaurant']);
  });

  it('puts six projects on stage, each with a cover', () => {
    const shown = projectsInOrder().filter(onStage);
    expect(shown.map((p) => p.slug)).toEqual(ORDER.slice(0, 6));
    expect(shown.every((p) => p.cover)).toBe(true);
    // The data file marks the same six.
    expect(projectsInOrder().filter((p) => entryOf(p).includes('has a screen on home'))).toEqual(
      shown,
    );
  });

  it('ships every evidence image at its declared size', () => {
    for (const image of projects.flatMap((p) => p.evidence)) {
      const path = `public${image.src}`;
      expect(existsSync(path), path).toBe(true);
      expect(imageSize(path), path).toEqual({ width: image.width, height: image.height });
    }
  });

  it('links evidence indexes to images that exist', () => {
    for (const project of projects) {
      for (const finding of project.findings) {
        if (finding.evidenceIndex === undefined) continue;
        expect(project.evidence[finding.evidenceIndex], finding.id).toBeDefined();
      }
    }
  });

  // A picture taken off the site must not stay downloadable at its old address.
  it('publishes no project picture that the site does not show', () => {
    const shown = projects.flatMap((p) => [...(p.cover ? [p.cover] : []), ...p.evidence]);
    expect(filesUnder('public/images/projects').sort()).toEqual(
      [...new Set(shown.map((image) => join('public', image.src)))].sort(),
    );
  });
});

describe('private code', () => {
  const closed = projects.filter((p) => p.privateCode || p.slug === 'legatalink');

  it('covers the three private apps and the LegataLink capstone', () => {
    expect(closed.map((p) => p.slug)).toEqual([
      'gercon',
      'sentimo',
      'legatalink',
      'roll-a-restaurant',
    ]);
    expect(projectBySlug('legatalink')!.team).toBe(true);
    for (const p of closed.filter((project) => project.privateCode))
      expect(valueOf(entryOf(p), 'Repo')).toBe('private');
  });

  it.each(closed.map((p) => [p.slug, p] as const))('%s has no repo and no CI', (_slug, p) => {
    expect(p.repo).toBeUndefined();
    expect(p.ciBadge).toBeUndefined();
    expect(p.ciUrl).toBeUndefined();
    expect(JSON.stringify(p)).not.toMatch(/github\.(com|io)/i);
  });

  it('is linked from nowhere in the content', () => {
    const open = projects.flatMap((p) => (p.repo ? [p.repo] : []));
    expect(open).toHaveLength(8);
    const links = JSON.stringify(allContent).match(/github\.com[^\s"'`)\\]*/gi) ?? [];
    expect(links.length).toBeGreaterThan(0);
    // Only the profile itself and the public repositories: also catches a private one under another name.
    const allowed = ['https://github.com/VincentJerico', ...open].map((url) => url.slice(8));
    const strangers = links.filter(
      (link) =>
        link !== allowed[0] && !allowed.slice(1).some((repo) => `${link}/`.startsWith(`${repo}/`)),
    );
    expect(strangers).toEqual([]);
    expect(JSON.stringify(allContent)).not.toContain('KyleReginaldo');
  });

  it('is all there is: every other project links its own repo, badge and CI runs', () => {
    for (const p of projects.filter((project) => !closed.includes(project))) {
      expect(p.repo, p.slug).toBe(valueOf(entryOf(p), 'Repo'));
      expect(p.ciBadge, p.slug).toBe(`${p.repo}/actions/workflows/ci.yml/badge.svg`);
      expect(p.ciUrl, p.slug).toBe(`${p.repo}/actions/workflows/ci.yml`);
    }
  });
});

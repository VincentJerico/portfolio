import type { ReactNode } from 'react';
import type { Project } from '@/content/schema';
import { CiBadge } from '@/components/ui/CiBadge';
import { SeverityChip } from '@/components/ui/SeverityChip';
import { formatDay, formatProjectPeriod } from '@/lib/format';
import type { RepoMeta } from '@/lib/github';
import { severityCounts } from '@/lib/labels';

/**
 * A project's facts beside its picture: where to see it, when, what the testing found, and the tools.
 * Finding counts open their tickets.
 */
export function RunSummaryPanel({
  project,
  github,
}: {
  project: Project;
  github?: RepoMeta | null;
}) {
  const period = formatProjectPeriod(project);
  const counts = severityCounts(project.findings);
  const links: [label: string, href: string][] = [];
  if (project.liveUrl) links.push(['Live site', project.liveUrl]);
  if (project.report) links.push([project.report.label, project.report.href]);
  if (project.repo) links.push(['Code on GitHub', project.repo]);

  const rows: [string, ReactNode][] = [];
  if (project.team) rows.push(['Team', 'Capstone, team project']);
  if (period) rows.push([project.startDate && !project.endDate ? 'Started' : 'Dates', period]);
  if (github) {
    rows.push([
      'Last commit',
      <time key="lc" dateTime={github.lastCommit}>
        {formatDay(github.lastCommit)}
      </time>,
    ]);
  }
  if (project.privateCode) rows.push(['Code', 'Private']);
  if (counts.length > 0) {
    rows.push([
      'Findings',
      // The links stay 44 px tall; the row keeps the height of the rows around it.
      <ul key="f" className="-my-3 flex flex-wrap gap-x-4">
        {counts.map(({ severity, count }) => (
          <li key={severity}>
            <a
              href={`#ticket-${project.findings.find((f) => f.severity === severity)!.id}`}
              data-open-severity={severity}
              className="inline-flex min-h-11 items-center no-underline hover:underline"
            >
              <SeverityChip severity={severity} count={count} />
            </a>
          </li>
        ))}
      </ul>,
    ]);
  }
  rows.push([
    'Tools',
    <ul key="tools" aria-label={`${project.name} tools`} className="flex flex-wrap gap-x-4 gap-y-1">
      {project.stack.map((tool) => (
        <li key={tool}>{tool}</li>
      ))}
    </ul>,
  ]);

  return (
    <section aria-labelledby="run-summary-heading">
      <h2 id="run-summary-heading" className="sr-only">
        Facts
      </h2>
      {(links.length > 0 || project.ciBadge) && (
        <ul className="mb-6 flex flex-col items-start">
          {links.map(([label, href]) => (
            <li key={href}>
              <a
                href={href}
                className="sweep sweep-on inline-flex min-h-11 items-center text-lg font-medium text-ink"
              >
                <span>
                  {label}
                  <span className="sr-only">: {project.name}</span>
                </span>
              </a>
            </li>
          ))}
          {project.ciBadge && (
            <li>
              <CiBadge src={project.ciBadge} href={project.ciUrl} repo={project.name} />
            </li>
          )}
        </ul>
      )}
      <dl className="flex flex-col gap-4">
        {rows.map(([term, value]) => (
          <div key={term}>
            <dt className="label text-ink-muted">{term}</dt>
            <dd className="mt-0.5 text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

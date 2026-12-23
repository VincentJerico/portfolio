import type { Project } from '@/content/schema';
import { CiBadge } from '@/components/ui/CiBadge';
import { SeverityChip } from '@/components/ui/SeverityChip';
import { formatDay, formatProjectPeriod } from '@/lib/format';
import type { RepoMeta } from '@/lib/github';
import { severityCounts } from '@/lib/labels';
import { InlineCode } from '@/components/ui/InlineCode';

/**
 * A report's facts (spec 7.3.3, cut back in C64): target, period, findings, tools and the last commit
 * GitHub reports, with the CI badge and the repo and live links. Finding counts open their tickets.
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
  const rows: [string, React.ReactNode][] = [];
  if (project.team) rows.push(['Team', 'Team project']);
  if (project.target) rows.push(['Target', <InlineCode key="t" text={project.target} />]);
  if (period) rows.push(['Period', period]);
  if (counts.length > 0) {
    rows.push([
      'Findings',
      // The links stay 44 px tall; the row keeps the height of the rows around it.
      <ul key="f" className="-my-3 flex flex-wrap gap-x-5">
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
  if (github) {
    rows.push([
      'Last commit',
      <time key="lc" dateTime={github.lastCommit}>
        {formatDay(github.lastCommit)}
      </time>,
    ]);
  }

  return (
    <section aria-labelledby="run-summary-heading" className="border-t border-line pt-4">
      <h2 id="run-summary-heading" className="sr-only">
        Summary
      </h2>
      <dl className="grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-3 sm:grid-cols-[8rem_minmax(0,1fr)] sm:items-baseline">
        {rows.map(([term, value]) => (
          <div key={term} className="sm:contents">
            <dt className="label pt-0.5 text-ink-muted">{term}</dt>
            <dd className="min-w-0 text-[0.9375rem] text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      {(project.repo || project.liveUrl) && (
        <div className="mt-4 flex flex-wrap items-center gap-x-6">
          {project.repo && (
            <a href={project.repo} className="inline-flex min-h-11 items-center">
              Repo<span className="sr-only">: {project.name} on GitHub</span>
            </a>
          )}
          {project.liveUrl && (
            <a href={project.liveUrl} className="inline-flex min-h-11 items-center">
              Live site<span className="sr-only">: {project.name}</span>
            </a>
          )}
          {project.ciBadge && (
            <CiBadge src={project.ciBadge} href={project.ciUrl} repo={project.name} />
          )}
        </div>
      )}
    </section>
  );
}

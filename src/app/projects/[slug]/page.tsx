import type { Metadata } from 'next';
import Link from 'next/link';
import { ViewTransition } from 'react';
import { notFound } from 'next/navigation';
import { DataTable } from '@/components/content/DataTable';
import { Disclosure } from '@/components/ui/Disclosure';
import { DecisionList } from '@/components/content/DecisionList';
import { DefectTicket } from '@/components/content/DefectTicket';
import { EvidenceGallery } from '@/components/content/EvidenceGallery';
import { FindingsTable } from '@/components/content/FindingsTable';
import { ResultCallout } from '@/components/content/ResultCallout';
import { RunSummaryPanel } from '@/components/content/RunSummaryPanel';
import { TicketOpener } from '@/components/content/TicketOpener';
import { Section } from '@/components/content/Section';
import { InlineCode } from '@/components/ui/InlineCode';
import { repoMeta } from '@/lib/github';
import { projectBySlug, projectsInOrder } from '@/lib/content';
import { pageMetadata } from '@/lib/seo';
import { JsonLd } from '@/components/seo/JsonLd';
import { profile } from '@/content';

export const dynamicParams = false;
export const revalidate = 86400;

export function generateStaticParams() {
  return projectsInOrder().map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<'/projects/[slug]'>): Promise<Metadata> {
  const project = projectBySlug((await params).slug);
  return project
    ? pageMetadata({
        title: project.name,
        description: project.summary,
        path: `/projects/${project.slug}`,
      })
    : {};
}

function Paragraphs({ items }: { items: readonly string[] }) {
  if (items.length === 1) {
    return (
      <p className="measure text-ink first-letter:uppercase">
        <InlineCode text={items[0]!} />
      </p>
    );
  }
  return (
    <ul className="measure flex list-disc flex-col gap-2 pl-5 text-ink marker:text-ink-muted">
      {items.map((item) => (
        <li key={item} className="first-letter:uppercase">
          <InlineCode text={item} />
        </li>
      ))}
    </ul>
  );
}

export default async function ProjectReportPage({ params }: PageProps<'/projects/[slug]'>) {
  const { slug } = await params;
  const project = projectBySlug(slug);
  if (!project) notFound();
  const github = project.repo ? await repoMeta(project.repo) : null;

  // The run summary already shows the target; don't repeat it under Context.
  const context = project.context.filter((line) => line !== `Target: ${project.target}`);
  const hasNotes =
    [context, project.approach, project.decisions, project.extraTables, project.limits].flat()
      .length > 0;
  const ordered = projectsInOrder();
  const index = ordered.findIndex((p) => p.slug === slug);
  const prev = ordered[index - 1];
  const next = ordered[index + 1];

  return (
    <article className="flex flex-col gap-rhythm">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': project.repo ? 'SoftwareSourceCode' : 'CreativeWork',
          name: project.name,
          description: project.summary,
          author: { '@type': 'Person', name: profile.fullName },
          ...(project.repo
            ? { codeRepository: project.repo, programmingLanguage: project.stack }
            : {}),
          ...(project.liveUrl ? { url: project.liveUrl } : {}),
        }}
      />
      <header className="flex flex-col gap-6">
        <nav aria-label="Breadcrumb">
          <ol className="label flex flex-wrap items-center gap-2 text-ink-muted">
            <li>
              <Link href="/projects" className="inline-flex min-h-11 items-center">
                Projects
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <span aria-current="page" className="text-ink">
                {project.name}
              </span>
            </li>
          </ol>
        </nav>
        <ViewTransition name={`project-title-${project.slug}`} share="morph" default="none">
          {/* The morph target: it skips the entrance rises, so the view transition captures it in
              place rather than clipped and offset. */}
          <h1 data-morph-title>{project.name}</h1>
        </ViewTransition>
        <p className="measure text-lg text-ink-muted lg:text-xl">{project.summary}</p>
      </header>

      <ResultCallout text={project.line} />

      {project.evidence.length > 0 && (
        <section id="evidence" aria-label="Evidence" className="scroll-mt-20">
          <EvidenceGallery images={project.evidence} />
        </section>
      )}

      <RunSummaryPanel project={project} github={github} />

      {project.team && project.role.length > 0 && (
        <Section id="my-part" title="My part">
          <Paragraphs items={project.role} />
        </Section>
      )}

      {project.findings.length > 0 && (
        <Section id="findings" title="Findings">
          <TicketOpener />
          <div className="flex flex-col gap-6">
            {/* Each finding also has its own ticket below; the table is the overview, on demand. */}
            <Disclosure summary="All findings as a table">
              <FindingsTable findings={project.findings} />
            </Disclosure>
            <div className="stagger border-t border-line">
              {project.findings.map((finding) => (
                <DefectTicket
                  key={finding.id}
                  finding={finding}
                  evidenceLabel={
                    finding.evidenceIndex !== undefined
                      ? (project.evidence[finding.evidenceIndex]?.caption ?? 'See evidence')
                      : undefined
                  }
                />
              ))}
            </div>
          </div>
        </Section>
      )}

      {hasNotes && (
        <Section id="notes" title="Notes">
          {/* The working detail, folded: nothing is removed, and print opens it all (C64). */}
          <div className="flex flex-col gap-2">
            {context.length > 0 && (
              <Disclosure summary="Context">
                <Paragraphs items={context} />
              </Disclosure>
            )}
            {project.approach.length > 0 && (
              <Disclosure summary="Approach">
                <Paragraphs items={project.approach} />
              </Disclosure>
            )}
            {project.decisions.length > 0 && (
              <Disclosure summary="Engineering decisions">
                <DecisionList decisions={project.decisions} />
              </Disclosure>
            )}
            {project.extraTables.map((table) => (
              <Disclosure key={table.title} summary={table.title}>
                <DataTable caption={table.title} columns={table.columns} rows={table.rows} />
              </Disclosure>
            ))}
            {project.limits.length > 0 && (
              <Disclosure summary="Limits and next steps">
                <Paragraphs items={project.limits} />
              </Disclosure>
            )}
          </div>
        </Section>
      )}

      <nav
        aria-label="More projects"
        className="grid gap-6 border-t border-line pt-8 sm:grid-cols-2"
      >
        {prev ? (
          <Link
            href={`/projects/${prev.slug}`}
            transitionTypes={['morph']}
            className="group flex flex-col gap-1 no-underline"
          >
            <span className="label text-ink-muted">Previous</span>
            {/* The name flies into the report's title, like a project row's (C55 D20). */}
            <ViewTransition name={`project-title-${prev.slug}`} share="morph" default="none">
              <span className="work-row-name text-ink group-hover:text-accent">{prev.name}</span>
            </ViewTransition>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link
            href={`/projects/${next.slug}`}
            transitionTypes={['morph']}
            className="group flex flex-col items-end gap-1 text-right no-underline"
          >
            <span className="label text-ink-muted">Next</span>
            <ViewTransition name={`project-title-${next.slug}`} share="morph" default="none">
              <span className="work-row-name text-ink group-hover:text-accent">{next.name}</span>
            </ViewTransition>
          </Link>
        )}
      </nav>
    </article>
  );
}

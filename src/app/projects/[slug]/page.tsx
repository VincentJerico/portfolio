import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DataTable } from '@/components/content/DataTable';
import { DefectTicket } from '@/components/content/DefectTicket';
import { EvidenceGallery } from '@/components/content/EvidenceGallery';
import { NextProject } from '@/components/content/NextProject';
import { Points } from '@/components/content/Points';
import { RunSummaryPanel } from '@/components/content/RunSummaryPanel';
import { Section } from '@/components/content/Section';
import { OpenScreen } from '@/components/content/Shot';
import { TicketOpener } from '@/components/content/TicketOpener';
import { Title } from '@/components/motion/Title';
import { JsonLd } from '@/components/seo/JsonLd';
import { Disclosure } from '@/components/ui/Disclosure';
import { profile } from '@/content';
import { projectBySlug, projectsInOrder } from '@/lib/content';
import { repoMeta } from '@/lib/github';
import { pageMetadata } from '@/lib/seo';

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

/** A project: its picture and facts, what was built, how it was tested, what that found (C65). */
export default async function ProjectPage({ params }: PageProps<'/projects/[slug]'>) {
  const { slug } = await params;
  const project = projectBySlug(slug);
  if (!project) notFound();
  const github = project.repo ? await repoMeta(project.repo) : null;
  const ordered = projectsInOrder();
  const next = ordered[(ordered.indexOf(project) + 1) % ordered.length]!;
  const hasDetails = project.decisions.length + project.tables.length + project.limits.length > 0;

  return (
    <article className="page">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': project.repo ? 'SoftwareSourceCode' : 'CreativeWork',
          name: project.name,
          description: project.summary,
          [project.team ? 'contributor' : 'author']: { '@type': 'Person', name: profile.fullName },
          keywords: project.stack,
          ...(project.repo ? { codeRepository: project.repo } : {}),
          ...(project.liveUrl ? { url: project.liveUrl } : {}),
        }}
      />
      <header className="flex flex-col gap-6">
        <Title text={project.name} />
        <p className="lead">{project.summary}</p>
      </header>

      <div className="report-top">
        {project.cover && (
          <div className="report-shot">
            <OpenScreen
              slug={project.slug}
              cover={project.cover}
              sizes="(min-width: 64rem) 72vw, 100vw"
              first
            />
          </div>
        )}
        <RunSummaryPanel project={project} github={github} />
      </div>

      <div className="grid gap-x-16 gap-y-rhythm lg:grid-cols-2">
        <Section id="built" title="What I built">
          <Points items={project.built} />
        </Section>
        <Section id="tested" title="How I tested it">
          <Points items={project.tested} />
        </Section>
      </div>

      {project.findings.length > 0 && (
        <Section id="findings" title="What I found">
          <TicketOpener />
          <div className="border-t border-line">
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
        </Section>
      )}

      {project.evidence.length > 0 && (
        <Section id="evidence" title="Evidence">
          <EvidenceGallery images={project.evidence} />
        </Section>
      )}

      {hasDetails && (
        <Section id="details" title="Details">
          {/* The working detail, folded: find in page opens it, and print shows it all. */}
          <div className="folds">
            {project.decisions.length > 0 && (
              <Disclosure summary="Decisions">
                <Points items={project.decisions} />
              </Disclosure>
            )}
            {project.tables.map((table) => (
              <Disclosure key={table.title} summary={table.title}>
                <DataTable caption={table.title} columns={table.columns} rows={table.rows} />
              </Disclosure>
            ))}
            {project.limits.length > 0 && (
              <Disclosure summary="Limits">
                <Points items={project.limits} />
              </Disclosure>
            )}
          </div>
        </Section>
      )}

      <NextProject project={next} />
    </article>
  );
}

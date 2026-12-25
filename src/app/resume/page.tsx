import { Download } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { pageMetadata } from '@/lib/seo';
import type { ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/Button';
import { certifications, education, experience, profile, skills } from '@/content';
import { projectsInOrder, visible } from '@/lib/content';
import { formatCertDate, formatMonth, formatPeriod } from '@/lib/format';
import { PortraitCard } from '@/components/content/PortraitCard';
import { ProjectScreen } from '@/components/content/Shot';
import { Title } from '@/components/motion/Title';

export const metadata: Metadata = pageMetadata({
  title: 'Resume',
  description: profile.oneLiner,
  path: '/resume',
});

/** A dot that stays at the end of its line: the space before it never breaks. */
const DOT = '\u00a0· ';

function ResumeSection({
  title,
  className = '',
  children,
}: {
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={title.toLowerCase()}
      className={`scroll-mt-20 border-t border-line pt-6 print:pt-3 ${className}`}
    >
      <h2 className="text-2xl print:text-[12pt]">{title}</h2>
      <div className="mt-4 print:mt-2">{children}</div>
    </section>
  );
}

/**
 * One column up to 1024 px and on paper, where it is also the source of the PDF. From 1024 px up each part
 * runs from side to side: the jobs beside each other, the projects in two columns, or from 1440 px beside a
 * screen that shows them.
 */
export default function ResumePage() {
  const jobs = visible(experience);
  const projects = projectsInOrder();
  const degree = visible(education)[0];
  const proven = skills.filter((group) => !group.learning);

  return (
    <article className="page">
      <div className="flex max-w-3xl flex-col gap-10 lg:max-w-none lg:gap-14 print:max-w-none print:gap-4">
        <div className="resume-top">
          <header className="flex flex-col gap-6 print:gap-3">
            <Title text={profile.fullName} />
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-3">
                <p className="text-lg font-medium text-ink">
                  {profile.role} at {profile.company}
                </p>
                <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
                  <li>{profile.location}</li>
                  <li>
                    <a href={`mailto:${profile.email}`} className="hit-area">
                      {profile.email}
                    </a>
                  </li>
                  <li>
                    <a href={profile.github} className="hit-area">
                      GitHub
                    </a>
                  </li>
                  {profile.linkedin && (
                    <li>
                      <a href={profile.linkedin}>LinkedIn</a>
                    </li>
                  )}
                </ul>
              </div>
              <span data-print-hide>
                <ButtonLink href={profile.cvPdf} variant="primary" download>
                  <Download aria-hidden="true" className="size-4" />
                  Download PDF
                </ButtonLink>
              </span>
            </div>
          </header>

          <ResumeSection title="Summary">
            <p className="text-ink lg:text-xl">{profile.background}</p>
          </ResumeSection>

          {profile.photo && (
            <div data-print-hide className="resume-photo">
              <PortraitCard
                photo={profile.photo}
                name={profile.fullName}
                role={profile.role}
                company={profile.company}
                place={profile.location}
              />
            </div>
          )}
        </div>

        <ResumeSection title="Experience">
          <ol className="flex flex-col gap-5 lg:grid lg:grid-cols-3 lg:gap-x-12 print:gap-3">
            {jobs.map((job) => (
              <li key={job.slug} className="break-inside-avoid">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 sm:flex-nowrap lg:flex-col lg:justify-start lg:gap-y-1">
                  <h3>{job.title}</h3>
                  <span className="label shrink-0 text-ink-muted">
                    {formatPeriod(job.start, job.end)}
                  </span>
                </div>
                <p className="text-sm text-ink-muted">
                  {job.company}
                  {job.location && ` · ${job.location}`}
                </p>
                <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-[0.9375rem] text-ink print:text-[10pt]">
                  {[...(job.lead ? [job.lead] : []), ...job.bullets].map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </ResumeSection>

        <ResumeSection title="Projects">
          <ul className="spotlight text-[0.9375rem] lg:text-base print:text-[10pt]">
            {projects.map((project) => (
              <li key={project.slug} className="spot break-inside-avoid">
                <Link
                  href={`/projects/${project.slug}`}
                  transitionTypes={['morph']}
                  className="hit-area font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
                >
                  {project.name}
                </Link>
                <span className="text-ink-muted">: {project.line}</span>
                <span aria-hidden="true" className="spot-screen">
                  <Link
                    href={`/projects/${project.slug}`}
                    transitionTypes={['morph']}
                    tabIndex={-1}
                  >
                    {project.cover ? (
                      <ProjectScreen
                        slug={project.slug}
                        cover={project.cover}
                        sizes="(min-width: 105rem) 53rem, 51vw"
                        decorative
                      />
                    ) : (
                      <span className="spot-name">{project.name}</span>
                    )}
                  </Link>
                </span>
              </li>
            ))}
          </ul>
        </ResumeSection>

        <ResumeSection title="Skills">
          <dl className="grid gap-x-6 gap-y-1.5 text-[0.9375rem] sm:grid-cols-[11rem_1fr] lg:block lg:columns-3 lg:gap-x-12 print:grid-cols-[9rem_1fr] print:text-[9.5pt]">
            {proven.map((group) => (
              <div key={group.group} className="contents lg:block lg:break-inside-avoid lg:pb-5">
                <dt className="font-medium text-ink">{group.group}</dt>
                <dd className="text-ink-muted">{group.skills.join(DOT)}</dd>
              </div>
            ))}
          </dl>
        </ResumeSection>

        <div className="flex flex-col gap-10 lg:grid lg:grid-cols-12 lg:gap-x-12 print:gap-4">
          {degree && (
            <ResumeSection title="Education" className="lg:col-span-4">
              <div className="break-inside-avoid">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <h3>{degree.degree}</h3>
                  <span className="label text-ink-muted">{formatMonth(degree.graduated)}</span>
                </div>
                <p className="text-sm text-ink-muted">{degree.school}</p>
                <p className="mt-1 text-[0.9375rem] text-ink">
                  {degree.gpa && <>GPA {degree.gpa}</>}
                  {degree.honors.length > 0 && <> · {degree.honors.join(' · ')}</>}
                </p>
                {degree.coursework.length > 0 && (
                  <p className="mt-1 text-[0.9375rem] text-ink-muted print:text-[9.5pt]">
                    Relevant coursework: {degree.coursework.join(', ')}
                  </p>
                )}
              </div>
            </ResumeSection>
          )}

          <ResumeSection title="Certifications" className="lg:col-span-5">
            <ul className="grid gap-x-6 gap-y-1 text-[0.9375rem] sm:grid-cols-2 print:text-[9.5pt]">
              {certifications.map((cert) => (
                <li key={cert.name}>
                  <span className="text-ink">{cert.name}</span>
                  <span className="text-ink-muted">
                    {' '}
                    · {cert.issuer}, {formatCertDate(cert.date)}
                  </span>
                </li>
              ))}
            </ul>
          </ResumeSection>

          {profile.languages.length > 0 && (
            <ResumeSection title="Languages" className="lg:col-span-3">
              <p className="text-ink">{profile.languages.join(' · ')}</p>
            </ResumeSection>
          )}
        </div>
      </div>
    </article>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { WorkList } from '@/components/content/WorkList';
import { WorkShots } from '@/components/content/WorkShots';
import { JsonLd } from '@/components/seo/JsonLd';
import { ButtonLink } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';
import { education, profile } from '@/content';
import { approvedCaseStudies, projectsInOrder, visible } from '@/lib/content';
import { getEnv } from '@/lib/env';
import { pageMetadata } from '@/lib/seo';
import { caseStudyItem, projectItem } from '@/lib/work-items';

export const metadata: Metadata = pageMetadata({ description: profile.oneLiner, path: '/' });

const MORE_LINK = 'label inline-flex min-h-11 items-center text-ink no-underline hover:text-accent';

/**
 * Home (C51, cut back in C64): your name as the poster, the projects that have a real screenshot as
 * pictures and the rest as names, the client work, and the email set large.
 */
export default function HomePage() {
  const projects = projectsInOrder();
  const shown = projects.filter((project) => project.evidence.length > 0);
  const rest = projects.filter((project) => project.evidence.length === 0);
  const caseStudies = approvedCaseStudies();
  const school = visible(education)[0]?.school;
  const [first, second] = profile.displayName.split(' ');
  const surname = profile.fullName.slice(profile.displayName.length).trim();
  // "Playwright, API, accessibility, security and performance testing" (the one-liner's middle).
  const practice = profile.oneLiner.split(' · ')[1];

  return (
    <div className="flex flex-col gap-section">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Person',
          name: profile.fullName,
          jobTitle: profile.role,
          worksFor: { '@type': 'Organization', name: profile.company },
          url: getEnv().NEXT_PUBLIC_SITE_URL,
          email: `mailto:${profile.email}`,
          sameAs: [profile.github, ...(profile.linkedin ? [profile.linkedin] : [])],
          homeLocation: { '@type': 'Place', name: profile.location },
          knowsLanguage: profile.languages,
          ...(school ? { alumniOf: { '@type': 'CollegeOrUniversity', name: school } } : {}),
        }}
      />

      <header data-poster className="poster-hero">
        {/* Whole lines, not letters: the name stays the page's largest paint (C52 ruling). */}
        <h1 className="poster">
          <span>{first}</span> <span>{second}</span>
          {surname && <span className="sr-only"> {surname}</span>}
        </h1>
        <p className="poster-line">{profile.headline}</p>
        <div className="poster-details label">
          {practice && <p>{practice}</p>}
          <p className="md:text-right">{profile.location}</p>
        </div>
      </header>

      <section aria-labelledby="projects-heading">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6">
          <h2 id="projects-heading">Projects</h2>
          <Link href="/projects" className={MORE_LINK}>
            All projects
          </Link>
        </div>
        <WorkShots projects={shown} />
        <WorkList items={rest.map(projectItem)} />
      </section>

      {caseStudies.length > 0 && (
        <section aria-labelledby="client-work-heading">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6">
            <h2 id="client-work-heading">Client work</h2>
            <Link href="/work" className={MORE_LINK}>
              At {profile.company}
            </Link>
          </div>
          <WorkList items={caseStudies.map(caseStudyItem)} />
        </section>
      )}

      <section aria-labelledby="contact-heading" className="theme-flip contact-sheet">
        <div className="flex items-center gap-4">
          <h2 id="contact-heading">Contact</h2>
          <svg className="contact-arrow" aria-hidden="true" focusable="false" viewBox="0 0 48 48">
            <path pathLength={1} d="M8 40 L40 8 M14 8 H40 V34" />
          </svg>
        </div>
        <p className="contact-line mt-6">
          <a href={`mailto:${profile.email}`} className="contact-email">
            {profile.email.split('@')[0]}@<wbr />
            {profile.email.split('@')[1]}
          </a>
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3">
          <CopyButton value={profile.email} label="Copy email" />
          <ButtonLink href={profile.cvPdf} variant="ghost" className="px-0!" download>
            Download CV
          </ButtonLink>
          <ButtonLink href={profile.github} variant="ghost" className="px-0!">
            GitHub
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}

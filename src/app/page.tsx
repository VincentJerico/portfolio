import type { Metadata } from 'next';
import Link from 'next/link';
import { Email } from '@/components/content/Email';
import { projectRow, Rows } from '@/components/content/Rows';
import { ProjectScreen } from '@/components/content/Shot';
import { Title } from '@/components/motion/Title';
import { RoomView } from '@/components/room/RoomView';
import { Stage } from '@/components/room/Stage';
import { JsonLd } from '@/components/seo/JsonLd';
import { ButtonLink } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';
import { education, profile } from '@/content';
import { currentJob, onStage, projectsInOrder, visible } from '@/lib/content';
import { getEnv } from '@/lib/env';
import { formatPeriod } from '@/lib/format';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({ description: profile.oneLiner, path: '/' });

/** The size a project's picture takes on home, tall window or wide (globals.css, .scene-shot). */
const SHOT_SIZES = '(max-aspect-ratio: 13/10) 88vw, 77vh';

/**
 * Home (C65): a dark room whose lit screens are the projects. The page is the content, complete on its
 * own; RoomView draws the room behind it and walks from screen to screen as the page scrolls. Each
 * `data-stop` is a place where the camera stops.
 */
export default function HomePage() {
  const projects = projectsInOrder();
  const shown = projects.filter(onStage);
  const rest = projects.filter((project) => !onStage(project));
  const job = currentJob();
  const school = visible(education)[0]?.school;

  return (
    <div>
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

      <header data-stop="arrive" className="hero">
        <Stage projects={shown} sizes={SHOT_SIZES} />
        <div data-still className="hero-text">
          <div className="shell">
            <Title text={profile.fullName} />
            <p className="hero-line">{profile.headline}</p>
          </div>
        </div>
      </header>

      <section aria-labelledby="projects-heading">
        <h2 id="projects-heading" className="sr-only">
          Projects
        </h2>
        <ol className="shell">
          {shown.map((project) => (
            <li key={project.slug} data-stop="screen" className="scene">
              <div className="scene-body">
                <div className="scene-shot">
                  <ProjectScreen slug={project.slug} cover={project.cover} sizes={SHOT_SIZES} />
                </div>
                <div data-scene-text className="scene-text">
                  <h3 className="scene-name">{project.name}</h3>
                  <p className="scene-line">{project.line}</p>
                  <Link
                    href={`/projects/${project.slug}`}
                    transitionTypes={['morph']}
                    className="scene-link sweep sweep-on"
                  >
                    <span>
                      Open project<span className="sr-only">: {project.name}</span>
                    </span>
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div data-stop="beyond" className="beyond shell flex flex-col gap-section py-section">
        <section aria-labelledby="more-projects-heading">
          <div className="mb-8 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
            <h2 id="more-projects-heading">More projects</h2>
            <Link
              href="/projects"
              className="sweep sweep-on inline-flex min-h-11 items-center text-lg font-medium"
            >
              <span>See all {projects.length}</span>
            </Link>
          </div>
          <Rows items={rest.map(projectRow)} />
        </section>

        {job && (
          <section aria-labelledby="work-heading" className="split border-t border-line pt-8">
            <h2 id="work-heading">{job.company}</h2>
            <div>
              <p className="lead">
                {job.title}, {formatPeriod(job.start, job.end)}. {job.lead}
              </p>
              <Link
                href="/work"
                className="sweep sweep-on mt-4 inline-flex min-h-11 items-center text-lg font-medium"
              >
                <span>About this work</span>
              </Link>
            </div>
          </section>
        )}
      </div>

      <section data-stop="overview" aria-labelledby="contact-heading" className="ending">
        <h2 id="contact-heading" className="sr-only">
          Contact
        </h2>
        <div className="ending-text">
          <div className="shell">
            <Email />
            <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-3">
              <CopyButton value={profile.email} label="Copy email" />
              <ButtonLink href={profile.cvPdf} variant="ghost" download>
                Download CV
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>

      {/* Last: the page is painted and read before the room is drawn behind it. */}
      <RoomView />
    </div>
  );
}

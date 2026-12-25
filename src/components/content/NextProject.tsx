import Link from 'next/link';
import type { Project } from '@/content/schema';
import { NextScreen } from './Shot';

/**
 * The end of a project's page: the next screen in the room. Its picture grows into the top of its own
 * page when it is opened, and after the last project comes the first.
 */
export function NextProject({ project }: { project: Project }) {
  return (
    <nav aria-label="Next project" className="next lift">
      {project.cover && (
        <div className="next-shot shot-in">
          <NextScreen
            slug={project.slug}
            cover={project.cover}
            sizes="(min-width: 64rem) 58vw, 100vw"
          />
        </div>
      )}
      <div>
        <p className="text-ink-muted">Next project</p>
        <Link
          href={`/projects/${project.slug}`}
          transitionTypes={['next']}
          className="next-name lift-link"
        >
          <span className="sweep-line">{project.name}</span>
        </Link>
        <p className="lead mt-3">{project.line}</p>
      </div>
    </nav>
  );
}

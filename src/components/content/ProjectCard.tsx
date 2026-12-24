import Link from 'next/link';
import type { Project } from '@/content/schema';
import { ProjectScreen } from './Shot';

/** One project on /projects: its picture if it has one, its name, one line. The whole card opens it. */
export function ProjectCard({ project, first }: { project: Project; first?: boolean }) {
  return (
    <div className="lift" data-lean>
      {project.cover && (
        <div className="lean">
          <ProjectScreen
            slug={project.slug}
            cover={project.cover}
            first={first}
            sizes="(min-width: 105rem) 48rem, (min-width: 48rem) 46vw, 100vw"
          />
        </div>
      )}
      <div className="card-text">
        <h3 className="card-name">
          <Link
            href={`/projects/${project.slug}`}
            transitionTypes={['morph']}
            className="lift-link"
          >
            <span className="sweep-line">{project.name}</span>
          </Link>
        </h3>
        <p className="card-line">{project.line}</p>
      </div>
    </div>
  );
}

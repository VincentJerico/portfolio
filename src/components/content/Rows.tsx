import Link from 'next/link';
import type { Project } from '@/content/schema';
import { ProjectScreen } from './Shot';

export interface RowItem {
  href: string;
  name: string;
  line?: string;
  /** A project row shows the project's picture, if it has one. */
  project?: Project;
}

export const projectRow = (project: Project): RowItem => ({
  href: `/projects/${project.slug}`,
  name: project.name,
  line: project.line,
  project,
});

/** Links as a plain list: a small screen when there is one, a name, a few words. */
export function Rows({
  items,
  headingLevel: Heading = 'h3',
}: {
  items: readonly RowItem[];
  headingLevel?: 'h2' | 'h3';
}) {
  return (
    <ul className="rows">
      {items.map(({ href, name, line, project }) => (
        <li key={href} className="row lift">
          {project?.cover && (
            <div className="row-shot">
              <ProjectScreen
                slug={project.slug}
                cover={project.cover}
                sizes="(min-width: 64rem) 24rem, 14rem"
              />
            </div>
          )}
          <Heading className="row-name">
            <Link
              href={href}
              className="lift-link"
              {...(project ? { transitionTypes: ['morph'] } : {})}
            >
              <span className="sweep-line">{name}</span>
            </Link>
          </Heading>
          {line && <p className="row-line">{line}</p>}
        </li>
      ))}
    </ul>
  );
}

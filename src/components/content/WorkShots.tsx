import Image from 'next/image';
import type { CSSProperties } from 'react';
import type { Project } from '@/content/schema';
import { projectItem } from '@/lib/work-items';
import { WorkLink } from './WorkList';

/** Projects shown by a real screenshot from the work (C64): the picture, the name, one short line. */
export function WorkShots({ projects }: { projects: readonly Project[] }) {
  return (
    <ul className="work-shots">
      {projects.map((project, i) => {
        const item = projectItem(project);
        const shot = project.evidence[0];
        return (
          <li
            key={project.slug}
            className="work-shot"
            style={shot && ({ '--ratio': shot.width / shot.height } as CSSProperties)}
          >
            {shot && (
              <div className="work-shot-frame">
                <Image
                  src={shot.src}
                  alt={shot.alt}
                  width={shot.width}
                  height={shot.height}
                  sizes="(min-width: 768px) 58vw, 100vw"
                  // The first is the largest thing on a phone's first screen, so it never waits.
                  {...(i === 0 ? { loading: 'eager', fetchPriority: 'high' } : {})}
                />
              </div>
            )}
            <h3 className="work-row-name">
              <WorkLink item={item} />
            </h3>
            <p className="work-row-line">{item.line}</p>
          </li>
        );
      })}
    </ul>
  );
}

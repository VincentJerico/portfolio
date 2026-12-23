import { getImageProps } from 'next/image';
import type { CSSProperties } from 'react';
import type { Project } from '@/content/schema';
import { projectItem } from '@/lib/work-items';
import { WorkLink } from './WorkList';

/**
 * The picture as plain HTML from next/image's own props: the same optimised files, without the image
 * component's 8 KB of script, which put home over its script budget.
 */
function Shot({ shot, first }: { shot: Project['evidence'][number]; first: boolean }) {
  const { props } = getImageProps({
    src: shot.src,
    alt: shot.alt,
    width: shot.width,
    height: shot.height,
    sizes: '(min-width: 768px) 58vw, 100vw',
    // The first is the largest thing on a phone's first screen, so it never waits.
    ...(first ? { loading: 'eager', fetchPriority: 'high' } : {}),
  });
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- optimised by getImageProps, which sets the alt
  return <img {...props} />;
}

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
                <Shot shot={shot} first={i === 0} />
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

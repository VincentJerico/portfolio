import type { CSSProperties } from 'react';
import { Picture } from '@/components/content/Shot';
import type { PicturedProject } from '@/lib/content';
import { placeScreens } from '@/lib/room-camera';

/** The pictures on screen when home opens; the room lights the same number at once. */
const SHOWN = 3;

/**
 * Home's first view without the drawn room: the nearest screens as real pictures, turned in space by
 * CSS exactly as the room will show them. It is what a visitor sees before the room opens, and all of
 * it where the room can't. The pictures are the ones the projects show below, so they load once.
 */
export function Stage({
  projects,
  sizes,
}: {
  projects: readonly PicturedProject[];
  sizes: string;
}) {
  const places = placeScreens(projects.length);
  return (
    <div aria-hidden="true" className="stage">
      <div className="stage-eye">
        {projects
          .slice(0, SHOWN)
          .map((project, i) => ({ project, place: places[i]!, first: i === 0 }))
          // The farthest first: nearer screens cover it.
          .reverse()
          .map(({ project, place: { at, facing }, first }) => (
            <div
              key={project.slug}
              className="stage-screen"
              style={
                {
                  '--x': at[0],
                  '--z': at[2],
                  '--turn': Math.atan2(facing[0], facing[1]).toFixed(4),
                } as CSSProperties
              }
            >
              {/* Safari never loads a waiting picture that is turned in space. */}
              <Picture image={project.cover} sizes={sizes} first={first} eager decorative />
            </div>
          ))}
      </div>
    </div>
  );
}

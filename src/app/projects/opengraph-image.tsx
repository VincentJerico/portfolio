import { profile } from '@/content';
import { projectsInOrder } from '@/lib/content';
import { OG_SIZE, renderOgImage } from '@/lib/og';

export const size = OG_SIZE;
export const contentType = 'image/png';
export const alt = `Projects · ${profile.fullName}`;

export default function Image() {
  const projects = projectsInOrder();
  return renderOgImage({
    title: 'Projects',
    line: `${projects.length} projects: what was built and how it was tested.`,
    picture: projects[0]?.cover,
  });
}

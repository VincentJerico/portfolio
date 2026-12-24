import { profile } from '@/content';
import { projectsInOrder } from '@/lib/content';
import { OG_SIZE, renderOgImage } from '@/lib/og';

export const size = OG_SIZE;
export const contentType = 'image/png';
export const alt = `${profile.fullName}: ${profile.headline}`;

export default function Image() {
  return renderOgImage({
    title: profile.displayName,
    line: profile.headline,
    picture: projectsInOrder()[0]?.cover,
  });
}

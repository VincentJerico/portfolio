import { profile } from '@/content';
import { OG_SIZE, renderOgImage } from '@/lib/og';

export const size = OG_SIZE;
export const contentType = 'image/png';
export const alt = `Quality · ${profile.fullName}`;

export default function Image() {
  return renderOgImage({
    title: 'Quality',
    line: 'How this site is tested, and the latest results.',
  });
}

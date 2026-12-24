import { profile } from '@/content';
import { OG_SIZE, renderOgImage } from '@/lib/og';

export const size = OG_SIZE;
export const contentType = 'image/png';
export const alt = `Contact · ${profile.fullName}`;

export default function Image() {
  return renderOgImage({ title: 'Contact', line: profile.email });
}

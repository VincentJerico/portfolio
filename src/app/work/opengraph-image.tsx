import { profile } from '@/content';
import { OG_SIZE, renderOgImage } from '@/lib/og';

export const size = OG_SIZE;
export const contentType = 'image/png';
export const alt = `Work at ${profile.company} · ${profile.fullName}`;

export default function Image() {
  return renderOgImage({ title: profile.company, line: profile.role });
}

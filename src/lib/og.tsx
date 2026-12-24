import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import type { Image as Picture } from '@/content/schema';
import { profile } from '@/content';
import { BRAND } from './brand-colours';

// Social cards (C65): the room with its lights off. A title and a line, beside the project's own picture
// when there is one, as a lit screen.
export const OG_SIZE = { width: 1200, height: 630 };

const font = (weight: 400 | 500) =>
  readFile(
    join(
      process.cwd(),
      `node_modules/@fontsource/mona-sans/files/mona-sans-latin-${weight}-normal.woff`,
    ),
  );
const fonts = Promise.all([font(400), font(500)]);

/** The picture as a data address: the card is drawn at build time, with no server to ask for it. */
async function inline(picture: Picture) {
  const bytes = await readFile(join(process.cwd(), 'public', picture.src));
  return `data:image/jpeg;base64,${bytes.toString('base64')}`;
}

export async function renderOgImage({
  title,
  line,
  picture,
}: {
  title: string;
  line: string;
  picture?: Picture;
}) {
  const [regular, medium] = await fonts;
  const shot = picture && (await inline(picture));
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        position: 'relative',
        background: BRAND.night,
        color: BRAND.ink,
        fontFamily: 'Mona Sans',
      }}
    >
      {shot && (
        // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- drawn by Satori into the card, which has its own alt text
        <img
          src={shot}
          width={848}
          height={530}
          style={{ position: 'absolute', left: 540, top: 50, borderRadius: 14 }}
        />
      )}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: shot ? 540 : 1080,
          padding: '56px 40px 56px 56px',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', fontSize: 24, lineHeight: 1.4 }}>
          <div style={{ display: 'flex', fontWeight: 500 }}>{profile.fullName}</div>
          <div style={{ display: 'flex', color: BRAND.muted }}>{profile.role}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div
            style={{
              display: 'flex',
              fontWeight: 500,
              fontSize: shot ? 66 : 124,
              lineHeight: 1,
              letterSpacing: shot ? -2 : -5,
            }}
          >
            {title}
          </div>
          <div
            style={{
              display: 'flex',
              fontSize: shot ? 27 : 34,
              lineHeight: 1.35,
              color: BRAND.muted,
            }}
          >
            {line}
          </div>
        </div>
      </div>
    </div>,
    {
      ...OG_SIZE,
      fonts: [
        { name: 'Mona Sans', data: regular, weight: 400, style: 'normal' },
        { name: 'Mona Sans', data: medium, weight: 500, style: 'normal' },
      ],
    },
  );
}

'use client';

import Image from 'next/image';
import { useState } from 'react';

const SIZES = '(min-width: 80rem) 22rem, 18rem';

/**
 * The portrait as a flippable card (C62): the whole card is one button, and the back says who it is in a
 * few words. Nothing on it looks like a link, because nothing inside a button can be one. Print shows the
 * front. It is given its words: reading them from the content would send all of it, and the library that
 * checks it, to every visitor.
 */
export function PortraitCard({
  photo,
  name,
  role,
  company,
  place,
  first,
}: {
  photo: string;
  name: string;
  role: string;
  company: string;
  place: string;
  /** The page opens on it at every size, so it loads before anything else. */
  first?: boolean;
}) {
  const [flipped, setFlipped] = useState(false);
  return (
    <button
      type="button"
      data-portrait-card
      data-no-press
      aria-pressed={flipped}
      onClick={() => setFlipped((value) => !value)}
      className="portrait-card group block w-full max-w-72 cursor-pointer text-left md:max-w-none"
    >
      {/* WCAG 2.5.3: the visible "Flip" text stays inside the accessible name. */}
      <span className="sr-only">
        {flipped ? 'Flip back to the portrait' : 'Flip to name, role and place'}
      </span>
      <span className="portrait-card-inner" data-flipped={flipped || undefined}>
        <span className="portrait-face portrait-front" aria-hidden={flipped}>
          <Image
            src={photo}
            alt={`Portrait of ${name}`}
            width={510}
            height={680}
            sizes={SIZES}
            loading={first ? 'eager' : 'lazy'}
            fetchPriority={first ? 'high' : undefined}
            className="h-full w-full rounded-card object-cover"
          />
          <span className="portrait-hint label">Flip</span>
        </span>
        <span className="portrait-face portrait-back" aria-hidden={!flipped}>
          <span className="flex h-full flex-col justify-between p-5">
            <span className="portrait-name">{name}</span>
            <span className="flex flex-col gap-0.5 pb-7 text-ink">
              <span>{role}</span>
              <span className="text-ink-muted">{company}</span>
              <span className="text-ink-muted">{place}</span>
            </span>
          </span>
          <span className="portrait-hint label">Flip back</span>
        </span>
      </span>
    </button>
  );
}

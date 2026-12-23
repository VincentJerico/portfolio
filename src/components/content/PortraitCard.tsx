'use client';

import Image from 'next/image';
import { useState } from 'react';
import { profile } from '@/content';

const SIZES = '(min-width: 1024px) 18rem, (min-width: 768px) 14rem, 100vw';

/**
 * The portrait as a flippable card (C62): the whole card is one button; the back carries the role
 * and contact facts as text, so nothing interactive hides inside the 3D turn. Print shows the front.
 */
export function PortraitCard() {
  const [flipped, setFlipped] = useState(false);
  const handle = profile.github.replace(/^https?:\/\/(www\.)?github\.com\//, '@');
  return (
    <button
      type="button"
      data-portrait-card
      data-no-press
      aria-pressed={flipped}
      onClick={() => setFlipped((value) => !value)}
      className="portrait-card group block w-full max-w-72 cursor-pointer text-left"
    >
      {/* WCAG 2.5.3: the visible "Flip" text stays inside the accessible name. */}
      <span className="sr-only">
        {flipped ? 'Flip back to the portrait' : 'Flip to role and contact details'}
      </span>
      <span className="portrait-card-inner" data-flipped={flipped || undefined}>
        <span className="portrait-face portrait-front" aria-hidden={flipped}>
          {profile.photo && (
            <Image
              src={profile.photo}
              alt={`Portrait of ${profile.fullName}`}
              width={510}
              height={680}
              sizes={SIZES}
              loading="eager"
              fetchPriority="high"
              className="h-full w-full rounded-card object-cover"
            />
          )}
          <span className="portrait-hint label">Flip</span>
        </span>
        <span className="portrait-face portrait-back" aria-hidden={!flipped}>
          <span className="flex flex-col gap-3 p-4 lg:gap-4 lg:p-5">
            <span className="flex flex-col gap-1">
              <span className="text-lg font-semibold text-ink">{profile.fullName}</span>
              <span className="text-sm text-ink">{profile.role}</span>
              <span className="text-sm text-ink-muted">at {profile.company}</span>
            </span>
            <span className="flex flex-col gap-1 border-t border-line pt-3 text-sm lg:pt-4 lg:text-[0.9375rem]">
              <span className="text-ink">{profile.location}</span>
              <span className="text-ink break-all">{profile.email}</span>
              <span className="text-accent">{handle}</span>
            </span>
          </span>
          <span className="portrait-hint label">Flip back</span>
        </span>
      </span>
    </button>
  );
}

'use client';

import { useState } from 'react';
import { BRAND } from '@/lib/brand-colours';
import { useLights } from './use-lights';

const RAYS = [0, 45, 90, 135, 180, 225, 270, 315];

/**
 * The light switch below 1024 px: a moon in the dark, which opens into a sun as the lights come on (the
 * pull cord takes over from there, C53). It takes its shape from CSS (the class next-themes sets before
 * paint), so it is right before hydration too. It is on the page at every width, so it also keeps the
 * browser's own bar in the page's colour. `data-turned` is the way it was last pressed, so the icon moves for
 * a press and stands still when a page opens.
 */
export function ThemeSwitch() {
  const { on, pressed, pull } = useLights();
  const [turned, setTurned] = useState<'on' | 'off'>();
  return (
    <>
      {/* React keeps this in the head. In Next's viewport export every page would bring its own dark one. */}
      <meta name="theme-color" content={pressed ? BRAND.day : BRAND.night} />
      <button
        type="button"
        aria-pressed={pressed}
        data-turned={turned}
        onClick={(event) => {
          setTurned(on ? 'off' : 'on');
          pull(event.currentTarget);
        }}
        className="light-switch md:-mr-2.5 lg:hidden"
      >
        <span className="sr-only">Lights</span>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="light-icon">
          <mask id="light-bite">
            <rect width="24" height="24" fill="#fff" />
            <circle className="light-bite" cx="12" cy="12" r="8" fill="#000" />
          </mask>
          <circle className="light-disc" cx="12" cy="12" r="8.5" mask="url(#light-bite)" />
          <g className="light-rays">
            {RAYS.map((turn) => (
              <path key={turn} d="M12 2.75v1.75" transform={`rotate(${turn} 12 12)`} />
            ))}
          </g>
        </svg>
      </button>
    </>
  );
}

'use client';

import { BRAND } from '@/lib/brand-colours';
import { useLights } from './use-lights';

/**
 * The light switch below 1024 px: a short pull cord in the top bar, beside its name (the long one takes
 * over from there, C53). Its knob fills from CSS (the class next-themes sets before paint), so it is right
 * before hydration too. It is on the page at every width, so it also keeps the browser's own bar in the
 * page's colour.
 */
export function ThemeSwitch() {
  const { pressed, tug, pull } = useLights();
  return (
    <>
      {/* React keeps this in the head. In Next's viewport export every page would bring its own dark one. */}
      <meta name="theme-color" content={pressed ? BRAND.day : BRAND.night} />
      <button
        type="button"
        data-no-press
        aria-pressed={pressed}
        onClick={(event) => pull(event.currentTarget)}
        className="short-cord inline-flex min-h-11 items-center gap-2 px-2 text-base text-ink lg:hidden"
      >
        <span key={tug} aria-hidden="true" className={`pull-cord${tug ? ' pull-cord-tug' : ''}`}>
          <span className="cord-line" />
          <span className="cord-knob" />
        </span>
        Lights
      </button>
    </>
  );
}

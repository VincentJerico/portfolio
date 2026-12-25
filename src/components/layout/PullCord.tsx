'use client';

import { useLights } from './use-lights';

/**
 * The pull cord (C53): a light-pull hanging from the top-right corner, the room's light switch from
 * 1024 px up (below that ThemeSwitch is a button in the bar). Both are the same real toggle, named
 * "Lights" and pressed while they are on, so keyboards and screen readers meet one switch at every width.
 * It settles from a short swing on arrival, dips on hover, and a tug stretches it, springs back and swings
 * it to rest while the light spreads from the knob (globals.css). It starts 3rem above the viewport, so a
 * tug pulls more cord into view.
 */
export function PullCord() {
  const { on, pressed, tug, pull } = useLights();
  return (
    <div className="pull-cord-hang">
      <button
        type="button"
        data-no-press
        aria-pressed={pressed}
        onClick={(event) => pull(event.currentTarget.querySelector<HTMLElement>('.cord-knob')!)}
        className="pull-cord-button"
      >
        <span className="sr-only">Lights</span>
        {/* What a pull does, shown on hover or focus (C55 D16); the button's name says it already. */}
        <span aria-hidden="true" className="cord-label">
          {pressed && on ? 'Lights off' : 'Lights on'}
        </span>
        {/* The arrival swing wraps the cord, so a tug (which remounts the cord) never restarts it. */}
        <span aria-hidden="true" className="cord-sway">
          <span key={tug} data-pull-cord className={`pull-cord${tug ? ' pull-cord-tug' : ''}`}>
            <span className="cord-line" />
            <span className="cord-knob" />
            <span className="cord-tip" />
          </span>
        </span>
      </button>
    </div>
  );
}

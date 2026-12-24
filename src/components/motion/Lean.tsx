'use client';

import { useEffect } from 'react';

const QUERY = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';

/**
 * Screens lean toward the pointer while it is over their card (globals.css, .lean). One listener for the
 * whole page, so a list that filters its cards needs nothing extra; nothing happens for touch or under
 * reduced motion.
 */
export function Lean() {
  useEffect(() => {
    const media = window.matchMedia(QUERY);
    let current: HTMLElement | null = null;

    const release = () => {
      current?.removeAttribute('data-leaning');
      current?.style.removeProperty('--lean-x');
      current?.style.removeProperty('--lean-y');
      current = null;
    };
    const onMove = (event: PointerEvent) => {
      const card = (event.target as Element).closest?.('[data-lean]');
      const screen = media.matches ? (card?.querySelector<HTMLElement>('.lean') ?? null) : null;
      if (screen !== current) release();
      if (!card || !screen) return;
      const box = card.getBoundingClientRect();
      current = screen;
      screen.setAttribute('data-leaning', '');
      screen.style.setProperty(
        '--lean-x',
        (((event.clientX - box.left) / box.width) * 2 - 1).toFixed(3),
      );
      screen.style.setProperty(
        '--lean-y',
        (((event.clientY - box.top) / box.height) * 2 - 1).toFixed(3),
      );
    };

    document.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', release);
    return () => {
      document.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', release);
      release();
    };
  }, []);

  return null;
}

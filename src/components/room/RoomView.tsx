'use client';

import { useEffect, useRef } from 'react';
import type { Stop } from '@/lib/room-camera';
import type { Room, Station } from './engine';

/** What a station asks of the camera, from its `data-stop`. Screens are numbered in page order. */
function stationsIn(root: HTMLElement): Station[] {
  let index = 0;
  return [...root.querySelectorAll<HTMLElement>('[data-stop]')].map((element) => {
    const kind = element.dataset.stop as Stop['kind'];
    return { element, stop: kind === 'screen' ? { kind, index: index++ } : { kind } };
  });
}

/**
 * Where the pictures and the words both fit beside or above each other. Smaller than this (a page
 * zoomed to 400%), words would lie over a lit picture. globals.css hides the still view at the same size.
 */
const FITS = '(min-height: 32rem), (min-height: 22rem) and (min-aspect-ratio: 13/10)';

/** Browsers can draw WebGL without a graphics chip, on the processor: the page would crawl. */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

function drawsInSoftware(gl: WebGL2RenderingContext): boolean {
  // Firefox names the real renderer directly; the others only through the extension.
  const direct = String(gl.getParameter(gl.RENDERER));
  if (SOFTWARE.test(direct)) return true;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return info !== null && SOFTWARE.test(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)));
}

/**
 * The 3D room behind the home page. The page itself is complete without it: every project has its
 * picture, words and link in the document. This draws the same pictures as lit screens in a dark
 * room and moves the camera from one to the next as the page scrolls.
 *
 * It opens only where it runs well: real graphics hardware, a window with space for it, motion allowed,
 * data saving off. It closes if that changes, and opens again if it changes back. The root
 * element says which (globals.css): `data-room="open"` hides the flat pictures behind it, and "none"
 * closes up the distance the camera would have walked. "closed" is a room that had to stop: the flat
 * pictures are back at the same heights, so nobody loses their place.
 */
export function RoomView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const page = canvas?.parentElement;
    if (!canvas || !page) return;
    const root = document.documentElement;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const fits = window.matchMedia(FITS);
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    const welcome = () => !still.matches && fits.matches && !saving;
    let room: Room | undefined;
    let opening = false;
    let left = false;

    const without = () => {
      room?.destroy();
      room = undefined;
      const wasOpen = root.dataset.room === 'open' || root.dataset.room === 'closed';
      root.setAttribute('data-room', wasOpen ? 'closed' : 'none');
    };

    const open = async () => {
      if (opening || room) return;
      // Stays set when the browser can't draw it: that answer won't change on this visit.
      opening = true;
      const gl = canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        depth: false,
        powerPreference: 'high-performance',
        failIfMajorPerformanceCaveat: true,
      });
      if (!gl || gl.isContextLost() || drawsInSoftware(gl)) return without();
      const { openRoom } = await import('./engine');
      opening = false;
      if (left || !welcome()) return;
      room = openRoom({
        canvas,
        gl,
        pictures: [...page.querySelectorAll<HTMLImageElement>('[data-stop="screen"] img')],
        stations: stationsIn(page),
        isDay: () => root.classList.contains('light'),
        onReady: () => root.setAttribute('data-room', 'open'),
        onFail: without,
      });
    };

    const decide = () => {
      if (welcome()) open().catch(without);
      else without();
    };
    still.addEventListener('change', decide);
    fits.addEventListener('change', decide);

    // After the page has painted and gone quiet: the room never competes with the first screen.
    const later = window.requestIdleCallback
      ? window.requestIdleCallback(decide, { timeout: 2500 })
      : window.setTimeout(decide, 300);
    if (!welcome()) decide();

    return () => {
      if (window.cancelIdleCallback) window.cancelIdleCallback(later);
      else window.clearTimeout(later);
      still.removeEventListener('change', decide);
      fits.removeEventListener('change', decide);
      left = true;
      room?.destroy();
      // "none" stays: coming back, the page is laid out right from the start.
      if (root.dataset.room !== 'none') root.removeAttribute('data-room');
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" data-print-hide className="room-view" />;
}

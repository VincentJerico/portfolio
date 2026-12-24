import { expect, type Locator, type Page } from '@playwright/test';

/**
 * The room on home is drawn with WebGL, and only on real graphics hardware (C65). Test browsers draw in
 * software, so whether it opens would depend on the machine. Each home test picks a side instead: call
 * one of these before the first visit.
 */

interface Watched extends Window {
  __room: { draws: number; seen: number; quiet: number };
}

/** Software drawing on a busy machine can take seconds to get anywhere. */
const SLOW = 15_000;

/**
 * Lets the room open on software drawing, and counts its draws. Then wait with `roomSettled`. It draws a
 * quarter of the pixels, as the room does by itself on a slow machine: at full size each frame takes a busy
 * machine so long that Chromium often loses the scroll of a key (`pressEnd` in keys.ts).
 */
export async function withRoom(page: Page, { renderer = 'A real graphics chip' } = {}) {
  await page.addInitScript((name) => {
    Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: () => 0.5 });

    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: unknown[]
    ) {
      const [type, options] = args as [string, object | undefined];
      return original.call(this, type as 'webgl2', {
        ...options,
        ...(type === 'webgl2' ? { failIfMajorPerformanceCaveat: false } : {}),
      });
    } as typeof original;

    // The page also asks what draws. WEBGL_debug_renderer_info names it with 0x9246.
    const { getParameter } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.getParameter = function (what) {
      const asked = what === WebGL2RenderingContext.RENDERER || what === 0x9246;
      return asked ? name : getParameter.call(this, what);
    };

    const room = { draws: 0, seen: 0, quiet: 0 };
    (window as unknown as Watched).__room = room;
    const { drawArrays } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.drawArrays = function (...args) {
      room.draws += 1;
      drawArrays.apply(this, args);
    };
  }, renderer);
}

/** Refuses WebGL, as a machine without graphics hardware does. */
export async function withoutRoom(page: Page) {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: unknown[]
    ) {
      return args[0] === 'webgl2' ? null : original.apply(this, args as [string]);
    } as typeof original;
  });
}

/** Waits until the page has decided: "open", "none", or "closed" for a room that was open and had to stop. */
export async function roomSettled(page: Page, state: 'open' | 'none' | 'closed') {
  await expect(page.locator('html')).toHaveAttribute('data-room', state, { timeout: SLOW });
}

/** How many frames the room has drawn since the page loaded. Needs `withRoom`. */
export const roomDraws = (page: Page) =>
  page.evaluate(() => (window as unknown as Watched).__room.draws);

/** Waits until the camera rests: ten frames in a row with nothing drawn. Needs `withRoom`. */
export async function roomStill(page: Page) {
  await page.evaluate(() => {
    (window as unknown as Watched).__room.quiet = 0;
  });
  await page.waitForFunction(
    () => {
      const room = (window as unknown as Watched).__room;
      room.quiet = room.draws === room.seen ? room.quiet + 1 : 0;
      room.seen = room.draws;
      return room.quiet >= 10;
    },
    null,
    { polling: 'raf', timeout: SLOW * 2 },
  );
}

/** Scrolls to where the camera stops for the nth project, and waits for its words to show. */
export async function stopAt(page: Page, index: number): Promise<Locator> {
  const scene = page.locator('[data-stop="screen"]').nth(index);
  await scene.evaluate((el) => {
    const box = el.getBoundingClientRect();
    window.scrollTo({
      top: box.top + window.scrollY + (box.height - window.innerHeight) / 2,
      behavior: 'instant',
    });
  });
  await expect(scene).toHaveAttribute('data-near', '', { timeout: SLOW });
  return scene;
}

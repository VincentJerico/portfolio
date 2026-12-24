import { waitForHydration } from '../helpers/hydration';
import { bringToCentre } from '../helpers/pointer';
import { roomSettled, withoutRoom, withRoom } from '../helpers/room';
import { expect, test, type Page } from '../helpers/test';

// C58: while a view transition runs, the document's scrollable overflow grows to the snapshot
// containing block, the whole window with its scrollbar, so every transition used to add a
// scrollbar-wide strip of horizontal scroll while it ran. Sample the overflow, the horizontal scroll
// position and the body's width from inside the page for the whole transition, not just at rest.
async function probe(page: Page, trigger: string) {
  return page.evaluate(async (selector) => {
    const de = document.documentElement;
    const target = document.querySelector<HTMLElement>(selector);
    if (!target) throw new Error(`nothing matches ${selector}`);
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    const running = () => de.matches(':active-view-transition');
    const seen = { overflow: 0, scrollX: 0, rewrap: 0 };
    let width: number | undefined;
    target.click();
    // Under parallel load a transition can start late, and a page can be slow to arrive.
    const patience = performance.now() + 5000;
    while (!running() && performance.now() < patience) await frame();
    if (!running()) throw new Error('no transition started');
    while (running()) {
      window.scrollTo(50, window.scrollY);
      seen.overflow = Math.max(seen.overflow, de.scrollWidth - de.clientWidth);
      seen.scrollX = Math.max(seen.scrollX, window.scrollX);
      const now = document.body.getBoundingClientRect().width;
      width ??= now;
      seen.rewrap = Math.max(seen.rewrap, Math.abs(now - width));
      await frame();
    }
    return seen;
  }, trigger);
}

const clean = { overflow: 0, scrollX: 0, rewrap: 0 };

// With overlay scrollbars the reserved gutter sits inside the client width but outside the body, so
// the at-rest delta is -15 there and 0 with classic scrollbars; either way a transition must leave it
// exactly as it found it.
const restDelta = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Opens a page; home either flat or drawn as a room. */
async function open(page: Page, path: string, room: 'open' | 'none') {
  await (room === 'open' ? withRoom(page) : withoutRoom(page));
  await page.goto(path);
  await waitForHydration(page);
  if (path === '/') await roomSettled(page, room);
}

const SWITCH = '[data-site-header] button[aria-pressed]';

test.describe('a transition never widens the page', () => {
  for (const [name, path, room] of [
    ['/', '/', 'none'],
    ['/ with the room open', '/', 'open'],
    ['/about', '/about', 'none'],
  ] as const) {
    test(`the light switch, on ${name}`, async ({ page }) => {
      test.slow(room === 'open', 'the room takes a while to draw in software');
      await open(page, path, room);
      const base = await restDelta(page);
      // Everyone arrives in the dark: the first press turns the lights on.
      expect(await probe(page, SWITCH)).toEqual(clean);
      await expect(page.locator('html')).toHaveClass(/\blight\b/);
      expect(await probe(page, SWITCH)).toEqual(clean);
      await expect(page.locator('html')).toHaveClass(/\bdark\b/);
      expect(await restDelta(page)).toBe(base);
    });
  }

  test('a page change, away from home and back', async ({ page }) => {
    await open(page, '/', 'none');
    const base = await restDelta(page);
    expect(await probe(page, '[data-site-header] a[href="/projects"]')).toEqual(clean);
    await expect(page).toHaveURL(/\/projects$/);
    expect(await restDelta(page)).toBe(base);
    expect(await probe(page, '[data-site-header] a[href="/"]')).toEqual(clean);
    await expect(page).toHaveURL(/\/$/);
    expect(await restDelta(page)).toBe(base);
  });

  // The picture grows as it flies, from the right-hand column too.
  test("a picture's flight into its page", async ({ page }) => {
    await open(page, '/projects', 'none');
    const base = await restDelta(page);
    await bringToCentre(page.locator('.card').nth(3));
    expect(await probe(page, '.card:nth-child(4) a')).toEqual(clean);
    await expect(page).toHaveURL(/\/projects\/.+/);
    expect(await restDelta(page)).toBe(base);
  });
});

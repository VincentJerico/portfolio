import { expect, test } from '../helpers/test';

// C58: while a view transition runs, the document's scrollable overflow grows to the snapshot
// containing block — the window width, scrollbar included — so every transition used to add a
// scrollbar-wide strip of horizontal scroll while it ran. Sample the overflow, the horizontal scroll
// position and the body's width from inside the page for the whole transition, not just at rest.
async function floodProbe(page: import('@playwright/test').Page, ms: number, act: string) {
  return page.evaluate(
    async ({ ms, act }) => {
      const de = document.documentElement;
      const target =
        act === 'theme'
          ? [...de.querySelectorAll<HTMLElement>('[data-site-header] button')].find((b) =>
              /dark theme|light theme/i.test(b.textContent ?? ''),
            )
          : de.querySelector<HTMLAnchorElement>('[data-site-header] a[href="/projects"]');
      if (!target) throw new Error(`no ${act} trigger`);
      target.click();
      let overflow = 0;
      let scrollX = 0;
      let rewrap = 0;
      let vtWidth: number | null = null;
      const t0 = performance.now();
      // Under parallel load a transition can start late; keep sampling until it is over so the
      // at-rest checks after this probe never land inside one.
      const deadline = t0 + ms;
      const hard = deadline + 2500;
      while (
        performance.now() < deadline ||
        (de.matches(':active-view-transition') && performance.now() < hard)
      ) {
        overflow = Math.max(overflow, de.scrollWidth - de.clientWidth);
        window.scrollTo(50, window.scrollY);
        scrollX = Math.max(scrollX, window.scrollX);
        // Only a running transition is guarded: outside one, a page's own scrollbar state
        // legitimately sets the body's width.
        if (de.matches(':active-view-transition')) {
          const w = document.body.getBoundingClientRect().width;
          vtWidth ??= w;
          rewrap = Math.max(rewrap, Math.abs(w - vtWidth));
        }
        await new Promise((r) => requestAnimationFrame(r));
      }
      return { overflow, scrollX, rewrap };
    },
    { ms, act },
  );
}

const clean = { overflow: 0, scrollX: 0, rewrap: 0 };

// With overlay scrollbars the reserved gutter sits inside the client width but outside the body, so
// the at-rest delta is -15 there and 0 with classic scrollbars; either way a transition must leave it
// exactly as it found it.
const restDelta = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe('view transitions', () => {
  for (const route of ['/', '/about']) {
    test(`the theme flood never widens ${route}, in either direction`, async ({ page }) => {
      await page.goto(route);
      const base = await restDelta(page);
      expect(await floodProbe(page, 900, 'theme')).toEqual(clean);
      await expect(page.locator('html')).toHaveClass(/\bdark\b/);
      expect(await floodProbe(page, 900, 'theme')).toEqual(clean);
      await expect(page.locator('html')).toHaveClass(/\blight\b/);
      expect(await restDelta(page)).toBe(base);
    });
  }

  test('the route sheet never widens the page', async ({ page }) => {
    await page.goto('/');
    const base = await restDelta(page);
    expect(await floodProbe(page, 1100, 'route')).toEqual(clean);
    await expect(page).toHaveURL(/\/projects$/);
    expect(await restDelta(page)).toBe(base);
  });
});

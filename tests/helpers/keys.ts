import { expect, type Page } from '@playwright/test';

/**
 * The key that moves focus to the next link. WebKit on macOS follows Safari's default and skips links
 * on plain Tab; Option+Tab reaches them. Linux WebKit (CI), Chromium and mobile use Tab.
 */
export function tabKey(browserName: string, shift = false): string {
  const alt = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+' : '';
  return `${alt}${shift ? 'Shift+' : ''}Tab`;
}

/**
 * Presses End and waits for the bottom of the page. When a frame takes about 200 ms, Chromium can lose the
 * scroll of a key: it draws the page further down, then puts it back, and the page never sees a scroll. A
 * bare page does it too (Chrome 159, Chromium 160), so a lost press is pressed again, as a person would.
 * Once the page has seen a scroll, a page that is not at the bottom is the site's own doing, and fails. So
 * does a key that does nothing.
 */
export async function pressEnd(page: Page) {
  const seen = await page.evaluateHandle(() => {
    const count = { scrolls: 0 };
    window.addEventListener('scroll', () => (count.scrolls += 1), { passive: true });
    return count;
  });
  const atEnd = () =>
    page.evaluate(
      () => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1,
    );
  for (let press = 1; press <= 3; press++) {
    await page.keyboard.press('End');
    const arrived = await expect
      .poll(atEnd, { timeout: 4_000 })
      .toBe(true)
      .then(
        () => true,
        () => false,
      );
    if (arrived) return;
    if ((await seen.evaluate((count) => count.scrolls)) > 0) break;
  }
  await expect.poll(atEnd, { message: 'End reaches the bottom of the page' }).toBe(true);
}

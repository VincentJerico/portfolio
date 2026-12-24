import { expect, test, type Page } from '../helpers/test';
import { BRAND } from '../../src/lib/brand-colours';
import { sameColour, srgb } from '../helpers/colour';
import { waitForHydration } from '../helpers/hydration';
import { withoutRoom } from '../helpers/room';
import { startInTheme } from '../helpers/theme';

// C65: everyone arrives with the lights off, whatever the system says; the switch turns them on and the
// choice is remembered.

/** Records the theme class as the page is first painted, before any later script could correct it. */
async function recordFirstTheme(page: Page) {
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      document.documentElement.dataset.classAtDcl = document.documentElement.className;
    });
  });
}

const topBarSwitch = (page: Page) =>
  page.locator('[data-site-header]').getByRole('button', { name: 'Lights', exact: true });

const pageColour = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

/** `#1b1922` as channels from 0 to 255. */
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

test.describe('theme', () => {
  test.beforeEach(async ({ page }) => {
    await withoutRoom(page);
  });

  for (const system of ['light', 'dark', 'no-preference'] as const) {
    test(`is dark from the first paint when the system says ${system}`, async ({ page }) => {
      const errors: string[] = [];
      page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
      page.on('pageerror', (err) => errors.push(err.message));
      await page.emulateMedia({ colorScheme: system });
      await recordFirstTheme(page);
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('data-class-at-dcl', /\bdark\b/);
      // Still dark once every script has run.
      await waitForHydration(page);
      await expect(page.locator('html')).toHaveClass(/\bdark\b/);
      expect(sameColour(await srgb(page, await pageColour(page)), rgb(BRAND.night))).toBe(true);
      expect(errors).toEqual([]);
    });
  }

  test('a visitor who chose light gets light from the first paint', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await startInTheme(page, 'light');
    await recordFirstTheme(page);
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-class-at-dcl', /\blight\b/);
    await waitForHydration(page);
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    expect(sameColour(await srgb(page, await pageColour(page)), rgb(BRAND.day))).toBe(true);
  });

  for (const width of [390, 1280]) {
    test(`the switch turns the lights on, says so, and is remembered (${width} px)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      await waitForHydration(page);
      await expect(topBarSwitch(page)).toHaveAttribute('aria-pressed', 'false');
      await topBarSwitch(page).click();
      await expect(page.locator('html')).toHaveClass(/\blight\b/);
      await expect(topBarSwitch(page)).toHaveAttribute('aria-pressed', 'true');
      await page.reload();
      await expect(page.locator('html')).toHaveClass(/\blight\b/);
      await expect(topBarSwitch(page)).toHaveAttribute('aria-pressed', 'true');
    });
  }
});

// C55 D11: the browser's own bar takes the page's colour, never the system's.
test.describe('the browser bar', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  const bar = (page: Page) => page.locator('meta[name="theme-color"]');

  test('has the colour of the page, before and after the switch', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/about');
    // One tag for every system setting: with a media query the browser would pick by the system.
    await expect(bar(page)).toHaveCount(1);
    await expect(bar(page)).not.toHaveAttribute('media', /./);
    await expect(bar(page)).toHaveAttribute('content', BRAND.night);
    await waitForHydration(page);
    await topBarSwitch(page).click();
    await expect(bar(page)).toHaveAttribute('content', BRAND.day);
    await page.reload();
    await expect(bar(page)).toHaveAttribute('content', BRAND.day);
  });

  test('keeps the light colour on the next page', async ({ page }) => {
    await startInTheme(page, 'light');
    await page.goto('/projects');
    await waitForHydration(page);
    await expect(bar(page)).toHaveAttribute('content', BRAND.day);
    await page
      .locator('[data-site-footer]')
      .getByRole('link', { name: 'Skills', exact: true })
      .click();
    await expect(page.locator('h1')).toHaveText('Skills');
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    await expect(bar(page)).toHaveAttribute('content', BRAND.day);
  });
});

test.describe('theme without JavaScript', () => {
  test.use({ javaScriptEnabled: false, colorScheme: 'light' });

  test('is dark too', async ({ page }) => {
    await page.goto('/about');
    expect(sameColour(await srgb(page, await pageColour(page)), rgb(BRAND.night))).toBe(true);
  });
});

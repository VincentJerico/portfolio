import { projectsInOrder } from '../../src/lib/content';
import { luminance, sameColour, srgb } from '../helpers/colour';
import { waitForHydration } from '../helpers/hydration';
import { settleTransitions } from '../helpers/transitions';
import { expect, test, type Locator, type Page } from '../helpers/test';
import { startInTheme } from '../helpers/theme';

// How the small controls answer (C54, C55): copying, the project search, folds, form messages, and the
// full view of an evidence image.

test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

test.describe('copy email', () => {
  for (const [outcome, settle] of [
    ['slow', 'resolve'],
    ['refused', 'reject'],
  ] as const) {
    test(`answers at once, even when the clipboard is ${outcome} (C55 D6)`, async ({ page }) => {
      await page.addInitScript((how) => {
        Object.defineProperty(navigator, 'clipboard', {
          value: {
            writeText: () =>
              new Promise<void>((resolve, reject) =>
                setTimeout(
                  () => (how === 'resolve' ? resolve() : reject(new Error('denied'))),
                  1000,
                ),
              ),
          },
        });
      }, settle);
      await page.goto('/contact');
      await waitForHydration(page);
      const button = page.getByRole('button', { name: 'Copy email' });
      await button.click();
      const swap = button.locator('.icon-swap');
      // The check shows before the clipboard has answered.
      await expect(swap).toHaveAttribute('data-show', 'second', { timeout: 300 });
      await expect(swap).toHaveAttribute('data-show', outcome === 'slow' ? 'second' : 'first', {
        timeout: 2000,
      });
      await expect(page.getByRole('status').filter({ hasText: /Cop/ })).toHaveText(
        outcome === 'slow' ? 'Copied to clipboard' : /Copy failed/,
      );
    });
  }

  // Clipboard permissions can be granted in Chromium only.
  test(
    'swaps its icon for a check through a blur, reports it, then resets (C54 T7)',
    { tag: '@chromium-only' },
    async ({ page, context }) => {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
      await page.goto('/contact');
      await waitForHydration(page);
      const button = page.getByRole('button', { name: 'Copy email' });
      await button.click();
      await expect(page.getByRole('status').filter({ hasText: 'Copied' })).toBeVisible();
      const [copy, check] = [0, 1].map((i) => button.locator('.icon-swap > *').nth(i)) as [
        Locator,
        Locator,
      ];
      await expect(check).toHaveCSS('opacity', '1');
      await expect(copy).toHaveCSS('opacity', '0');
      await expect(copy).toHaveCSS('filter', /blur/);
      await expect(check).toHaveCSS('transition-property', /filter/);
      // Copying again while the check shows leaves exactly one icon showing.
      await button.click();
      await expect(check).toHaveCSS('opacity', '1');
      await expect(copy).toHaveCSS('opacity', '0');
      await expect(page.getByText('Copied to clipboard')).toHaveCount(0, { timeout: 5000 });
      await expect(copy).toHaveCSS('opacity', '1');
      await expect(check).toHaveCSS('opacity', '0');
    },
  );

  test('draws its icon in strokes that match the text beside it (C54 T5)', async ({ page }) => {
    await page.goto('/contact');
    const icon = page.getByRole('button', { name: 'Copy email' }).locator('svg').first();
    await expect(icon).toHaveCSS('stroke-width', '1.5px');
    await expect(icon.locator('> *').first()).toHaveCSS('vector-effect', 'non-scaling-stroke');
  });
});

test.describe('the project search (C55 D17)', () => {
  test('is a combobox with a list of matches', async ({ page }) => {
    await page.goto('/projects');
    await waitForHydration(page);
    const search = page.getByRole('combobox', { name: 'Search projects' });
    await expect(search).toHaveAttribute('aria-expanded', 'false');
    await search.fill('testing');
    await expect(search).toHaveAttribute('aria-expanded', 'true');
    const options = page.getByRole('listbox', { name: 'Matching projects' }).getByRole('option');
    const count = await options.count();
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(6);
    await search.press('ArrowDown');
    const first = options.first();
    await expect(search).toHaveAttribute(
      'aria-activedescendant',
      (await first.getAttribute('id'))!,
    );
    await expect(first).toHaveAttribute('aria-selected', 'true');
    const slug = (await first.getAttribute('data-match'))!;
    await search.press('Enter');
    await expect(page).toHaveURL(new RegExp(`/projects/${slug}$`));
  });

  test('closes its list on the first Escape, and clears on the next', async ({ page }) => {
    await page.goto('/projects');
    await waitForHydration(page);
    const search = page.getByRole('combobox', { name: 'Search projects' });
    await search.fill('testing');
    await expect(search).toHaveAttribute('aria-expanded', 'true');
    await search.press('Escape');
    await expect(search).toHaveAttribute('aria-expanded', 'false');
    await expect(search).toHaveValue('testing');
    await search.press('Escape');
    await expect(search).toHaveValue('');
  });
});

test.describe('folds (C55 D19)', () => {
  const withTable = `/projects/${projectsInOrder().find(({ tables }) => tables.length > 0)!.slug}`;

  test('About folds the certifications until asked for them', async ({ page }) => {
    await page.goto('/about');
    const section = page.locator('#certifications');
    const all = await section.locator('li').count();
    expect(all).toBeGreaterThan(0);
    await expect(section.locator('li:visible')).toHaveCount(0);
    await section.getByText(`${all} certifications`).click();
    await expect(section.locator('li:visible')).toHaveCount(all);
  });

  for (const path of [withTable, '/quality']) {
    test(`the tables on ${path} open on demand, with every row inside`, async ({ page }) => {
      await page.goto(path);
      const tables = page.locator('main details table');
      const rows = page.locator('main details table tr');
      const count = await tables.count();
      const all = await rows.count();
      expect(count).toBeGreaterThan(0);
      await expect(page.locator('main details table:visible')).toHaveCount(0);
      for (const summary of await page.locator('main details:has(table) > summary').all())
        await summary.click();
      await expect(page.locator('main details table:visible')).toHaveCount(count);
      await expect(page.locator('main details table tr:visible')).toHaveCount(all);
    });
  }

  for (const path of ['/about', withTable, '/quality']) {
    test(`on paper every fold on ${path} is open`, async ({ page }) => {
      await page.emulateMedia({ media: 'print' });
      await page.goto(path);
      const heights = await page
        .locator('main details > :not(summary)')
        .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
      expect(heights.length).toBeGreaterThan(0);
      expect(heights.filter((height) => height === 0)).toEqual([]);
    });
  }

  test('on paper every certification is listed', async ({ page }) => {
    await page.emulateMedia({ media: 'print' });
    await page.goto('/about');
    const all = await page.locator('#certifications li').count();
    expect(all).toBeGreaterThan(0);
    await expect(page.locator('#certifications li:visible')).toHaveCount(all);
  });
});

test('form errors rise in under their fields, and can turn back half way', async ({ page }) => {
  await page.goto('/contact');
  await waitForHydration(page);
  await page.getByRole('button', { name: 'Send message' }).click();
  const alert = page.locator('form').getByRole('alert');
  await expect(alert).toBeVisible();
  // C55 D18: a transition, so a quick change reverses instead of starting over.
  await expect(alert).toHaveCSS('transition-property', 'translate');
  await expect(alert).toHaveCSS('translate', /^(none|0px)/);
  await expect(page.locator('form')).toHaveAttribute('data-status', 'invalid');
});

test.describe('the full view of an evidence image', () => {
  const PROJECT = '/projects/accessibility-testing';

  /** Two corners are concentric when the outer radius is the inner one plus the gap between them (C54 T1). */
  const offCentre = (page: Page, outer: string, inner: string) =>
    page.evaluate(
      ([o, i]) => {
        const a = document.querySelector(o)!;
        const b = document.querySelector(i)!;
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        const radius = (el: Element) => parseFloat(getComputedStyle(el).borderTopRightRadius);
        return Math.abs(radius(a) - radius(b) - Math.min(rb.top - ra.top, ra.right - rb.right));
      },
      [outer, inner] as const,
    );

  test('curves with the button in its corner', async ({ page }) => {
    await page.goto(PROJECT);
    await waitForHydration(page);
    await page
      .getByRole('button', { name: /^Enlarge image/ })
      .first()
      .click();
    await expect(page.getByRole('dialog', { name: /^Evidence/ })).toBeVisible({ timeout: 15_000 });
    await expect
      .poll(() => offCentre(page, 'dialog[open]', 'dialog[open] [aria-label="Close image"]'))
      .toBeLessThan(0.5);
  });

  test('on a phone a wide picture is larger than the window and pans, a small one stays sharp', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PROJECT);
    await waitForHydration(page);
    const view = page.getByRole('region', { name: 'The image, full size' });
    const widths: number[] = [];
    for (const i of [0, 1]) {
      await page
        .getByRole('button', { name: /^Enlarge image/ })
        .nth(i)
        .click();
      await expect(view).toBeVisible({ timeout: 15_000 });
      widths.push(await view.locator('img').evaluate((el: HTMLElement) => el.offsetWidth));
      await settleTransitions(page);
      await page.getByRole('button', { name: 'Close image' }).click();
      await expect(view).toBeHidden({ timeout: 15_000 });
    }
    // The first is 1280 px wide, the second a 292 px button.
    expect(widths[0]).toBeGreaterThan(700);
    expect(widths[1]).toBe(292);
  });

  test('opens from a frame that curves with the picture inside it', async ({ page }) => {
    await page.goto(PROJECT);
    const frame = 'li[id^="evidence-"] button';
    // The picture loads when it comes near, and has its size from then on.
    await page.locator(frame).first().scrollIntoViewIfNeeded();
    await expect.poll(() => offCentre(page, frame, `${frame} img`)).toBeLessThan(0.5);
  });

  for (const theme of ['dark', 'light'] as const) {
    test(`stands on a lighter layer than the page, its picture unchanged (${theme})`, async ({
      page,
    }) => {
      await startInTheme(page, theme);
      await page.goto(PROJECT);
      await waitForHydration(page);
      await page
        .getByRole('button', { name: /^Enlarge image/ })
        .first()
        .click();
      const dialog = page.getByRole('dialog', { name: /^Evidence/ });
      // CI's WebKit draws the snapshots in software and can take several seconds to open it.
      await expect(dialog).toBeVisible({ timeout: 15_000 });
      const [layer, surface, ground] = await dialog.evaluate((el) => {
        const root = getComputedStyle(document.documentElement);
        return [
          getComputedStyle(el).backgroundColor,
          root.getPropertyValue('--surface'),
          root.getPropertyValue('--bg'),
        ];
      });
      const colour = await srgb(page, layer!);
      expect(sameColour(colour, await srgb(page, surface!))).toBe(true);
      expect(luminance(colour)).toBeGreaterThan(luminance(await srgb(page, ground!)));
      const picture = dialog.locator('img');
      await expect(picture).toHaveCSS('mix-blend-mode', 'normal');
      await expect(picture).toHaveCSS('filter', 'none');
      await expect(picture).toHaveCSS('opacity', '1');
    });
  }
});

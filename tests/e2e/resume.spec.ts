import { expect, test, type Page } from '../helpers/test';
import { education, profile } from '../../src/content';
import { projectsInOrder } from '../../src/lib/content';
import { expectNoViolations, expectTheme, focusEntirelyObscured } from '../helpers/a11y';
import { luminance, srgb } from '../helpers/colour';
import { loadDenylist } from '../helpers/denylist';
import { tabKey } from '../helpers/keys';
import { pdfText } from '../helpers/pdf-text';
import { bringToCentre } from '../helpers/pointer';
import { waitForHydration } from '../helpers/hydration';
import { startInTheme } from '../helpers/theme';

test('resume shows the GPA with its scale note and a PDF download', async ({ page }) => {
  await page.goto('/resume');
  await expect(page.locator('h1')).toHaveText(profile.fullName);
  await expect(page.locator('main')).toContainText(education[0]!.gpa!);
  await expect(page.getByRole('link', { name: 'Download PDF' })).toHaveAttribute(
    'href',
    profile.cvPdf,
  );
});

test.describe('the screen beside the projects', () => {
  test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false });

  /** The place in the list of the project whose picture is really on top, once nothing is fading. */
  const onShow = (page: Page) =>
    page.locator('.spot-screen').evaluateAll((all) => {
      const styles = all.map((el) => getComputedStyle(el));
      if (styles.some(({ opacity }) => opacity !== '0' && opacity !== '1')) return -1;
      const heights = styles.map(({ opacity, zIndex }) =>
        opacity === '1' ? Number(zIndex) || 0 : -1,
      );
      return heights.lastIndexOf(Math.max(...heights));
    });

  test('shows the first project, then the one pointed at or focused', async ({ page }) => {
    await page.goto('/resume');
    const rows = page.locator('.spot');
    await expect(rows).toHaveCount(projectsInOrder().length);
    await expect.poll(() => onShow(page)).toBe(0);
    await rows.nth(5).hover();
    await expect.poll(() => onShow(page)).toBe(5);
    await page.mouse.move(1, 1);
    await expect.poll(() => onShow(page)).toBe(0);
    await rows.nth(3).getByRole('link').focus();
    await expect.poll(() => onShow(page)).toBe(3);
  });

  test('the pointer can go from the name to the picture, which opens the project', async ({
    page,
  }) => {
    await page.goto('/resume');
    const row = page.locator('.spot').nth(4);
    await row.scrollIntoViewIfNeeded();
    const name = (await row.getByRole('link').boundingBox())!;
    const list = (await page.locator('.spotlight').boundingBox())!;
    await page.mouse.move(name.x + 5, name.y + 5);
    await expect.poll(() => onShow(page)).toBe(4);
    await page.mouse.move(list.x + list.width - 60, name.y + 5, { steps: 25 });
    await expect.poll(() => onShow(page)).toBe(4);
    await page.mouse.down();
    await page.mouse.up();
    await expect(page).toHaveURL(new RegExp(`/projects/${projectsInOrder()[4]!.slug}$`));
  });

  test('the picture there at first opens its project, and the space around it nothing', async ({
    page,
  }) => {
    await page.goto('/resume');
    await bringToCentre(page.locator('.spotlight'));
    // The link, not the picture in it, which stands at an angle until it has turned into place.
    const picture = (await page.locator('.spot-screen > a').first().boundingBox())!;
    const list = (await page.locator('.spotlight').boundingBox())!;
    const linkAt = (x: number, y: number) =>
      page.evaluate(([left, top]) => document.elementFromPoint(left, top)?.closest('a')?.pathname, [
        x,
        y,
      ] as const);
    const middle = picture.x + picture.width / 2;
    const foot = list.y + list.height - 6;
    expect(foot).toBeGreaterThan(picture.y + picture.height + 6);
    expect(await linkAt(middle, foot), 'under it').toBeUndefined();
    expect(await linkAt(picture.x - 20, picture.y + 40), 'beside it').toBeUndefined();
    await page.mouse.click(picture.x + picture.width / 2, picture.y + picture.height / 2);
    await expect(page).toHaveURL(new RegExp(`/projects/${projectsInOrder()[0]!.slug}$`));
  });

  test('a click on a name further down never holds back the one pointed at', async ({ page }) => {
    await page.goto('/resume');
    const rows = page.locator('.spot');
    // As a visitor does who opens a project in a new tab and comes back.
    await rows
      .nth(8)
      .evaluate((row) =>
        row.addEventListener('click', (event) => event.preventDefault(), { capture: true }),
      );
    await rows.nth(8).getByRole('link').click();
    await rows.nth(1).hover();
    await expect.poll(() => onShow(page)).toBe(1);
  });

  test('a second link to each project is there for the pointer only', async ({
    page,
    browserName,
  }, testInfo) => {
    await page.goto('/resume');
    await waitForHydration(page);
    await expectNoViolations(page, testInfo);
    const names = page.locator('.spot > a');
    await names.first().focus();
    for (const place of [1, 2, 3]) {
      await page.keyboard.press(tabKey(browserName));
      await expect(names.nth(place)).toBeFocused();
      expect(await focusEntirelyObscured(page)).toBe(false);
    }
  });

  test('shows the name of a project without a picture', async ({ page }) => {
    await page.goto('/resume');
    const without = projectsInOrder().findIndex((project) => !project.cover);
    const row = page.locator('.spot').nth(without);
    await row.hover();
    await expect.poll(() => onShow(page)).toBe(without);
    await expect(row.locator('img')).toHaveCount(0);
    // It covers the first picture, which is lit underneath.
    const panel = row.locator('.spot-name');
    await expect(panel).toHaveText(projectsInOrder()[without]!.name);
    expect(await panel.boundingBox()).toEqual(
      await page.locator('.spot-screen .screen').first().boundingBox(),
    );
    expect(await panel.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toMatch(
      /transparent|\/ 0\)|, 0\)/,
    );
  });

  test('is not there on a smaller window or on paper', async ({ page }) => {
    await page.goto('/resume');
    await expect(page.locator('.spot-screen').first()).toBeVisible();
    await expect(page.locator('main [data-portrait-card]')).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.spot-screen').first()).toBeHidden();
    await expect(page.locator('main [data-portrait-card]')).toBeHidden();
    await page.emulateMedia({ media: 'screen' });
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.locator('.spot-screen').first()).toBeHidden();
  });
});

for (const theme of ['light', 'dark'] as const) {
  test(`print layout drops the site chrome and prints dark on white from the ${theme} theme`, async ({
    page,
  }) => {
    await startInTheme(page, theme);
    await page.goto('/resume');
    await expectTheme(page, theme);
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('[data-site-header]')).toBeHidden();
    await expect(page.locator('[data-pull-cord]')).toBeHidden();
    await expect(page.locator('[data-site-footer]')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeHidden();
    await expect(page.getByRole('link', { name: 'Download PDF' })).toBeHidden();
    await expect(page.locator('body')).toHaveCSS('color', 'rgb(0, 0, 0)');
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    // Every word, not only the body's: one that kept the dark theme's colour is pale on paper. Links
    // ease to their new colour, so it looks again until they are there.
    await expect
      .poll(async () => {
        const inks = await page.locator('main').evaluate((main) => {
          const visible = [...main.querySelectorAll('*')].filter((el) => el.checkVisibility());
          return [...new Set(visible.map((el) => getComputedStyle(el).color))];
        });
        const shades = await Promise.all(inks.map((ink) => srgb(page, ink)));
        return Math.min(...shades.map((shade) => 1.05 / (luminance(shade) + 0.05)));
      })
      .toBeGreaterThanOrEqual(7);
    const filled = await page.locator('main').evaluate((main) =>
      [...main.querySelectorAll('*')]
        .filter((el) => el.checkVisibility())
        .map((el) => getComputedStyle(el).backgroundColor)
        .filter((fill) => !['rgba(0, 0, 0, 0)', 'rgb(255, 255, 255)'].includes(fill)),
    );
    expect(filled).toEqual([]);
  });

  // Only Chromium can print to a file.
  test(
    `the page prints within two A4 pages from the ${theme} theme`,
    { tag: '@chromium-only' },
    async ({ page }) => {
      await startInTheme(page, theme);
      await page.goto('/resume');
      await expectTheme(page, theme);
      const printed = await page.pdf({ preferCSSPageSize: true });
      const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
      const pdf = await getDocument({ data: new Uint8Array(printed) }).promise;
      expect(pdf.numPages).toBeLessThanOrEqual(2);
      const { width, height } = (await pdf.getPage(1)).getViewport({ scale: 1 });
      // A4 in points.
      expect(Math.round(width)).toBe(595);
      expect(Math.round(height)).toBe(842);
    },
  );
}

test('the generated CV is a 1-2 page PDF', async ({ request }) => {
  const response = await request.get(profile.cvPdf);
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/pdf');
  const body = (await response.body()).toString('latin1');
  const pages = body.match(/\/Type\s*\/Page(?!s)/g)?.length ?? 0;
  expect(pages).toBeGreaterThanOrEqual(1);
  expect(pages).toBeLessThanOrEqual(2);
});

test('the CV text reads cleanly for parsers and carries no private data', async ({ request }) => {
  const text = await pdfText(new Uint8Array(await (await request.get(profile.cvPdf)).body()));
  expect(text).toContain(profile.fullName);
  expect(text).toContain(profile.email);
  // Each project's name stands before its own line, in one piece.
  const oneLine = text.replace(/\s+/g, ' ');
  for (const { name, line } of projectsInOrder()) expect(oneLine).toContain(`${name}: ${line}`);
  expect(text).not.toMatch(/(\+63|0)9\d{2}[\s-]?\d{3}[\s-]?\d{4}/);
  const lower = text.toLowerCase();
  const leaked = loadDenylist().filter((term) => lower.includes(term.toLowerCase()));
  // Assert on a boolean so a failure never prints the private terms.
  expect(leaked.length === 0, `${leaked.length} denylisted term(s) in the CV`).toBe(true);
});

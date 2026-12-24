import { expect, test } from '../helpers/test';
import { education, profile } from '../../src/content';
import { projectsInOrder } from '../../src/lib/content';
import { expectTheme } from '../helpers/a11y';
import { luminance, srgb } from '../helpers/colour';
import { loadDenylist } from '../helpers/denylist';
import { pdfText } from '../helpers/pdf-text';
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

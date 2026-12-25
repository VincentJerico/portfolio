import { expect, test } from '../helpers/test';
import { withoutRoom } from '../helpers/room';

// One scale for everything (C65), and the type details of Vincent's second list (C55).

test.describe('type', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test.beforeEach(async ({ page }) => {
    await withoutRoom(page);
  });

  // [page, selector, letter spacing in em, line height as a ratio, width in percent].
  const scale: [string, string, number, number, number][] = [
    ['/', 'main h1', -0.035, 0.98, 112],
    ['/about', 'main h1', -0.035, 0.98, 112],
    ['/about', 'main h2', -0.03, 1.04, 110],
    ['/about', 'main h3', 0, 1.3, 100],
    ['/', '.scene-name', -0.03, 1.02, 110],
    ['/', '.row-name', -0.02, 1.12, 108],
    ['/projects', '.card:has(.screen) .card-name', -0.025, 1.08, 110],
    ['/projects/accessibility-testing', '.next-name', -0.035, 1.02, 112],
    ['/work', '.areas', -0.035, 1.04, 110],
    ['/contact', '.email', -0.035, 1.04, 112],
    ['/work', 'main p.lead', -0.01, 1.35, 100],
    ['/about', 'main .label', 0, 1.4, 100],
    ['/resume', 'main p.text-lg', 0, 1.45, 100],
    ['/projects', '.card-line', 0, 1.55, 100],
  ];
  for (const [path, selector, track, lead, width] of scale) {
    test(`${selector} on ${path} follows the scale`, async ({ page }) => {
      await page.goto(path);
      const all = await page.locator(selector).evaluateAll((els) =>
        els
          .filter((el) => !el.classList.contains('sr-only'))
          .map((el) => {
            const st = getComputedStyle(el);
            const size = parseFloat(st.fontSize);
            // "normal" letter spacing parses to NaN, which is 0.
            return {
              track: (parseFloat(st.letterSpacing) || 0) / size,
              lead: parseFloat(st.lineHeight) / size,
              width: parseFloat(st.fontStretch),
            };
          }),
      );
      expect(all.length).toBeGreaterThan(0);
      for (const measured of all)
        expect(measured).toEqual({
          track: expect.closeTo(track, 3),
          lead: expect.closeTo(lead, 2),
          width: expect.closeTo(width, 1),
        });
    });
  }

  test('D1: titles are kerned', async ({ page }) => {
    await page.goto('/projects');
    await expect(page.locator('main h1')).toHaveCSS('font-kerning', 'normal');
  });

  test('D2: labels centre on their cap height where the browser can', async ({ page }) => {
    await page.goto('/contact');
    await expect(page.getByRole('button', { name: 'Copy email' })).toHaveCSS(
      'text-box-trim',
      'trim-both',
    );
  });

  test('D3: numbers that line up in a table use tabular figures', async ({ page }) => {
    await page.goto('/quality');
    await expect(page.locator('main table td').first()).toHaveCSS(
      'font-variant-numeric',
      /tabular-nums/,
    );
  });

  test('D7: inline code has the size and the x-height of the text around it', async ({ page }) => {
    await page.goto('/projects/accessibility-testing');
    const codes = await page.locator('main :is(li, dd, summary span) > code').evaluateAll((els) => {
      const xHeight = (parent: Element) => {
        const probe = document.createElement('span');
        probe.style.cssText = 'position:absolute;width:1px;height:100ex';
        parent.append(probe);
        const { height } = probe.getBoundingClientRect();
        probe.remove();
        return height;
      };
      return els
        .filter((code) => code.checkVisibility() && !code.classList.contains('text-sm'))
        .map((code) => ({
          text: code.textContent,
          size: getComputedStyle(code).fontSize === getComputedStyle(code.parentElement!).fontSize,
          x: xHeight(code) / xHeight(code.parentElement!),
        }));
    });
    expect(codes.length).toBeGreaterThan(0);
    expect(codes.filter(({ size, x }) => !size || Math.abs(x - 1) > 0.03)).toEqual([]);
  });

  test('D12: headings balance their lines and paragraphs avoid a lone last word', async ({
    page,
  }) => {
    await page.goto('/about');
    for (const selector of ['main h1', 'main h2', 'main h3'])
      await expect(page.locator(selector).first()).toHaveCSS('text-wrap-style', 'balance');
    await expect(page.locator('main p').first()).toHaveCSS('text-wrap-style', 'pretty');
  });

  for (const path of [
    '/',
    '/work',
    '/about',
    '/resume',
    '/contact',
    '/quality',
    '/projects/accessibility-testing',
  ]) {
    test(`D15: no paragraph runs past 75 characters a line (${path})`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(path);
      const wide = await page.locator('main p').evaluateAll((ps) =>
        ps
          .filter((p) => p.checkVisibility() && (p.textContent ?? '').length > 80)
          .map((p) => {
            const zero = document.createElement('span');
            zero.textContent = '0';
            zero.style.cssText = 'position:absolute;visibility:hidden';
            p.append(zero);
            const ch = zero.getBoundingClientRect().width;
            zero.remove();
            return {
              text: (p.textContent ?? '').slice(0, 40),
              chars: Math.round(p.getBoundingClientRect().width / ch),
            };
          })
          .filter((p) => p.chars > 75),
      );
      expect(wide).toEqual([]);
    });
  }
});

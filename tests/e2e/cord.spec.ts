import { expect, test, type Page } from '../helpers/test';
import { focusEntirelyObscured } from '../helpers/a11y';
import { luminance, srgb } from '../helpers/colour';
import { waitForHydration } from '../helpers/hydration';
import { tabKey } from '../helpers/keys';
import { withoutRoom } from '../helpers/room';
import { startInTheme } from '../helpers/theme';

// C53, C65: the pull cord is the light switch from 1024 px up, with its own motion. Below that a short one
// hangs in the top bar. Both are one toggle named "Lights", pressed while the lights are on.

const header = (page: Page) => page.locator('[data-site-header]');
const visibleSwitch = (page: Page) => header(page).getByRole('button', { name: 'Lights' });
const cord = (page: Page) => header(page).locator('[data-pull-cord]');

test.beforeEach(async ({ page }) => {
  await withoutRoom(page);
});

test.describe('on a wide screen', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test('the cord is the one visible theme switch', async ({ page }) => {
    await page.goto('/');
    await waitForHydration(page);
    await expect(visibleSwitch(page)).toHaveCount(1);
    await expect(visibleSwitch(page).locator('[data-pull-cord]')).toHaveCount(1);
    // Easy to hit: at least 44 px each way, the whole side gutter (C55 D8).
    const box = (await visibleSwitch(page).boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
    // Final review (C53) #5: it stays in the side gutter, never over the content beside it. Measured
    // from the top bar's content edge: with classic scrollbars the page is narrower than the window.
    const contentRight = await header(page)
      .locator('> .shell')
      .evaluate(
        (el) => el.getBoundingClientRect().right - parseFloat(getComputedStyle(el).paddingRight),
      );
    expect(box.x).toBeGreaterThanOrEqual(contentRight);
  });

  // Final review (C53) #6: in forced colours (Windows high contrast) the cord stays drawn. Forced
  // colours exist only in Windows browsers (Chromium, Firefox); WebKit has no such mode.
  test('the cord stays drawn in forced colours', { tag: '@chromium-only' }, async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto('/');
    const line = await cord(page)
      .locator('.cord-line')
      .evaluate((el) => {
        const style = getComputedStyle(el);
        return { adjust: style.forcedColorAdjust, background: style.backgroundColor };
      });
    expect(line.adjust).toBe('none');
    expect(line.background).not.toBe('rgba(0, 0, 0, 0)');
  });

  test('a tug turns the lights on and swings the cord, and the next turns them off', async ({
    page,
  }) => {
    await page.goto('/');
    await waitForHydration(page);
    const toggle = visibleSwitch(page);
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await toggle.click();
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect
      .poll(() => cord(page).evaluate((el) => getComputedStyle(el).animationName))
      .toContain('cord-tug');
    await toggle.press('Enter');
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  });

  // Clicks during the flood land on the page, not the cord, so the race is driven from the keyboard.
  test('two quick tugs end in a consistent state', async ({ page }) => {
    await page.goto('/');
    await waitForHydration(page);
    const toggle = visibleSwitch(page);
    await toggle.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect
      .poll(async () => {
        const [on, stored] = await page.evaluate(() => [
          document.documentElement.classList.contains('light'),
          localStorage.getItem('theme') === 'light',
        ]);
        return on === stored && (await toggle.getAttribute('aria-pressed')) === String(on);
      })
      .toBe(true);
  });

  test('it settles from a short swing on arrival, then hangs still', async ({ page }) => {
    await page.goto('/');
    const timing = await header(page)
      .locator('.cord-sway')
      .evaluate((el) => {
        const style = getComputedStyle(el);
        return {
          name: style.animationName,
          count: style.animationIterationCount,
          seconds: parseFloat(style.animationDuration) * Number(style.animationIterationCount),
        };
      });
    expect(timing.name).toBe('cord-settle');
    expect(Number.isFinite(Number(timing.count))).toBe(true);
    expect(timing.seconds).toBeLessThan(3);
  });

  // C65: the knob is filled while the lights are on, and only an outline while they are off.
  for (const [theme, look, least, most] of [
    ['light', 'filled', 3, 21],
    ['dark', 'an outline', 1, 1.5],
  ] as const) {
    test(`the knob is ${look} in the ${theme} theme`, async ({ page }) => {
      await startInTheme(page, theme);
      await page.goto('/about');
      await waitForHydration(page);
      const [fill, outline, ground] = await cord(page)
        .locator('.cord-knob')
        .evaluate((el) => {
          const style = getComputedStyle(el);
          return [
            style.backgroundColor,
            style.borderTopColor,
            getComputedStyle(document.body).backgroundColor,
          ];
        });
      const back = luminance(await srgb(page, ground!));
      const against = async (css: string) => {
        const value = luminance(await srgb(page, css));
        return (Math.max(value, back) + 0.05) / (Math.min(value, back) + 0.05);
      };
      // Either way the knob itself is seen against the page (WCAG 1.4.11).
      expect(await against(outline!)).toBeGreaterThanOrEqual(3);
      const filled = await against(fill!);
      expect(filled).toBeGreaterThanOrEqual(least);
      expect(filled).toBeLessThanOrEqual(most);
    });
  }

  // C55 D16: the cord says what a pull does, on its own ground, never over the text beside it.
  test('a focused cord says what a pull does', async ({ page }) => {
    await page.goto('/about');
    await waitForHydration(page);
    const label = page.locator('.cord-label');
    await expect(label).toHaveCSS('opacity', '0');
    await visibleSwitch(page).focus();
    await expect(label).toHaveCSS('opacity', '1');
    await expect(label).toHaveText('Lights on');
    const background = await label.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(background).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    await page.keyboard.press('Enter');
    await expect(label).toHaveText('Lights off');
  });

  test('the keyboard reaches it after the top bar links, and its focus is never hidden', async ({
    page,
    browserName,
  }) => {
    await page.goto('/');
    await waitForHydration(page);
    await header(page)
      .locator('nav[aria-label="Site"]')
      .getByRole('link', { name: 'Contact', exact: true })
      .focus();
    await page.keyboard.press(tabKey(browserName));
    await expect(visibleSwitch(page)).toBeFocused();
    expect(await focusEntirelyObscured(page)).toBe(false);
  });

  test('under reduced motion nothing swings, and a tug still switches the theme', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await waitForHydration(page);
    const names = await header(page)
      .locator('.cord-sway, [data-pull-cord]')
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).animationName));
    expect(new Set(names)).toEqual(new Set(['none']));
    await visibleSwitch(page).click();
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
  });

  test('a tug leaves no ring behind the knob (Vincent, 2026-11-22)', async ({ page }) => {
    await page.goto('/about');
    await waitForHydration(page);
    await visibleSwitch(page).click();
    const ring = await cord(page)
      .locator('.cord-knob')
      .evaluate((el) => getComputedStyle(el, '::after').animationName);
    expect(ring).toBe('none');
  });
});

test.describe('below 1024 px', () => {
  test.use({ viewport: { width: 1023, height: 800 }, isMobile: false, hasTouch: false });

  test('a short cord in the top bar is the light switch, and the long one is away', async ({
    page,
  }) => {
    await page.goto('/');
    await waitForHydration(page);
    await expect(visibleSwitch(page)).toHaveCount(1);
    await expect(visibleSwitch(page).locator('[data-pull-cord]')).toHaveCount(0);
    await expect(cord(page)).toBeHidden();
    // It says its name beside the cord, and hangs from the very top of the window.
    await expect(visibleSwitch(page)).toHaveText('Lights');
    const line = (await visibleSwitch(page).locator('.cord-line').boundingBox())!;
    const knob = (await visibleSwitch(page).locator('.cord-knob').boundingBox())!;
    expect(line.y).toBeLessThanOrEqual(0);
    expect(line.y + line.height).toBeGreaterThanOrEqual(knob.y - 1);
    expect(Math.abs(line.x + line.width / 2 - (knob.x + knob.width / 2))).toBeLessThanOrEqual(1);
  });

  test('a pull turns the lights on, and the short cord swings', async ({ page }) => {
    await page.goto('/');
    await waitForHydration(page);
    await visibleSwitch(page).click();
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    await expect(visibleSwitch(page)).toHaveAttribute('aria-pressed', 'true');
    await expect
      .poll(() =>
        visibleSwitch(page)
          .locator('.pull-cord')
          .evaluate((el) => getComputedStyle(el).animationName),
      )
      .toContain('cord-tug');
  });
});

// Final review (C53) #2: the cord and the top bar button switch at the same width whatever the
// browser's default font size, so exactly one theme switch shows. Chromium sets font sizes over CDP.
test.describe('at other default font sizes', { tag: '@chromium-only' }, () => {
  for (const size of [12, 20]) {
    for (const width of [900, 1100]) {
      test(`exactly one theme switch shows at ${size} px text and ${width} px`, async ({
        page,
      }) => {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Page.enable');
        await cdp.send('Page.setFontSizes', { fontSizes: { standard: size } });
        await page.setViewportSize({ width, height: 800 });
        await page.goto('/');
        await waitForHydration(page);
        await expect(visibleSwitch(page)).toHaveCount(1);
      });
    }
  }
});

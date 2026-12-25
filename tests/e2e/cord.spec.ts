import { expect, test, type Page } from '../helpers/test';
import { focusEntirelyObscured } from '../helpers/a11y';
import { luminance, srgb } from '../helpers/colour';
import { luminances } from '../helpers/contrast';
import { waitForHydration } from '../helpers/hydration';
import { tabKey } from '../helpers/keys';
import { withoutRoom } from '../helpers/room';
import { startInTheme } from '../helpers/theme';

// C53, C66: the pull cord is the light switch from 1024 px up, with its own motion. Below that it is a moon
// or a sun in the top bar. Both are one toggle named "Lights", pressed while the lights are on.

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

  // A moon is a full disc with a bite out of it and no rays. A sun is a small disc, whole, with 8 rays.
  const icon = (page: Page) =>
    visibleSwitch(page).evaluate((button) => {
      const middle = (el: Element) => {
        const box = el.getBoundingClientRect();
        return [box.x + box.width / 2, box.y + box.height / 2] as const;
      };
      const [x, y] = middle(button);
      const rays = button.querySelector('.light-rays')!;
      const reach = [...rays.children].map((ray) => {
        const [rx, ry] = middle(ray);
        return Math.round(Math.hypot(rx - x, ry - y));
      });
      const disc = button.querySelector('.light-disc')!;
      const [dx, dy] = middle(disc);
      return {
        bitten: getComputedStyle(button.querySelector('.light-bite')!).translate === '4.5px -3.5px',
        small: parseFloat(getComputedStyle(disc).scale) < 0.6,
        rays: getComputedStyle(rays).opacity,
        reach: [Math.min(...reach), Math.max(...reach)],
        off: Math.round(Math.hypot(dx - x, dy - y)),
      };
    });

  test('a button in the top bar is the light switch, and the cord is away', async ({ page }) => {
    await page.goto('/');
    await waitForHydration(page);
    await expect(visibleSwitch(page)).toHaveCount(1);
    await expect(cord(page)).toBeHidden();
    const box = (await visibleSwitch(page).boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  });

  // The moon has a bite where the sun has its middle, and the sun has rays. Read from the pixels, so an icon
  // that is not drawn, or is drawn in the colour of the bar, is found (WCAG 1.4.11).
  for (const [theme, look, inked, bare] of [
    [
      'dark',
      'moon',
      [[-5.5, 4.5]],
      [
        [0, 0],
        [3, -3],
      ],
    ],
    [
      'light',
      'sun',
      [
        [0, 0],
        [0, -8.4],
        [0, 8.4],
      ],
      [
        [2.3, -5.5],
        [-2.3, 5.5],
      ],
    ],
  ] as const) {
    test(`it is really drawn as a ${look} in the ${theme} theme`, async ({ page }) => {
      await startInTheme(page, theme);
      await page.goto('/about');
      await waitForHydration(page);
      const box = (await visibleSwitch(page).locator('svg').boundingBox())!;
      const size = box.width / 24;
      /** The tones of a small spot of the icon, given from its middle on its own grid of 24. */
      const at = async ([x, y]: readonly [number, number]) => {
        const clip = {
          x: box.x + box.width / 2 + x * size - 1,
          y: box.y + box.height / 2 + y * size - 1,
          width: 2,
          height: 2,
        };
        return luminances(page, await page.screenshot({ clip, scale: 'css' }));
      };
      const ground = luminance(
        await srgb(
          page,
          await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
        ),
      );
      const against = (tone: number) =>
        (Math.max(tone, ground) + 0.05) / (Math.min(tone, ground) + 0.05);
      for (const spot of inked)
        expect(Math.max(...(await at(spot)).map(against)), `${spot}`).toBeGreaterThanOrEqual(3);
      for (const spot of bare)
        expect(Math.min(...(await at(spot)).map(against)), `${spot}`).toBeLessThan(1.3);
    });
  }

  test('its moon moves into a sun for a press, and stands still when a page opens', async ({
    page,
  }) => {
    // next-themes holds every transition still while the theme changes, which once made it jump.
    await page.addInitScript(() => {
      const moved: string[] = [];
      Object.assign(window, { __moved: moved });
      document.addEventListener('animationstart', ({ animationName, target }) => {
        if ((target as Element).closest('.light-switch')) moved.push(animationName);
      });
    });
    const moved = () =>
      page.evaluate(() => (window as unknown as { __moved: string[] }).__moved.toSorted());
    await page.goto('/about');
    await waitForHydration(page);
    expect(await moved()).toEqual([]);
    const toSun = ['sun-bite', 'sun-disc', 'sun-rays'];
    await visibleSwitch(page).click();
    await expect.poll(moved).toEqual(toSun);
    await expect(visibleSwitch(page)).toHaveAttribute('aria-pressed', 'true');
    await visibleSwitch(page).click();
    await expect.poll(moved).toEqual(['moon-bite', 'moon-disc', 'moon-rays', ...toSun]);
  });

  test('its moon opens into a sun as the lights come on, and closes again', async ({ page }) => {
    await page.goto('/about');
    await waitForHydration(page);
    expect(await icon(page)).toMatchObject({ bitten: true, small: false, rays: '0', off: 0 });
    await visibleSwitch(page).click();
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    await expect(visibleSwitch(page)).toHaveAttribute('aria-pressed', 'true');
    // Every ray stands the same way off, around a disc in the middle of the button.
    await expect
      .poll(() => icon(page))
      .toEqual({ bitten: false, small: true, rays: '1', reach: [8, 8], off: 0 });
    await visibleSwitch(page).press('Enter');
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await expect.poll(() => icon(page)).toMatchObject({ bitten: true, small: false, rays: '0' });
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

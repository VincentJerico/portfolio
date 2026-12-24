import { expect, test as base, type Page } from '../helpers/test';
import { focusEntirelyObscured } from '../helpers/a11y';
import { contrastsBehind, luminances, type Reading } from '../helpers/contrast';
import { waitForHydration } from '../helpers/hydration';
import { tabKey } from '../helpers/keys';
import { roomDraws, roomSettled, roomStill, stopAt, withRoom } from '../helpers/room';
import { startInTheme } from '../helpers/theme';
import { settleTransitions } from '../helpers/transitions';
import { onStage, projectsInOrder } from '../../src/lib/content';
import { placeScreens, poseFor, project, viewFrom, type Stop } from '../../src/lib/room-camera';

// The drawn room behind the home page (C65), opened on software drawing. The page without it is in
// overview.spec.

const shown = projectsInOrder().filter(onStage);
const screens = placeScreens(shown.length);

// Whatever a test does to the room, the page never throws.
const test = base.extend<{ noPageErrors: void }>({
  noPageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await use();
      // A request still being answered when the test is over is not an error of the page.
      await page.unrouteAll({ behavior: 'ignoreErrors' });
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

// Drawing in software is slow, and slower still on a shared machine.
test.beforeEach(() => test.slow());

async function openHome(page: Page) {
  await withRoom(page);
  await page.goto('/');
  await roomSettled(page, 'open');
}

/** Where a point of a screen (-1 to 1 across and up) is drawn while the camera rests at a stop. */
function drawnAt(page: Page, stop: Stop, index: number, across = 0, up = 0) {
  const { width, height } = page.viewportSize()!;
  const view = viewFrom(poseFor(stop, screens, width / height));
  const [x, y] = project(screens[index]!, across, up, view, width, height)!;
  return { x, y };
}

/** How far apart the dark and the light parts of a screen are, 0 to 1. A bare wall is near 0. */
async function spread(page: Page, index: number) {
  const stop: Stop = { kind: 'screen', index };
  const from = drawnAt(page, stop, index, -0.7, 0.7);
  const to = drawnAt(page, stop, index, 0.7, -0.7);
  const png = await page.screenshot({
    clip: { ...from, width: to.x - from.x, height: to.y - from.y },
    scale: 'css',
  });
  const levels = await luminances(page, png);
  const at = (share: number) => levels[Math.floor((levels.length - 1) * share)]!;
  return at(0.99) - at(0.01);
}

/** The opacity of every project's name, line and link, three to a project. */
const wordsOpacity = (page: Page) =>
  page
    .locator('[data-scene-text] > *')
    .evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)));
const onlyWordsOf = (index: number) => shown.flatMap((_, i) => Array(3).fill(i === index ? 1 : 0));
const allWords = shown.flatMap(() => [1, 1, 1]);

/** The flat pictures the page shows where there is no room. */
const picturesOpacity = (page: Page) =>
  page
    .locator('.scene-shot')
    .evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)));
const allPictures = shown.map(() => 1);

/** The texts too faint for their size (WCAG 1.4.3). */
const tooFaint = (where: string, readings: Reading[]) =>
  readings
    .filter(({ fontSize, ratio }) => ratio < (fontSize >= 24 ? 3 : 4.5))
    .map(({ text, fontSize, ratio }) => `${where}: "${text}" (${fontSize}px) ${ratio.toFixed(2)}`);

/** Answers the request for the room's own script. */
async function onRoomScript(page: Page, answer: 'fail' | 'hold') {
  await page.route('**/_next/static/**/*.js', async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (!body.includes('drawArrays')) return route.fulfill({ response, body });
    if (answer === 'fail') return route.abort();
    // Held: it never arrives.
  });
}

test.describe('open', () => {
  test('one canvas behind the page draws every project', async ({ page }) => {
    await openHome(page);
    const canvas = page.locator('canvas');
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toHaveAttribute('aria-hidden', 'true');
    await expect(canvas).toHaveCSS('pointer-events', 'none');
    for (const i of shown.keys()) {
      await stopAt(page, i);
      await roomStill(page);
      // The page's own pictures are out of sight, so what is seen here is drawn.
      await expect.poll(() => picturesOpacity(page)).toEqual(shown.map(() => 0));
      expect(await spread(page, i), shown[i]!.name).toBeGreaterThan(0.1);
    }
    await canvas.evaluate((el) => (el.style.visibility = 'hidden'));
    expect(await spread(page, shown.length - 1)).toBeLessThan(0.02);
  });

  test("each project's words show at its stop and are gone between stops", async ({ page }) => {
    await openHome(page);
    const near = page.locator('[data-near]');
    for (const [i, { name }] of shown.entries()) {
      const scene = await stopAt(page, i);
      await expect(near).toHaveCount(1);
      await expect(scene.getByRole('heading', { name, exact: true })).toBeInViewport({ ratio: 1 });
      await expect(scene.getByRole('link')).toBeInViewport({ ratio: 1 });
      await expect.poll(() => wordsOpacity(page), name).toEqual(onlyWordsOf(i));
      // Half a section on, where the camera is on its way.
      await scene.evaluate((el) =>
        window.scrollBy({ top: el.getBoundingClientRect().height / 2, behavior: 'instant' }),
      );
      await expect(near).toHaveCount(0);
      await expect.poll(() => wordsOpacity(page), `past ${name}`).toEqual(onlyWordsOf(-1));
    }
  });

  test('tabbing to a project brings the camera, its words and a focus ring', async ({
    page,
    browserName,
  }) => {
    await openHome(page);
    await waitForHydration(page);
    const links = page.locator('[data-stop="screen"]').getByRole('link');
    await expect(links).toHaveCount(shown.length);
    // From the page's own start, past the top bar.
    await page.locator('main').focus();
    for (const [i, { name }] of shown.entries()) {
      await page.keyboard.press(tabKey(browserName));
      const link = links.nth(i);
      await expect(link).toBeFocused();
      await expect(page.locator('[data-stop="screen"]').nth(i)).toHaveAttribute('data-near', '', {
        timeout: 15_000,
      });
      await expect.poll(() => wordsOpacity(page), name).toEqual(onlyWordsOf(i));
      await expect(link).toHaveCSS('outline-style', 'solid');
      await expect(link).toHaveCSS('outline-width', '2px');
      await expect(link).toBeInViewport({ ratio: 1 });
      expect(await focusEntirelyObscured(page), name).toBe(false);
    }
  });

  for (const [index, where, across, up] of [
    [0, 'in the middle', 0, 0],
    [1, 'near its lower right corner', 0.8, -0.8],
    [2, 'near its upper left corner', -0.8, 0.8],
  ] as const) {
    test(`clicking the lit screen of ${shown[index]!.name} ${where} opens its page`, async ({
      page,
    }) => {
      await openHome(page);
      await waitForHydration(page);
      await stopAt(page, index);
      await roomStill(page);
      const { x, y } = drawnAt(page, { kind: 'screen', index }, index, across, up);
      await page.mouse.click(x, y);
      await expect(page).toHaveURL(new RegExp(`/projects/${shown[index]!.slug}$`));
      await expect(page.locator('h1')).toHaveText(shown[index]!.name);
    });
  }

  test('clicking a screen further off walks to it', async ({ page }) => {
    await openHome(page);
    await waitForHydration(page);
    await roomStill(page);
    const { x, y } = drawnAt(page, { kind: 'arrive' }, 1);
    await page.mouse.click(x, y);
    await expect(page.locator('[data-stop="screen"]').nth(1)).toHaveAttribute('data-near', '', {
      timeout: 15_000,
    });
    await expect.poll(() => wordsOpacity(page)).toEqual(onlyWordsOf(1));
    await expect(page).toHaveURL(/\/$/);
  });

  test('the End key walks to the email', async ({ page }) => {
    await openHome(page);
    await page.keyboard.press('End');
    await roomStill(page);
    await expect(page.locator('.email')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('[data-near]')).toHaveCount(0);
  });

  test('the light switch turns its lights on', async ({ page }) => {
    await openHome(page);
    await waitForHydration(page);
    await stopAt(page, 0);
    await roomStill(page);
    // A corner of wall that nothing hangs on.
    const { width, height } = page.viewportSize()!;
    const wall = async () => {
      const levels = await luminances(
        page,
        await page.screenshot({
          clip: { x: width * 0.02, y: height * 0.2, width: 40, height: 40 },
        }),
      );
      return levels[Math.floor(levels.length / 2)]!;
    };
    expect(await wall()).toBeLessThan(0.05);
    await page.getByRole('button', { name: 'Lights' }).click();
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    await settleTransitions(page);
    await roomStill(page);
    expect(await wall()).toBeGreaterThan(0.4);
  });

  test('on paper the page has its own pictures and every word', async ({ page }) => {
    await openHome(page);
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('canvas')).toBeHidden();
    await expect.poll(() => picturesOpacity(page)).toEqual(allPictures);
    await expect.poll(() => wordsOpacity(page)).toEqual(allWords);
  });

  test('a picture that never arrives costs only its own screen', async ({ page }) => {
    const missing = 1;
    await page.route(
      (url) => decodeURIComponent(url.href).includes(`/projects/${shown[missing]!.slug}/`),
      (route) => route.abort(),
    );
    await openHome(page);
    const scene = await stopAt(page, missing);
    await expect.poll(() => wordsOpacity(page)).toEqual(onlyWordsOf(missing));
    await expect(scene.getByRole('link')).toBeInViewport({ ratio: 1 });
    await stopAt(page, 0);
    await roomStill(page);
    expect(await spread(page, 0)).toBeGreaterThan(0.1);
  });
});

test.describe('its cost', () => {
  test('nothing is drawn while the page is still', async ({ page }) => {
    await openHome(page);
    await roomStill(page);
    const drawn = await roomDraws(page);
    await page.evaluate(async () => {
      for (let i = 0; i < 60; i++) await new Promise((next) => requestAnimationFrame(next));
    });
    expect(await roomDraws(page)).toBe(drawn);
    await page.evaluate(() => window.scrollBy({ top: 300, behavior: 'instant' }));
    await expect.poll(() => roomDraws(page)).toBeGreaterThan(drawn);
    await roomStill(page);
  });

  test('leaving the page frees it, and coming back opens one again', async ({ page }) => {
    // Pictures on the graphics card: made, and not yet given back.
    await page.addInitScript(() => {
      const held = { textures: 0 };
      Object.assign(window, { __held: held });
      const { createTexture, deleteTexture } = WebGL2RenderingContext.prototype;
      WebGL2RenderingContext.prototype.createTexture = function () {
        held.textures += 1;
        return createTexture.call(this);
      };
      WebGL2RenderingContext.prototype.deleteTexture = function (texture) {
        if (texture) held.textures -= 1;
        deleteTexture.call(this, texture);
      };
    });
    const textures = () =>
      page.evaluate(() => (window as unknown as { __held: { textures: number } }).__held.textures);
    await openHome(page);
    await waitForHydration(page);
    await expect.poll(textures).toBe(shown.length);

    const scene = await stopAt(page, 0);
    await scene.getByRole('link').click();
    await expect(page).toHaveURL(new RegExp(`/projects/${shown[0]!.slug}$`));
    await expect(page.locator('html')).not.toHaveAttribute('data-room');
    await expect(page.locator('canvas')).toHaveCount(0);
    expect(await textures()).toBe(0);
    const drawn = await roomDraws(page);
    await page.evaluate(() => window.scrollBy({ top: 200, behavior: 'instant' }));
    await roomStill(page);
    expect(await roomDraws(page)).toBe(drawn);

    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await roomSettled(page, 'open');
    await expect(page.locator('canvas')).toHaveCount(1);
  });
});

test.describe('closed', () => {
  test('the page works while the room is still loading', async ({ page }) => {
    await onRoomScript(page, 'hold');
    await withRoom(page);
    await page.goto('/');
    await waitForHydration(page, { roomHeld: true });
    await expect(page.locator('html')).not.toHaveAttribute('data-room');
    expect(await wordsOpacity(page)).toEqual(allWords);
    expect(await picturesOpacity(page)).toEqual(allPictures);
    await page.locator('[data-stop="screen"]').first().getByRole('link').click();
    await expect(page).toHaveURL(new RegExp(`/projects/${shown[0]!.slug}$`));
  });

  test('a room whose script fails to load leaves the flat page', async ({ page }) => {
    await onRoomScript(page, 'fail');
    await withRoom(page);
    await page.goto('/');
    await roomSettled(page, 'none');
    expect(await wordsOpacity(page)).toEqual(allWords);
    expect(await picturesOpacity(page)).toEqual(allPictures);
  });

  test('it never opens under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await withRoom(page);
    await page.goto('/');
    await roomSettled(page, 'none');
    expect(await wordsOpacity(page)).toEqual(allWords);
    expect(await picturesOpacity(page)).toEqual(allPictures);
    expect(await roomDraws(page)).toBe(0);
  });

  test('it never opens while the visitor is saving data', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'connection', {
        configurable: true,
        get: () => ({ saveData: true }),
      });
    });
    await withRoom(page);
    await page.goto('/');
    await roomSettled(page, 'none');
    expect(await picturesOpacity(page)).toEqual(allPictures);
    expect(await roomDraws(page)).toBe(0);
  });

  test('it never opens where the processor would have to draw it', async ({ page }) => {
    await withRoom(page, { renderer: 'Google SwiftShader' });
    await page.goto('/');
    await roomSettled(page, 'none');
    expect(await picturesOpacity(page)).toEqual(allPictures);
    expect(await roomDraws(page)).toBe(0);
  });

  // A 1280 by 1024 window zoomed to 400% (WCAG 1.4.10): the words would lie over a lit picture.
  test('it never opens in a window too small for a picture and its words', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 256 });
    await withRoom(page);
    await page.goto('/');
    await roomSettled(page, 'none');
    expect(await wordsOpacity(page)).toEqual(allWords);
    expect(await roomDraws(page)).toBe(0);
  });

  test('asking for less motion closes an open room, and taking it back opens it', async ({
    page,
  }) => {
    await openHome(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await roomSettled(page, 'closed');
    await expect.poll(() => picturesOpacity(page)).toEqual(allPictures);
    await expect.poll(() => wordsOpacity(page)).toEqual(allWords);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await roomSettled(page, 'open');
  });

  const loseContext = (page: Page) =>
    page
      .locator('canvas')
      .evaluate((el) =>
        (el as HTMLCanvasElement)
          .getContext('webgl2')!
          .getExtension('WEBGL_lose_context')!
          .loseContext(),
      );

  test('a lost graphics context falls back to the flat page', async ({ page }) => {
    await openHome(page);
    await waitForHydration(page);
    await loseContext(page);
    await roomSettled(page, 'closed');
    await expect(page.locator('canvas')).toHaveCSS('opacity', '0');
    await expect.poll(() => picturesOpacity(page)).toEqual(allPictures);
    await expect.poll(() => wordsOpacity(page)).toEqual(allWords);
    await page.locator('[data-stop="screen"]').first().getByRole('link').click();
    await expect(page).toHaveURL(new RegExp(`/projects/${shown[0]!.slug}$`));
  });

  test('a lost graphics context keeps the project being read on screen', async ({ page }) => {
    await openHome(page);
    const scene = await stopAt(page, 3);
    await loseContext(page);
    await roomSettled(page, 'closed');
    await expect(scene.getByRole('heading')).toBeInViewport({ ratio: 1 });
  });
});

// axe cannot judge text over a canvas, so it is measured from the pixels at every stop.
test.describe('text over the room can be read', () => {
  for (const theme of ['dark', 'light'] as const) {
    for (const [width, height] of [
      [1280, 800],
      [768, 1024],
      [390, 844],
      [844, 390],
    ] as const) {
      test(`in the ${theme} theme at ${width} by ${height}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await startInTheme(page, theme);
        await openHome(page);
        await waitForHydration(page);

        const faint: string[] = [];
        const read = async (where: string, selector: string) => {
          const texts = page.locator(selector).filter({ visible: true });
          faint.push(...tooFaint(where, await contrastsBehind(page, texts)));
        };
        const topBar = '[data-site-header] .shell :is(a, button)';

        await roomStill(page);
        await read('arriving', 'h1, .hero-line');
        await read('arriving', topBar);
        for (const [i, { name }] of shown.entries()) {
          const scene = await stopAt(page, i);
          await roomStill(page);
          await expect.poll(() => wordsOpacity(page), name).toEqual(onlyWordsOf(i));
          await expect(scene).toHaveAttribute('data-near', '');
          await read(name, '[data-near] [data-scene-text] > *');
          await read(name, topBar);
        }
        await page.evaluate(() =>
          window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }),
        );
        await roomStill(page);
        await read('the end', '.email');
        await read('the end', topBar);
        expect(faint).toEqual([]);
      });
    }
  }

  // On a tall window the words wait under their picture while it grows and moves off, and never end up
  // on it. A white picture and a coloured one are enough.
  for (const theme of ['dark', 'light'] as const) {
    test(`while a picture moves off in the ${theme} theme`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await startInTheme(page, theme);
      await openHome(page);
      await waitForHydration(page);
      const faint: string[] = [];
      for (const i of [0, 1]) {
        const scene = await stopAt(page, i);
        await page.evaluate(() =>
          window.scrollBy({ top: window.innerHeight * 0.25, behavior: 'instant' }),
        );
        await roomStill(page);
        await expect(scene).toHaveAttribute('data-near', '');
        await expect.poll(() => wordsOpacity(page)).toEqual(onlyWordsOf(i));
        const words = page.locator('[data-near] [data-scene-text] > *');
        faint.push(...tooFaint(shown[i]!.name, await contrastsBehind(page, words)));
      }
      expect(faint).toEqual([]);
    });
  }
});

import { waitForHydration } from '../helpers/hydration';
import { roomSettled, withoutRoom } from '../helpers/room';
import { expect, test, type Page } from '../helpers/test';

// Every motion ends at the page as it is laid out, so wherever motion can't or shouldn't run, that page
// is simply there: in a browser without scroll-driven animations, with reduced motion, on paper, and
// before or without JavaScript.

const ROUTES = [
  '/',
  '/projects',
  '/projects/accessibility-testing',
  '/projects/roll-a-restaurant',
  '/work',
  '/skills',
  '/about',
  '/contact',
  '/resume',
];

// Parts whose resting look is a transform or a hidden half, motion or not: home's still view and its
// name, the drawn room, the portrait's two faces, the icon that waits behind another, and the project
// filter until its script can answer it.
const RESTING =
  '.stage, .stage *, .hero-text, .room-view, .portrait-card *, .icon-swap *, .invisible, .invisible *';

interface Astray {
  /** Not to be seen at all, or only faintly. */
  hidden: string[];
  /** Not where the layout puts it, or not in its final colour. */
  displaced: string[];
}

/** What in the page is not standing, lit, in its place, apart from parts that rest that way. */
const astray = (page: Page, also = ':not(*)'): Promise<Astray> =>
  page.evaluate((resting) => {
    const found: Astray = { hidden: [], displaced: [] };
    const still = (transform: string) =>
      transform === 'none' || new DOMMatrix(transform).isIdentity;
    const zero = (translate: string) => /^(none|0px( 0px)*)$/.test(translate);
    for (const el of document.querySelectorAll<HTMLElement>('main, main *')) {
      if (el.matches(resting) || el.getClientRects().length === 0) continue;
      const style = getComputedStyle(el);
      const name = `${el.tagName.toLowerCase()}.${el.getAttribute('class')?.split(' ')[0] ?? ''}`;
      if (Number(style.opacity) < 1 || style.visibility !== 'visible') found.hidden.push(name);
      if (el.matches('.screen') && Number(getComputedStyle(el, '::after').opacity) > 0)
        found.hidden.push(`${name} in the dark`);
      if (!still(style.transform) || !zero(style.translate) || !/^(none|0deg)$/.test(style.rotate))
        found.displaced.push(name);
      if (el.matches('.area') && style.color !== getComputedStyle(el.parentElement!).color)
        found.displaced.push(`${name} unlit`);
    }
    return { hidden: [...new Set(found.hidden)], displaced: [...new Set(found.displaced)] };
  }, `${RESTING}, ${also}`);

const clean: Astray = { hidden: [], displaced: [] };

/** Opens a page and waits until home, if it is home, has taken its final height. */
async function open(page: Page, route: string) {
  await page.goto(route);
  await waitForHydration(page);
  if (route === '/') await roomSettled(page, 'none');
}

test.describe('without scroll-driven animations', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  // Current engines can't switch the feature off, so the stylesheet is served with its
  // `@supports (animation-timeline: view())` blocks made false, which is exactly what a browser
  // without it does with them.
  let blocks: number;

  test.beforeEach(async ({ page }) => {
    blocks = 0;
    await withoutRoom(page);
    await page.route(/\.css(\?|$)/, async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace(
        /@supports\s*\(\s*animation-timeline\s*:\s*view\(\s*\)\s*\)/g,
        () => {
          blocks += 1;
          return '@supports (animation-timeline: no-such-timeline)';
        },
      );
      await route.fulfill({ response, body });
    });
  });

  test('the scroll-driven rules really are off', async ({ page }) => {
    await page.goto('/projects');
    expect(blocks).toBeGreaterThan(0);
    const scrolled = await page.evaluate(
      () => document.getAnimations().filter((a) => a.timeline !== document.timeline).length,
    );
    expect(scrolled).toBe(0);
  });

  for (const route of ROUTES) {
    test(`everything on ${route} stands in its place`, async ({ page }) => {
      await open(page, route);
      // The titles still arrive, on the clock; the small pictures in a list wait at an angle and turn to
      // the pointer.
      await expect.poll(() => astray(page, '.row-shot .screen')).toEqual(clean);
    });
  }
});

test.describe('with reduced motion', () => {
  test.beforeEach(async ({ page }) => {
    await withoutRoom(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  for (const route of ROUTES) {
    test(`nothing on ${route} moves`, async ({ page }) => {
      await open(page, route);
      const moving = await page.evaluate(() =>
        document
          .getAnimations()
          .filter(
            (a) =>
              a.timeline !== document.timeline ||
              Number(a.effect!.getComputedTiming().endTime) > 20,
          )
          .map((a) => (a as CSSAnimation).animationName ?? 'a script'),
      );
      expect(moving).toEqual([]);
      // The project filter takes a frame to show once its script is ready.
      await expect.poll(() => astray(page)).toEqual(clean);
    });
  }
});

test.describe('on paper', () => {
  test.beforeEach(async ({ page }) => {
    await withoutRoom(page);
    await page.emulateMedia({ media: 'print' });
  });

  for (const route of ROUTES) {
    test(`everything on ${route} stands in its place`, async ({ page }) => {
      await open(page, route);
      await expect.poll(() => astray(page)).toEqual(clean);
    });
  }
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  for (const route of ROUTES) {
    test(`nothing on ${route} waits for a script to show it`, async ({ page }) => {
      await page.goto(route);
      const { hidden } = await astray(page);
      // A picture lights up as it scrolls in, script or not.
      expect(hidden.filter((name) => !name.endsWith('in the dark'))).toEqual([]);
    });
  }
});

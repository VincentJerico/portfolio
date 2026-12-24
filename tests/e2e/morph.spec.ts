import { onStage, projectsInOrder } from '../../src/lib/content';
import { waitForHydration } from '../helpers/hydration';
import { bringToCentre } from '../helpers/pointer';
import { roomSettled, stopAt, withoutRoom, withRoom } from '../helpers/room';
import { expect, test, type Locator, type Page } from '../helpers/test';
import { startInTheme } from '../helpers/theme';
import { settleTransitions } from '../helpers/transitions';

// The view transitions (C65): the light floods the screen from the switch, a page change takes the lights
// down and brings them up again, a project's picture flies into its page, and an evidence image grows
// into its full view.

interface Part {
  /** What moves, for example "group(project-shot-gercon)". */
  part: string;
  /** The keyframes' name; empty when a script animates it. */
  name: string;
  duration: number;
  delay: number;
  frames: Record<string, string>[];
}

interface Run {
  types: string[];
  parts: Part[];
  /** The top bar's name, its layer, and how much its old copy shows. */
  bar: { name: string; layer: string; old: string };
  /** Whether the page coming in reaches each edge of the screen, and up to the top bar. */
  cover?: { left: boolean; right: boolean; top: boolean; bottom: boolean };
}

interface Recorded extends Window {
  __runs: Run[];
}

/**
 * Notes what every view transition animates, once it is ready. Written out in full (no eval), so
 * production's Content-Security-Policy lets it run.
 */
async function recordTransitions(page: Page) {
  await page.addInitScript(() => {
    const runs: Run[] = [];
    (window as unknown as Recorded).__runs = runs;
    const start = document.startViewTransition?.bind(document);
    if (!start) return;
    document.startViewTransition = ((options: { types?: Iterable<string> } | undefined) => {
      const transition = start(options as never);
      const run: Run = {
        types: [...(options?.types ?? [])],
        parts: [],
        bar: { name: '', layer: '', old: '' },
      };
      runs.push(run);
      const note = async () => {
        await transition.ready;
        // The site starts its own animations when the transition is ready too: let it go first.
        await null;
        const root = document.documentElement;
        const bar = document.querySelector('[data-site-header]')!;
        run.bar = {
          name: getComputedStyle(bar).viewTransitionName,
          layer: getComputedStyle(root, '::view-transition-group(site-header)').zIndex,
          old: getComputedStyle(root, '::view-transition-old(site-header)').opacity,
        };
        const entering = [...document.querySelectorAll('body *')].find((el) =>
          (getComputedStyle(el).viewTransitionClass ?? '').includes('page-enter'),
        );
        if (entering) {
          const box = entering.getBoundingClientRect();
          run.cover = {
            left: box.left <= 0,
            // The page's own edge, not the window's: Linux browsers keep a scrollbar gutter.
            right: box.right >= document.body.getBoundingClientRect().right - 0.5,
            top: box.top <= bar.getBoundingClientRect().bottom,
            bottom: box.bottom >= innerHeight,
          };
        }
        for (const animation of document.getAnimations()) {
          const effect = animation.effect as KeyframeEffect;
          const part = /^::view-transition-(.+\))$/.exec(effect.pseudoElement ?? '')?.[1];
          const { duration, delay } = effect.getComputedTiming();
          if (!part || !duration) continue;
          run.parts.push({
            part,
            name: (animation as CSSAnimation).animationName ?? '',
            duration: Number(duration),
            delay: Number(delay),
            frames: effect.getKeyframes() as unknown as Record<string, string>[],
          });
        }
      };
      note().catch(() => {});
      return transition;
    }) as typeof document.startViewTransition;
  });
}

const recorded = (page: Page) => page.evaluate(() => (window as unknown as Recorded).__runs);

/** The one transition the last click started, once it has been noted. */
async function onlyRun(page: Page): Promise<Run> {
  await expect
    .poll(async () => (await recorded(page)).map((run) => run.parts.length > 0), {
      timeout: 15_000,
    })
    .toEqual([true]);
  return (await recorded(page))[0]!;
}

/** A pointer click: locator.click() may scroll the page first, and these tests watch where things are. */
async function press(page: Page, target: Locator) {
  const box = (await target.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

const topBarLink = (page: Page, name: string) =>
  page
    .locator('[data-site-header] nav[aria-label="Site"]')
    .getByRole('link', { name, exact: true });

const DESKTOP = { viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false };

/** Home drawn as a room, or laid out as a flat page. */
async function openHome(page: Page, room: 'open' | 'none') {
  if (room === 'open') await withRoom(page);
  else await withoutRoom(page);
  await page.goto('/');
  await waitForHydration(page);
  await roomSettled(page, room);
}

test.describe('the light switch', () => {
  test.use(DESKTOP);

  // The one switch that shows at this width; its name and state are cord.spec's to check.
  const cord = (page: Page) => page.locator('[data-site-header] button[aria-pressed]:visible');

  for (const [from, to] of [
    ['dark', 'light'],
    ['light', 'dark'],
  ] as const) {
    test(`a pull floods the whole screen from the knob, ${from} to ${to}`, async ({ page }) => {
      await recordTransitions(page);
      await startInTheme(page, from);
      await page.goto('/about');
      await waitForHydration(page);
      await cord(page).click();
      await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${to}\\b`));
      const run = await onlyRun(page);
      expect(run.types).toEqual(['theme']);
      // One snapshot for the whole screen: the bar and its cord are never left behind in an old copy.
      expect(run.bar.name).toBe('none');
      expect(new Set(run.parts.map(({ part }) => /\((.+)\)/.exec(part)![1]))).toEqual(
        new Set(['root']),
      );
      const flood = run.parts.find(({ part }) => part === 'new(root)')!;
      expect(flood.duration).toBeLessThanOrEqual(800);
      const circle = /^circle\(([\d.]+)px at ([\d.]+)px ([\d.]+)px\)$/;
      const [start, end] = flood.frames.map((frame) => circle.exec(frame.clipPath!)!.map(Number));
      const [, startRadius, x, y] = start!;
      expect(startRadius).toBe(0);
      // The knob hangs at the right end of the bar, and swings a little.
      expect(x).toBeGreaterThan(1280 - 50);
      expect(y).toBeGreaterThan(90);
      expect(y).toBeLessThan(150);
      // It reaches the farthest corner.
      expect(end![1]).toBeGreaterThanOrEqual(Math.hypot(x!, 800 - y!) - 1);
    });
  }

  test('it floods the room on home too, which stays open', async ({ page }) => {
    test.slow();
    await recordTransitions(page);
    await openHome(page, 'open');
    await cord(page).click();
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    const run = await onlyRun(page);
    expect(run.types).toEqual(['theme']);
    expect(run.parts.map(({ part }) => part)).toContain('new(root)');
    await settleTransitions(page);
    await expect(page.locator('html')).toHaveAttribute('data-room', 'open');
  });

  test('under reduced motion the light changes with no transition', async ({ page }) => {
    await recordTransitions(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/about');
    await waitForHydration(page);
    await cord(page).click();
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    expect(await recorded(page)).toEqual([]);
  });
});

test.describe('a page change', () => {
  test.use(DESKTOP);

  test('takes the lights down on one page and up on the next, within a second', async ({
    page,
  }) => {
    await recordTransitions(page);
    await openHome(page, 'none');
    await press(page, topBarLink(page, 'About'));
    await expect(page).toHaveURL(/\/about$/);
    const { parts } = await onlyRun(page);
    const lights = parts.filter(({ name }) => name.startsWith('lights-'));
    expect(lights.map(({ part, name }) => `${part.split('(')[0]} ${name}`).sort()).toEqual([
      'new lights-up',
      'old lights-down',
    ]);
    for (const { name, duration, delay } of lights) {
      expect(duration + delay, name).toBeLessThanOrEqual(1000);
    }
  });

  test('under reduced motion simply shows the next page', async ({ page }) => {
    await recordTransitions(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openHome(page, 'none');
    await press(page, topBarLink(page, 'About'));
    await expect(page).toHaveURL(/\/about$/);
    await expect(page.locator('main h1')).toHaveAccessibleName('About');
    expect((await recorded(page)).flatMap(({ parts }) => parts)).toEqual([]);
  });

  // Recorded frame by frame (Vincent, 2026-11-22), the old page once showed around the new one, and the
  // cord showed twice. The new page must reach every edge, under one top bar that never fades.
  const openFlat = async (page: Page, path: string) => {
    await withoutRoom(page);
    await page.goto(path);
    await waitForHydration(page);
  };
  const about = (page: Page) => topBarLink(page, 'About');
  const contact = (page: Page) => topBarLink(page, 'Contact');
  const name = (page: Page) => page.locator('[data-site-header] a[href="/"]').first();
  for (const { from, to, path, enter, link } of [
    {
      from: 'home',
      to: 'About',
      path: /\/about$/,
      enter: (page: Page) => openHome(page, 'none'),
      link: about,
    },
    {
      from: 'home with the room open',
      to: 'About',
      path: /\/about$/,
      enter: (page: Page) => openHome(page, 'open'),
      link: about,
    },
    {
      from: '/projects',
      to: 'Contact',
      path: /\/contact$/,
      enter: (page: Page) => openFlat(page, '/projects'),
      link: contact,
    },
    {
      from: '/about',
      to: 'home',
      path: /\/$/,
      enter: (page: Page) => openFlat(page, '/about'),
      link: name,
    },
  ]) {
    test(`covers the whole screen under one steady top bar (${from} to ${to})`, async ({
      page,
    }) => {
      test.slow(from.includes('room'), 'the room takes a while to draw in software');
      await recordTransitions(page);
      await enter(page);
      await press(page, link(page));
      await expect(page).toHaveURL(path);
      const run = await onlyRun(page);
      expect(run.cover).toEqual({ left: true, right: true, top: true, bottom: true });
      expect(run.bar).toEqual({ name: 'site-header', layer: '1', old: '0' });
      expect(run.parts.filter(({ part }) => /^(old|new)\(site-header\)/.test(part))).toEqual([]);
    });
  }
});

const ordered = projectsInOrder();
const shown = ordered.filter(onStage);
const listed = ordered.filter((project) => !onStage(project));
/** The one project without a picture. */
const plain = ordered.find((project) => !project.cover)!;
const beforePlain = ordered[ordered.indexOf(plain) - 1]!;
const afterPlain = ordered[(ordered.indexOf(plain) + 1) % ordered.length]!;

/** Every kind of link that opens a project: where it is, and the part of the page it belongs to. */
const DOORS = [
  { door: 'a screen on home', path: '/', slug: shown[1]!.slug, item: '.scene' },
  { door: 'a row on home', path: '/', slug: listed[1]!.slug, item: '.row' },
  { door: 'a card on /projects', path: '/projects', slug: ordered[4]!.slug, item: '.card' },
  {
    door: 'Next project',
    path: `/projects/${ordered[0]!.slug}`,
    slug: ordered[1]!.slug,
    item: '.next',
  },
] as const;

/** Opens the page with the door, with the project in the middle of the screen. */
async function standBefore(
  page: Page,
  { path, slug, item }: { path: string; slug: string; item: string },
) {
  if (path === '/') await openHome(page, 'none');
  else {
    await page.goto(path);
    await waitForHydration(page);
  }
  const part = page.locator(`main ${item}`).filter({
    has: page.locator(`a[href="/projects/${slug}"]`),
  });
  await expect(part).toHaveCount(1);
  await bringToCentre(part);
  return { part, link: part.getByRole('link') };
}

/** The projects whose pictures a transition moves, fades or lifts out of the page. */
const pictures = (run: Run) => [
  ...new Set(
    run.parts.flatMap(({ part }) => /\((?:project|next)-shot-(.+)\)$/.exec(part)?.[1] ?? []),
  ),
];

/** The new page is the project's own, with nothing of the flight left on it. */
async function expectLanded(page: Page, slug: string) {
  const project = ordered.find((p) => p.slug === slug)!;
  await expect(page).toHaveURL(new RegExp(`/projects/${slug}$`));
  await expect(page.locator('main h1')).toHaveAccessibleName(project.name);
  await settleTransitions(page);
  await expect(page.locator('[style*="view-transition-name"]')).toHaveCount(0);
}

test.describe("a project's picture flies into its page", () => {
  /** Checks the flight itself: from the picture that was pressed to its place on the page. */
  async function expectFlight(page: Page, slug: string, from: { width: number; height: number }) {
    await expectLanded(page, slug);
    const run = await onlyRun(page);
    // An old and a new copy: the same picture on both pages, not one fading in alone.
    const copies = run.parts.filter(({ part }) => part.endsWith(`-shot-${slug})`));
    expect(new Set(copies.map(({ part }) => part.split('(')[0]))).toEqual(
      new Set(['group', 'old', 'new']),
    );
    const flight = copies.find(({ part }) => part.startsWith('group'))!;
    expect(flight.duration).toBeLessThanOrEqual(800);
    const landed = (await page.locator('.report-shot .screen').boundingBox())!;
    // A picture that keeps its size on the way (cards on a phone) has none in its frames.
    const [start, end] = [flight.frames[0]!, flight.frames.at(-1)!].map((frame) => ({
      width: parseFloat(frame.width ?? `${landed.width}`),
      height: parseFloat(frame.height ?? `${landed.height}`),
    }));
    expect(Math.abs(start!.width - from.width)).toBeLessThanOrEqual(2);
    expect(Math.abs(start!.height - from.height)).toBeLessThanOrEqual(2);
    expect(Math.abs(end!.width - landed.width)).toBeLessThanOrEqual(2);
    expect(Math.abs(end!.height - landed.height)).toBeLessThanOrEqual(2);
    // It moved, rather than fading in where it lands.
    expect(flight.frames[0]!.transform).not.toBe(flight.frames.at(-1)!.transform);
  }

  /** Its size in the layout: rows turn their small screens, which bends the box on screen. */
  const sizeOf = (screen: Locator) =>
    screen.evaluate((el: HTMLElement) => ({ width: el.offsetWidth, height: el.offsetHeight }));

  for (const door of DOORS) {
    test(`from ${door.door}`, async ({ page }) => {
      await recordTransitions(page);
      const { part, link } = await standBefore(page, door);
      const from = await sizeOf(part.locator('.screen'));
      await press(page, link);
      await expectFlight(page, door.slug, from);
      expect(pictures(await onlyRun(page))).toContain(door.slug);
    });
  }

  test('from a screen in the open room', async ({ page }) => {
    test.slow();
    await recordTransitions(page);
    await openHome(page, 'open');
    const scene = await stopAt(page, 1);
    const from = await sizeOf(scene.locator('.screen'));
    await press(page, scene.getByRole('link'));
    await expectFlight(page, shown[1]!.slug, from);
    expect(pictures(await onlyRun(page))).toContain(shown[1]!.slug);
  });

  // The project after the one opened has its picture on both pages too. It must not come loose from the
  // page being left and hover over the one in flight.
  for (const door of [
    { path: '/projects', slug: ordered[1]!.slug, item: '.card' },
    { path: '/', slug: listed[0]!.slug, item: '.row' },
  ]) {
    test(`no other picture comes loose on ${door.path}`, async ({ page }) => {
      await recordTransitions(page);
      const { link } = await standBefore(page, door);
      const next = ordered[ordered.findIndex(({ slug }) => slug === door.slug) + 1]!;
      await expect(
        page.locator(`main ${door.item}`).filter({
          has: page.locator(`a[href="/projects/${next.slug}"]`),
        }),
      ).toBeInViewport();
      await press(page, link);
      await expectLanded(page, door.slug);
      expect(pictures(await onlyRun(page))).toEqual([door.slug]);
    });
  }

  test('under reduced motion the page opens with no flight', async ({ page }) => {
    await recordTransitions(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { link } = await standBefore(page, DOORS[2]);
    await press(page, link);
    await expectLanded(page, DOORS[2].slug);
    expect((await recorded(page)).flatMap(({ parts }) => parts)).toEqual([]);
  });
});

test.describe('a project without a picture', () => {
  for (const door of [
    { door: 'a row on home', path: '/', item: '.row' },
    { door: 'a card on /projects', path: '/projects', item: '.card' },
    { door: 'Next project', path: `/projects/${beforePlain.slug}`, item: '.next' },
  ]) {
    test(`opens with the lights alone, from ${door.door}`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await recordTransitions(page);
      const { link } = await standBefore(page, { ...door, slug: plain.slug });
      await press(page, link);
      await expectLanded(page, plain.slug);
      const run = await onlyRun(page);
      expect(pictures(run)).toEqual([]);
      expect(run.parts.map(({ name }) => name)).toEqual(
        expect.arrayContaining(['lights-down', 'lights-up']),
      );
      expect(errors).toEqual([]);
    });
  }

  test('leads on to the next one, whose picture flies again', async ({ page }) => {
    await recordTransitions(page);
    const { link } = await standBefore(page, {
      path: `/projects/${plain.slug}`,
      slug: afterPlain.slug,
      item: '.next',
    });
    await press(page, link);
    await expectLanded(page, afterPlain.slug);
    expect(pictures(await onlyRun(page))).toEqual([afterPlain.slug]);
  });
});

// Back swaps the pages at once, with no flight: React applies the browser's own Back without a transition.
// What counts is where it puts the reader.
test.describe('Back from a project', () => {
  /** Goes back, and checks the project stands where it was when it was pressed. */
  async function expectReturn(
    page: Page,
    part: Locator,
    { path, before, room }: { path: string; before: number; room?: 'open' | 'none' },
  ) {
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    // Home takes its final height once it knows whether it has a room.
    if (room) await roomSettled(page, room);
    await settleTransitions(page);
    await expect(page.locator('[style*="view-transition-name"]')).toHaveCount(0);
    await expect
      .poll(async () => Math.abs((await part.boundingBox())!.y - before))
      .toBeLessThanOrEqual(2);
  }

  for (const door of DOORS) {
    test(`returns to ${door.door}, its picture in place`, async ({ page }) => {
      const { part, link } = await standBefore(page, door);
      const before = (await part.boundingBox())!.y;
      await press(page, link);
      await expectLanded(page, door.slug);
      await expectReturn(page, part, {
        path: door.path,
        before,
        ...(door.path === '/' ? { room: 'none' } : {}),
      });
      await expect(part.locator('.screen img')).toBeVisible();
    });
  }

  test('returns to the same screen in the room', async ({ page }) => {
    test.slow();
    await openHome(page, 'open');
    const scene = await stopAt(page, 1);
    const before = (await scene.boundingBox())!.y;
    await press(page, scene.getByRole('link'));
    await expectLanded(page, shown[1]!.slug);
    await expectReturn(page, scene, { path: '/', before, room: 'open' });
    await expect(scene.locator('.screen img')).toBeVisible();
    await expect(scene).toHaveAttribute('data-near', '', { timeout: 15_000 });
  });

  test('during the flight leaves a page that still answers', async ({ page }) => {
    const door = DOORS[2];
    const { part, link } = await standBefore(page, door);
    await press(page, link);
    await expect(page).toHaveURL(new RegExp(`/projects/${door.slug}$`));
    await page.goBack();
    await expect(page).toHaveURL(/\/projects$/);
    await settleTransitions(page);
    await expect(page.locator('main h1')).toHaveAccessibleName('Projects');
    await expect(part.locator('.screen img')).toBeVisible();
    await press(page, link);
    await expectLanded(page, door.slug);
  });
});

test.describe('an evidence image', () => {
  test.use(DESKTOP);

  test('grows into its full view and shrinks back', async ({ page }) => {
    await recordTransitions(page);
    await page.goto('/projects/accessibility-testing');
    await waitForHydration(page);
    const thumb = page.getByRole('button', { name: /^Enlarge image/ }).first();
    await thumb.click();
    // CI's WebKit draws the snapshots in software and can take several seconds to open it.
    await expect(page.getByRole('dialog', { name: /^Evidence/ })).toBeVisible({ timeout: 15_000 });
    await settleTransitions(page); // the page takes no clicks while it grows
    await page.getByRole('button', { name: 'Close image' }).click();
    await expect(page.getByRole('dialog', { name: /^Evidence/ })).toBeHidden();
    await expect(thumb).toBeFocused();
    const types = (await recorded(page)).map((run) => run.types);
    expect(types).toEqual([['dialog-morph'], ['dialog-morph']]);
  });
});

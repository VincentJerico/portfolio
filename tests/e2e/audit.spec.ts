import { expect, test, type Page } from '../helpers/test';
import { roomSettled, withoutRoom, withRoom } from '../helpers/room';
import { profile } from '../../src/content';
import { projectsInOrder } from '../../src/lib/content';

// Fixes from the 2026-11-10 audit of the live site.
test.describe('audit fixes', () => {
  test('a report lists each tool once, as a static wrapping list', async ({ page }) => {
    const project = projectsInOrder().find((p) => p.slug === 'security-testing')!;
    await page.goto(`/projects/${project.slug}`);
    const tools = page.getByRole('list', { name: `${project.name} tools` });
    await expect(tools.getByRole('listitem')).toHaveText(project.stack);
    await expect(page.locator('[data-marquee]')).toHaveCount(0);
    for (const tool of project.stack) {
      await expect(page.locator('main').getByText(tool, { exact: true })).toHaveCount(1);
    }
  });

  // Home is the projects, so the introduction stands on /about; nothing says it twice.
  test('the intro is on /about only', async ({ page }) => {
    await page.goto('/about');
    await expect(page.locator('main').getByText(profile.intro, { exact: true })).toHaveCount(1);
    for (const path of ['/', '/projects', '/work']) {
      await page.goto(path);
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.locator('main')).not.toContainText(profile.intro);
    }
  });

  test('the homepage has no fake terminal window', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-runner-hero]')).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText('npx playwright test');
  });

  test('the homepage has no rotating word box', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-flip-card]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Next area' })).toHaveCount(0);
  });
});

// An endless animation on a property the compositor cannot run (box-shadow, colour, size) repaints on
// the main thread every frame for as long as the page is open, and shows up as blocking time.
test.describe('endless animations', () => {
  const COMPOSITED = new Set([
    'transform',
    'translate',
    'scale',
    'rotate',
    'opacity',
    'offset',
    'easing',
    'composite',
    'computedOffset',
  ]);

  const offenders = (page: Page) =>
    page.evaluate(
      (allowed) => {
        const ok = new Set(allowed);
        return document
          .getAnimations()
          .filter((a) => a.effect?.getTiming().iterations === Infinity)
          .flatMap((a) => {
            const effect = a.effect as KeyframeEffect;
            const name = (a as CSSAnimation).animationName ?? 'animation';
            const onSvg = effect.target instanceof SVGElement ? [`${name}: on an SVG element`] : [];
            return [
              ...onSvg,
              ...effect
                .getKeyframes()
                .flatMap((frame) => Object.keys(frame))
                .filter((key) => !ok.has(key))
                .map((key) => `${name}: ${key}`),
            ];
          });
      },
      [...COMPOSITED],
    );

  // An SVG element's animations never reach the compositor either, whatever they animate: a
  // breathing status icon cost the overview about 70 ms of main-thread work on load until its
  // animation moved to the box around it.
  for (const route of [
    '/',
    '/projects',
    '/about',
    '/skills',
    '/work',
    '/contact',
    '/projects/accessibility-testing',
  ]) {
    test(`on ${route} they animate only compositor properties on boxes`, async ({ page }) => {
      await withoutRoom(page);
      await page.goto(route);
      expect(await offenders(page)).toEqual([]);
    });
  }

  // The room draws only when something moves; its own test counts the frames (room.spec).
  test('with the room open they animate only compositor properties on boxes', async ({ page }) => {
    test.slow();
    await withRoom(page);
    await page.goto('/');
    await roomSettled(page, 'open');
    expect(await offenders(page)).toEqual([]);
  });
});

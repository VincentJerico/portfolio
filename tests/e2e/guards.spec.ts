import { expect, test, type Page } from '../helpers/test';
import { projectsInOrder } from '../../src/lib/content';
import { navItems } from '../../src/lib/nav-items';
import { focusEntirelyObscured } from '../helpers/a11y';
import { waitForHydration } from '../helpers/hydration';
import { tabKey } from '../helpers/keys';
import { roomSettled, withoutRoom, withRoom } from '../helpers/room';

test.use({ viewport: { width: 1280, height: 900 } });

for (const path of ['/projects', '/contact']) {
  test(`every input on ${path} has a visible label, never a placeholder alone (F-6)`, async ({
    page,
  }) => {
    await page.goto(path);
    await waitForHydration(page);
    const inputs = page.locator('main').locator('input:not([type="hidden"]), textarea, select');
    await expect(inputs.first()).toBeVisible();
    const unlabelled = await inputs.evaluateAll((els) =>
      els
        .filter(
          (el) => (el as HTMLElement).checkVisibility() && !el.closest('[aria-hidden="true"]'),
        )
        .filter((el) => {
          const labels = (el as HTMLInputElement).labels;
          return (
            !labels ||
            ![...labels].some((label) => label.checkVisibility() && label.textContent?.trim())
          );
        })
        .map((el) => el.outerHTML.slice(0, 80)),
    );
    expect(unlabelled).toEqual([]);
  });
}

test('controls activate with Enter and Space (F-1)', async ({ page }) => {
  await page.goto('/projects');
  await waitForHydration(page);
  const apps = page.getByRole('button', { name: 'Apps', exact: true });
  await apps.focus();
  await page.keyboard.press('Space');
  await expect(apps).toHaveAttribute('aria-pressed', 'true');
  const all = page.getByRole('button', { name: 'All', exact: true });
  await all.focus();
  await page.keyboard.press('Enter');
  await expect(all).toHaveAttribute('aria-pressed', 'true');

  const toggle = page.locator('[data-site-header]').getByRole('button', { name: 'Lights' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.focus();
  await page.keyboard.press('Space');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
});

test('reduced motion turns transitions off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/projects');
  const slow = await page.locator('body *').evaluateAll((els) =>
    els.flatMap((el) => {
      const { transitionDuration, animationDuration, animationTimeline } = getComputedStyle(el);
      const longest = Math.max(
        ...`${transitionDuration}, ${animationDuration}`.split(', ').map((v) => parseFloat(v) || 0),
      );
      const scrolled = animationTimeline !== undefined && animationTimeline !== 'auto';
      return longest > 0.02 || scrolled ? [el.outerHTML.slice(0, 80)] : [];
    }),
  );
  expect(slow).toEqual([]);
});

/** Tabs on from here, and lists each stop that is off screen, covered or not drawn (SC 2.4.11, 2.4.7). */
async function hiddenStops(page: Page, browserName: string, stops: number) {
  const hidden: string[] = [];
  for (let i = 1; i <= stops; i++) {
    await page.keyboard.press(tabKey(browserName));
    if (await focusEntirelyObscured(page)) hidden.push(`Tab ${i} is covered`);
    // Home's words are drawn only while their screen is near or focus is inside them.
    await expect
      .poll(
        () => page.evaluate(() => document.activeElement!.checkVisibility({ checkOpacity: true })),
        { message: `Tab ${i} is drawn` },
      )
      .toBe(true);
  }
  return hidden;
}

for (const route of ['/', '/about', '/projects', '/projects/accessibility-testing']) {
  test(`focus is never entirely obscured while tabbing ${route} (F-7)`, async ({
    page,
    browserName,
  }) => {
    test.slow(); // 50 stops
    await withoutRoom(page);
    await page.goto(route);
    await waitForHydration(page);
    expect(await hiddenStops(page, browserName, 50)).toEqual([]);
  });
}

test.describe('with the room open', () => {
  // Drawn in software here: more pixels only cost time.
  test.use({ viewport: { width: 1024, height: 700 }, deviceScaleFactor: 1 });

  test('focus is never entirely obscured while tabbing /', async ({ page, browserName }) => {
    test.slow();
    await withRoom(page);
    await page.goto('/');
    await waitForHydration(page);
    await roomSettled(page, 'open');
    expect(await hiddenStops(page, browserName, 40)).toEqual([]);
  });
});

// Links are checked over HTTP from the prerendered HTML: rendering 20 pages in a browser adds nothing
// to "does this link resolve" and outran the test timeout on CI WebKit.
test('every page is linked from home, and every internal link resolves', async ({
  request,
  baseURL,
}) => {
  const origin = new URL(baseURL!).origin;
  const seen = new Set<string>(['/']);
  const queue = ['/'];
  const broken: string[] = [];
  while (queue.length) {
    const html = await (await request.get(queue.shift()!)).text();
    const hrefs = [...html.matchAll(/<a\s[^>]*?href="([^"]*)"/g)]
      .map((m) => new URL(m[1]!.replaceAll('&amp;', '&'), origin))
      .filter((u) => u.origin === origin)
      .map((u) => u.pathname);
    for (const href of hrefs.filter((h) => !seen.has(h))) {
      seen.add(href);
      const response = await request.get(href);
      const isPage = (response.headers()['content-type'] ?? '').includes('text/html');
      broken.push(...(response.status() >= 400 ? [`${response.status()} ${href}`] : []));
      queue.push(...(response.status() < 400 && isPage ? [href] : []));
    }
  }
  expect(broken).toEqual([]);
  const pages = [
    ...navItems().map((item) => item.href),
    ...projectsInOrder().map((project) => `/projects/${project.slug}`),
  ];
  expect(pages.filter((path) => !seen.has(path))).toEqual([]);
  // The withdrawn case studies redirect, but nothing on the site may still point at them.
  expect([...seen].filter((path) => path.startsWith('/work/'))).toEqual([]);
});

test('page changes run a view transition, in-page filter updates do not (P5)', async ({ page }) => {
  await page.addInitScript(() => {
    const original = document.startViewTransition?.bind(document);
    (window as unknown as { __vt: number }).__vt = 0;
    if (original) {
      document.startViewTransition = ((arg: Parameters<typeof original>[0]) => {
        (window as unknown as { __vt: number }).__vt += 1;
        return original(arg);
      }) as typeof document.startViewTransition;
    }
  });
  await page.goto('/projects');
  await waitForHydration(page);
  await page.getByRole('button', { name: 'Testing', exact: true }).click();
  await expect(page).toHaveURL(/category=testing/);
  expect(await page.evaluate(() => (window as unknown as { __vt: number }).__vt)).toBe(0);
  await page
    .locator('[data-site-header]')
    .getByRole('link', { name: 'About', exact: true })
    .click();
  await expect(page).toHaveURL(/\/about$/);
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __vt: number }).__vt))
    .toBeGreaterThan(0);
});

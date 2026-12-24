import { expect, test, type Page } from '../helpers/test';
import { visibleNotes } from '../../src/content/notes';
import { projectCategories, projectsInOrder } from '../../src/lib/content';
import { navItems } from '../../src/lib/nav-items';
import { waitForHydration } from '../helpers/hydration';
import { roomSettled, withoutRoom, withRoom } from '../helpers/room';

// Everything that leads somewhere can be reached and hit, at every size.

const PAGES = [
  ...navItems().map((item) => item.href),
  ...projectsInOrder().map((project) => `/projects/${project.slug}`),
  ...visibleNotes().map((note) => `/notes/${note.slug}`),
  '/this-page-does-not-exist',
];

/**
 * Links, buttons, folds and fields whose clickable area (the element plus any pseudo-element that
 * widens it) is under 24 by 24 px. Links inside a running sentence are exempt, as WCAG 2.5.8 allows.
 */
function smallTargets(page: Page) {
  return page.evaluate(() => {
    const small: string[] = [];
    let checked = 0;
    const scope = 'main, [data-site-header], [data-site-footer]';
    for (const el of document.querySelectorAll<HTMLElement>(
      `:is(${scope}) :is(a[href], button, summary, input, textarea)`,
    )) {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height || el.closest('[aria-hidden="true"], .sr-only')) continue;
      // Words of the paragraph or list item itself, not of a label or note standing beside the link.
      const around = [...el.parentElement!.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent!.trim())
        .join('');
      if (el.parentElement!.matches('p, li') && around.length > 20) continue;
      checked++;
      let { width, height } = rect;
      for (const pseudo of ['::before', '::after']) {
        const style = getComputedStyle(el, pseudo);
        if (style.content === 'none' || style.position !== 'absolute') continue;
        width = Math.max(width, parseFloat(style.width) || 0);
        height = Math.max(height, parseFloat(style.height) || 0);
      }
      if (height < 24 || width < 24) {
        const name = (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30);
        small.push(`${name} (${Math.round(width)}x${Math.round(height)})`);
      }
    }
    return { checked, small };
  });
}

for (const [label, viewport] of [
  ['phone', { width: 375, height: 800 }],
  ['desktop', { width: 1280, height: 800 }],
] as const) {
  test.describe(`targets on ${label}`, () => {
    test.use({ viewport });

    test('every link, button, fold and field is at least 24 by 24 px to hit', async ({ page }) => {
      test.slow(); // every page
      await withoutRoom(page);
      for (const path of PAGES) {
        await page.goto(path);
        await waitForHydration(page); // the project search and its filters show only then
        const { checked, small } = await smallTargets(page);
        expect(checked, path).toBeGreaterThan(5);
        expect(small, path).toEqual([]);
      }
    });

    test.describe('with the room open', () => {
      test.use({ deviceScaleFactor: 1 }); // drawn in software here: more pixels only cost time

      test('so is everything on home', async ({ page }) => {
        await withRoom(page);
        await page.goto('/');
        await roomSettled(page, 'open');
        const { checked, small } = await smallTargets(page);
        expect(checked).toBeGreaterThan(5);
        expect(small).toEqual([]);
      });
    });
  });
}

test.describe('on a wide screen', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test('D8: the top bar links are 44 px targets', async ({ page }) => {
    await page.goto('/about');
    const links = await page.locator('[data-site-header] .nav-link').all();
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      const box = (await link.boundingBox())!;
      expect(box.width, await link.innerText()).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
  });

  test('D16: every button and fold shows the pointer', async ({ page }) => {
    for (const path of ['/projects', '/projects/accessibility-testing', '/contact']) {
      await page.goto(path);
      await waitForHydration(page);
      const cursors = await page
        .locator('button, summary')
        .evaluateAll((els) => [
          ...new Set(
            els.filter((el) => el.checkVisibility()).map((el) => getComputedStyle(el).cursor),
          ),
        ]);
      expect(cursors, path).toEqual(['pointer']);
    }
  });
});

// C65: a project's picture and its words are one target, on a wide window and on a phone.
for (const viewport of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]) {
  test.describe(`at ${viewport.width} px`, () => {
    test.use({ viewport, isMobile: false, hasTouch: false });

    for (const [route, item] of [
      ['/', '.scene-body'],
      ['/', '.row'],
      ['/projects', '.card'],
      ['/projects/accessibility-testing', '.next'],
    ] as const) {
      test(`the picture and the words of ${item} on ${route} open the project`, async ({
        page,
      }) => {
        await withoutRoom(page);
        await page.goto(route);
        await waitForHydration(page);
        const target = page
          .locator(`main ${item}`)
          .filter({ has: page.locator('img') })
          .first();
        const href = await target.getByRole('link').getAttribute('href');
        expect(href).toMatch(/^\/projects\/./);
        const opens = (part: string) =>
          target
            .locator(part)
            .first()
            .evaluate((el) => {
              el.scrollIntoView({ block: 'center', behavior: 'instant' });
              const box = el.getBoundingClientRect();
              return document
                .elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
                ?.closest('a')
                ?.getAttribute('href');
            });
        expect({
          picture: await opens('img'),
          words: await opens(':is(.scene-line, .row-line, .card-line, .next-name)'),
        }).toEqual({ picture: href, words: href });
      });
    }
  });
}

test('each category has an address that opens the projects filtered to it', async ({ page }) => {
  expect(projectCategories().map(({ label }) => label)).toEqual(['Apps', 'Testing', 'Automation']);
  for (const { value, label } of projectCategories()) {
    await page.goto(`/projects?category=${value}`);
    await expect(page.getByRole('button', { name: label, exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.locator('main .cards > li')).toHaveCount(
      projectsInOrder().filter((project) => project.category === value).length,
    );
  }
});

test('every project on the resume links to its report', async ({ page }) => {
  await page.goto('/resume');
  expect(projectsInOrder()).toHaveLength(12);
  for (const project of projectsInOrder()) {
    await expect(
      page.locator('main').getByRole('link', { name: project.name, exact: true }),
    ).toHaveAttribute('href', `/projects/${project.slug}`);
  }
});

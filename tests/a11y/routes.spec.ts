import { expect, test, type Page } from '../helpers/test';
import { navItems } from '../../src/lib/nav-items';
import { projectsInOrder } from '../../src/lib/content';
import { expectNoViolations, expectTheme } from '../helpers/a11y';
import { contrastBehind } from '../helpers/contrast';
import { waitForHydration } from '../helpers/hydration';
import { roomSettled, withoutRoom, withRoom } from '../helpers/room';
import { startInTheme } from '../helpers/theme';
import { settleTransitions } from '../helpers/transitions';

const projects = projectsInOrder();
const ROUTES = [
  ...navItems().map((i) => i.href),
  ...projects.map((p) => `/projects/${p.slug}`),
  '/this-page-does-not-exist',
];
// Pages with parts that open on demand: certificates, gates, findings and project details.
const FOLDED = [
  '/about',
  '/quality',
  ...projects
    .filter((p) => p.findings.length + p.decisions.length + p.tables.length + p.limits.length > 0)
    .map((p) => `/projects/${p.slug}`),
];

for (const theme of ['light', 'dark'] as const) {
  test.describe(`${theme} theme`, () => {
    const visit = async (page: Page, route: string) => {
      await page.goto(route);
      await waitForHydration(page);
      await expectTheme(page, theme);
    };

    test.beforeEach(({ page }) => startInTheme(page, theme));

    for (const route of ROUTES) {
      test(`${route} has no WCAG violations`, async ({ page }, testInfo) => {
        await withoutRoom(page);
        await visit(page, route);
        await expectNoViolations(page, testInfo);
      });
    }

    // axe skips what is folded away.
    for (const route of FOLDED) {
      test(`everything folded on ${route} has no WCAG violations once open`, async ({
        page,
      }, testInfo) => {
        await visit(page, route);
        const folds = page.locator('main details');
        await expect(folds).not.toHaveCount(0);
        await folds.evaluateAll((all: HTMLDetailsElement[]) =>
          all.forEach((el) => (el.open = true)),
        );
        await expectNoViolations(page, testInfo);
      });
    }

    // The words that stand over the drawn room are measured stop by stop in the room's own spec.
    test('home with its room open has no WCAG violations', async ({ page }, testInfo) => {
      test.slow(); // Test browsers draw the room in software.
      await withRoom(page);
      await visit(page, '/');
      await roomSettled(page, 'open');
      await expectNoViolations(page, testInfo, { room: true });
    });

    test('the phone menu has no WCAG violations', async ({ page }, testInfo) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await visit(page, '/about');
      await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await expect(page.getByRole('dialog', { name: 'Site menu' })).toBeVisible();
      await expectNoViolations(page, testInfo, { within: '#site-menu' });
    });

    test('the open list of matching projects has no WCAG violations', async ({
      page,
    }, testInfo) => {
      // Phones have no list: the results themselves narrow below the field.
      await page.setViewportSize({ width: 1280, height: 800 });
      await visit(page, '/projects');
      const search = page.getByRole('combobox', { name: 'Search projects' });
      await search.fill('playwright');
      await search.press('ArrowDown');
      await expect(page.getByRole('option', { selected: true })).toBeVisible();
      // The list lies over the results, so only the search itself can be read.
      await expectNoViolations(page, testInfo, { within: ':has(> #project-search)' });
    });

    test('an open evidence picture has no WCAG violations', async ({ page }, testInfo) => {
      await visit(page, '/projects/accessibility-testing');
      await page
        .getByRole('button', { name: /^Enlarge image/ })
        .first()
        .click();
      await expect(page.getByRole('dialog', { name: /^Evidence/ })).toBeVisible();
      await settleTransitions(page);
      await expectNoViolations(page, testInfo, { within: 'dialog[aria-label^="Evidence"]' });
    });

    test('the back of the portrait card has no WCAG violations', async ({ page }, testInfo) => {
      await visit(page, '/about');
      await page.locator('[data-portrait-card]').click();
      await expect(page.locator('.portrait-back')).toBeVisible();
      await expectNoViolations(page, testInfo, { within: '.portrait-back' });
    });

    // The bar has no colour of its own, only a fade, and the pictures scroll away under it.
    test('the top bar can be read over the pictures that pass under it', async ({ page }) => {
      await visit(page, '/projects');
      const picture = page.locator('.card .screen').first();
      await picture.evaluate((el) => {
        const box = el.getBoundingClientRect();
        window.scrollBy({ top: box.top + box.height / 2, behavior: 'instant' });
      });
      const words = page.locator('[data-site-header] .shell').locator('a:visible, button:visible');
      await expect(words.first()).toBeInViewport();
      for (const word of await words.all()) {
        expect(await contrastBehind(page, word), await word.innerText()).toBeGreaterThanOrEqual(
          4.5,
        );
      }
    });
  });
}

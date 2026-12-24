import { expect, test, type Locator } from '../helpers/test';
import { waitForHydration } from '../helpers/hydration';
import { withoutRoom } from '../helpers/room';

// Spec 2.5: standalone controls are at least 44x44px on touch layouts. Links inside running text
// or table cells are inline targets (WCAG 2.5.8 inline exception) and are not measured here.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test.beforeEach(async ({ page }) => {
  await withoutRoom(page);
});

/** Each target's clickable height: the element, or the pseudo-element that widens it over its card. */
async function expectTouchSized(targets: Locator, what: string) {
  const sizes = await targets.evaluateAll((els) =>
    els
      .filter((el) => el.checkVisibility())
      .map((el) => {
        const after = getComputedStyle(el, '::after');
        const over =
          after.content !== 'none' && after.position === 'absolute' ? parseFloat(after.height) : 0;
        return {
          name: (el.textContent || el.id).trim().slice(0, 40),
          height: Math.max(el.getBoundingClientRect().height, over || 0),
        };
      }),
  );
  expect(sizes.length, `${what}: none found`).toBeGreaterThan(0);
  expect(
    sizes.filter(({ height }) => height < 44),
    what,
  ).toEqual([]);
}

test('this is a touch screen to the page', async ({ page }) => {
  await page.goto('/about');
  expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
});

test('the folds that open more detail are touch sized', async ({ page }) => {
  for (const path of ['/about', '/projects/accessibility-testing', '/quality']) {
    await page.goto(path);
    await expectTouchSized(page.locator('main summary:visible'), `${path} fold`);
  }
});

test("a project page's links are touch sized", async ({ page }) => {
  await page.goto('/projects/accessibility-testing');
  await waitForHydration(page);
  const facts = page.getByRole('region', { name: 'Facts' });
  await expectTouchSized(facts.locator('a[data-open-severity]'), 'severity link');
  await expectTouchSized(facts.getByRole('link', { name: /^Code on GitHub/ }), 'code link');
  await page.locator('main details').first().locator('summary').click();
  const source = page.getByRole('link', { name: /in the source report$/ });
  await expect(source.filter({ visible: true })).toHaveCount(1);
  await expectTouchSized(source, 'source link');
  await expectTouchSized(
    page.getByRole('navigation', { name: 'Next project' }).getByRole('link'),
    'next project',
  );
});

test("home's projects and calls to action are touch sized", async ({ page }) => {
  await page.goto('/');
  const main = page.locator('main');
  await expectTouchSized(main.getByRole('link', { name: /^Open project/ }), 'project on stage');
  await expectTouchSized(main.locator('.row').getByRole('link'), 'more projects');
  await expectTouchSized(main.getByRole('link', { name: /^See all/ }), 'all projects');
  await expectTouchSized(main.getByRole('link', { name: 'About this work' }), 'work');
  await expectTouchSized(main.getByRole('button', { name: 'Copy email' }), 'copy');
  await expectTouchSized(main.getByRole('link', { name: 'Download CV' }), 'CV');
});

test('the project search, its matches, the filters and the cards are touch sized', async ({
  page,
}) => {
  await page.goto('/projects');
  await waitForHydration(page);
  await expectTouchSized(
    page.getByRole('group', { name: 'Filter by category' }).getByRole('button'),
    'filter',
  );
  await expectTouchSized(page.locator('main .card').getByRole('link'), 'card');
  const search = page.getByRole('combobox', { name: 'Search projects' });
  await expectTouchSized(search, 'search');
  // A phone has no list of matches; a tablet does.
  await page.setViewportSize({ width: 820, height: 1180 });
  await search.fill('testing');
  await expect(page.getByRole('listbox', { name: 'Matching projects' })).toBeVisible();
  await expectTouchSized(page.getByRole('option'), 'match');
});

test('the ways to reach me are touch sized', async ({ page }) => {
  await page.goto('/contact');
  const main = page.locator('main');
  await expectTouchSized(main.getByRole('button', { name: 'Copy email' }), 'copy');
  await expectTouchSized(main.getByRole('link', { name: 'GitHub', exact: true }), 'GitHub');
  await expectTouchSized(main.locator('form').getByRole('textbox'), 'field');
  await expectTouchSized(main.getByRole('button', { name: 'Send message' }), 'send');
  await page.goto('/resume');
  await expectTouchSized(main.getByRole('link', { name: 'Download PDF' }), 'CV');
});

test('the footer links are touch sized', async ({ page }) => {
  await page.goto('/');
  await expectTouchSized(page.locator('[data-site-footer]').getByRole('link'), 'footer link');
});

test('the top bar and the open menu are touch sized', async ({ page }) => {
  await page.goto('/');
  await waitForHydration(page);
  const header = page.locator('[data-site-header]');
  await expectTouchSized(header.getByRole('button'), 'top bar button');
  await expectTouchSized(header.locator('> .shell > a'), 'name');
  await header.getByRole('button', { name: 'Menu', exact: true }).click();
  const menu = page.getByRole('dialog', { name: 'Site menu' });
  await expect(menu).toBeVisible();
  await expectTouchSized(menu.locator('a, button'), 'menu link');
});

import { expect, test, type Page } from '../helpers/test';
import { waitForHydration } from '../helpers/hydration';

// The search on /projects: its list of matches lies over the page and opens with any kind of click.
test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

const search = (page: Page) => page.getByRole('combobox', { name: 'Search projects' });
const list = (page: Page) => page.getByRole('listbox', { name: 'Matching projects' });

test('typing in the project search never pushes the page down', async ({ page }) => {
  await page.goto('/projects');
  await waitForHydration(page);
  const card = page.locator('.card').first();
  const top = () => card.evaluate((el) => el.getBoundingClientRect().top + scrollY);
  const before = await top();
  await search(page).fill('gercon');
  await expect(list(page)).toBeVisible();
  await expect(card).toContainText('Gercon');
  expect(await top()).toBe(before);
});

test('projects whose name matches come first in the list', async ({ page }) => {
  await page.goto('/projects');
  await waitForHydration(page);
  // Most projects list Playwright among their tools; one has these letters in its name.
  await search(page).fill('playwright c');
  await expect(page.getByRole('option').first()).toHaveText('Playwright CI');
});

test('the count shows only while the projects are narrowed', async ({ page }) => {
  await page.goto('/projects');
  await waitForHydration(page);
  const count = page.getByText(/^Showing \d+ of \d+ projects$/);
  await expect(count).toHaveCount(0);
  await page.getByRole('button', { name: 'Apps', exact: true }).click();
  await expect(count).toBeVisible();
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(count).toHaveCount(0);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('no list covers the projects: they narrow below the field', async ({ page }) => {
    await page.goto('/projects');
    await waitForHydration(page);
    await search(page).fill('sentimo');
    await expect(page.locator('.card')).toHaveCount(1);
    await expect(list(page)).toBeHidden();
  });
});

test('a match in the list opens on a plain click (voice control, switch access)', async ({
  page,
}) => {
  await page.goto('/projects');
  await waitForHydration(page);
  await page.getByRole('combobox', { name: 'Search projects' }).fill('testing');
  const option = page.getByRole('option').first();
  const slug = (await option.getAttribute('data-match'))!;
  await option.dispatchEvent('click');
  await expect(page).toHaveURL(new RegExp(`/projects/${slug}$`));
});

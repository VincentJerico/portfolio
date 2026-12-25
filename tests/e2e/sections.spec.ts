import { expect, test } from '../helpers/test';
import { profile, qaAreas, skills } from '../../src/content';

test.describe('client work', () => {
  test('says what is tested and names no client, project or picture', async ({ page }) => {
    await page.goto('/work');
    const main = page.locator('main');
    await expect(main.locator('h1')).toHaveText(profile.company);
    await expect(main).toContainText(
      'The platforms belong to clients, so none of them is named or shown here.',
    );
    const areas = main.getByRole('list', { name: 'What I test' });
    await expect(areas.getByRole('listitem')).toHaveCount(qaAreas.length);
    // They run on as one sentence, and a copy of it reads like one.
    const copied = await areas.evaluate((list) => {
      getSelection()!.selectAllChildren(list);
      return getSelection()!.toString();
    });
    expect(copied.replace(/\s+/g, ' ').trim()).toBe(qaAreas.join(', '));
    await expect(main.locator('img, picture, video, canvas')).toHaveCount(0);
    // The page stands alone: nothing in it leads to a page about one client.
    await expect(main.locator('a[href^="/work/"]')).toHaveCount(0);
  });

  test('an unknown page under it is a 404', async ({ page }) => {
    const response = await page.goto('/work/unknown');
    expect(response?.status()).toBe(404);
  });
});

test('skills shows every group, Learning last, each with a link to its evidence', async ({
  page,
}) => {
  await page.goto('/skills');
  const groups = page.locator('main .skill-group');
  await expect(groups.getByRole('heading', { level: 2 })).toHaveText(skills.map((s) => s.group));
  expect(skills.at(-1)).toMatchObject({ group: 'Learning', learning: true });
  for (const [i, group] of skills.entries()) {
    const links = groups.nth(i).getByRole('list', { name: 'Evidence' }).getByRole('link');
    await expect(links).toHaveText(group.evidence.map((item) => item.label));
  }
});

test.describe('about', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/about');
  });

  test('has the anchored sections', async ({ page }) => {
    // /skills links to #certifications.
    for (const id of ['background', 'certifications']) {
      await expect(page.locator(`#${id}`)).toBeVisible();
    }
  });

  test('never shows the GPA', async ({ page }) => {
    await expect(page.locator('main')).not.toContainText('1.80');
  });
});

test.describe('contact', () => {
  // Both projects run Chromium, where clipboard permissions can be granted.
  test('copies the email and confirms it', { tag: '@chromium-only' }, async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/contact');
    await expect(page.locator('main')).toContainText(profile.email);
    await page.getByRole('button', { name: 'Copy email' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Copied' })).toHaveText(
      'Copied to clipboard',
    );
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(profile.email);
  });

  test('reports a failed copy instead of a false success', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: () => Promise.reject(new Error('denied')) },
      });
    });
    await page.goto('/contact');
    await page.getByRole('button', { name: 'Copy email' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Copy' })).toHaveText(
      'Copy failed. Select the address instead.',
    );
  });
});

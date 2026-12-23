import { expect, test } from '../helpers/test';
import { profile, skills } from '../../src/content';
import { approvedCaseStudies } from '../../src/lib/content';

test.describe('client work', () => {
  test('lists the role, the confidentiality note and three case studies', async ({ page }) => {
    await page.goto('/work');
    await expect(page.locator('main')).toContainText(
      'Client names, data and screenshots are withheld.',
    );
    const studies = page.getByRole('region', { name: 'Case studies' }).locator('.work-row-link');
    await expect(studies).toHaveText(approvedCaseStudies().map((study) => study.title));
    await expect(page.locator('main img')).toHaveCount(0);
  });

  test('the in-progress case study says so and has no images', async ({ page }) => {
    await page.goto('/work/retail-operations-platform');
    await expect(page.locator('h1')).toHaveText('Fine-jewelry retail operations platform');
    await expect(page.locator('main')).toContainText('Currently testing');
    await expect(page.locator('main img')).toHaveCount(0);
  });

  test('an unknown case study is a 404', async ({ page }) => {
    const response = await page.goto('/work/unknown');
    expect(response?.status()).toBe(404);
  });
});

test('skills shows every group with evidence and a separate learning group', async ({ page }) => {
  await page.goto('/skills');
  const proven = skills.filter((s) => !s.learning);
  await expect(page.getByRole('heading', { level: 2, name: 'Learning' })).toBeVisible();
  for (const group of proven) {
    await expect(
      page.getByRole('heading', { level: 3, name: group.group, exact: true }),
    ).toBeVisible();
  }
});

test.describe('about', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/about');
  });

  test('has the anchored sections', async ({ page }) => {
    for (const id of ['background', 'certifications', 'method']) {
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
      'Copy failed — select the address instead',
    );
  });
});

import { expect, test } from '../helpers/test';

// C57: the Icarus scene vocabulary on the live pages, in both themes.
test.describe('Icarus graphics', () => {
  test('home carries the sky band; about carries the fall, not the languages block', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('[data-art="sky-band"]')).toBeVisible();
    await page.goto('/about');
    await expect(page.locator('[data-art="icarus-fall"]')).toBeVisible();
    await expect(page.locator('#languages')).toHaveCount(0);
  });

  test('the art follows the theme switch and loads the twin it shows', async ({ page }) => {
    await page.goto('/about');
    const figure = page.locator('[data-art="icarus-fall"]');
    // The bob animation never lets the box settle, so scroll programmatically instead of
    // scrollIntoViewIfNeeded, which waits for stability.
    await figure.evaluate((el) =>
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - window.innerHeight / 2),
    );
    const light = figure.locator('.art-light');
    const dark = figure.locator('.art-dark');
    await expect(light).toBeVisible();
    await expect(dark).toBeHidden();
    await page.waitForFunction(
      () =>
        (document.querySelector('[data-art="icarus-fall"] .art-light') as HTMLImageElement)
          .naturalWidth > 0,
    );
    await page
      .getByRole('button', { name: /dark|light/i })
      .first()
      .click();
    await expect(dark).toBeVisible();
    await expect(light).toBeHidden();
    await page.waitForFunction(
      () =>
        (document.querySelector('[data-art="icarus-fall"] .art-dark') as HTMLImageElement)
          .naturalWidth > 0,
    );
  });
});

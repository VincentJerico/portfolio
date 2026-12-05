import { profile } from '../../src/content';
import { expect, test } from '../helpers/test';

// C62: the portrait is a flippable card (role and contact on the back); the trace art is gone.
test.describe('Portrait card', () => {
  test('home and about carry no trace art', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-art]')).toHaveCount(0);
    await page.goto('/about');
    await expect(page.locator('[data-art]')).toHaveCount(0);
    await expect(page.locator('#languages')).toHaveCount(0);
  });

  test('the card flips to role and contact, and back', async ({ page }) => {
    await page.goto('/about');
    const card = page.locator('[data-portrait-card]');
    const inner = card.locator('.portrait-card-inner');
    const front = card.locator('.portrait-front');
    const back = card.locator('.portrait-back');

    await expect(card).toHaveAttribute('aria-pressed', 'false');
    await expect(front).toHaveAttribute('aria-hidden', 'false');
    await expect(back).toHaveAttribute('aria-hidden', 'true');
    await expect(front.locator('img')).toHaveAttribute('alt', `Portrait of ${profile.fullName}`);

    await card.click();
    await expect(card).toHaveAttribute('aria-pressed', 'true');
    await expect(inner).toHaveAttribute('data-flipped', 'true');
    await expect(front).toHaveAttribute('aria-hidden', 'true');
    await expect(back).toHaveAttribute('aria-hidden', 'false');
    for (const fact of [profile.role, profile.company, profile.location, profile.email]) {
      await expect(back).toContainText(fact);
    }

    await card.click();
    await expect(card).toHaveAttribute('aria-pressed', 'false');
    await expect(inner).not.toHaveAttribute('data-flipped');
    await expect(back).toHaveAttribute('aria-hidden', 'true');
  });

  test('the card flips from the keyboard', async ({ page }) => {
    await page.goto('/about');
    const card = page.locator('[data-portrait-card]');
    await card.focus();
    await page.keyboard.press('Enter');
    await expect(card).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Space');
    await expect(card).toHaveAttribute('aria-pressed', 'false');
  });
});

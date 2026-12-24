import { profile } from '../../src/content';
import { expectTheme } from '../helpers/a11y';
import { luminances } from '../helpers/contrast';
import { withoutRoom } from '../helpers/room';
import { expect, test } from '../helpers/test';
import { startInTheme } from '../helpers/theme';

// C62, C65: the portrait is a flippable card (name, role, company and place on the back); the trace art is
// gone.
test.describe('Portrait card', () => {
  test('home and about carry no trace art', async ({ page }) => {
    await withoutRoom(page);
    await page.goto('/');
    await expect(page.locator('[data-art]')).toHaveCount(0);
    await page.goto('/about');
    await expect(page.locator('[data-art]')).toHaveCount(0);
    await expect(page.locator('#languages')).toHaveCount(0);
  });

  test('the card flips to name, role and place, and back', async ({ page }) => {
    await page.goto('/about');
    const card = page.locator('[data-portrait-card]');
    const inner = card.locator('.portrait-card-inner');
    const front = card.locator('.portrait-front');
    const back = card.locator('.portrait-back');

    await expect(card).toHaveAttribute('aria-pressed', 'false');
    await expect(front).toHaveAttribute('aria-hidden', 'false');
    await expect(back).toHaveAttribute('aria-hidden', 'true');
    await expect(back).toBeHidden();
    await expect(front.locator('img')).toHaveAttribute('alt', `Portrait of ${profile.fullName}`);

    await card.click();
    await expect(card).toHaveAttribute('aria-pressed', 'true');
    await expect(inner).toHaveAttribute('data-flipped', 'true');
    await expect(front).toHaveAttribute('aria-hidden', 'true');
    await expect(back).toHaveAttribute('aria-hidden', 'false');
    await expect(back).toBeVisible();
    for (const fact of [profile.fullName, profile.role, profile.company, profile.location]) {
      await expect(back).toContainText(fact);
    }
    // Nothing on the back looks like a link: inside a button it could not be one.
    await expect(back).not.toContainText(profile.email);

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

  // It shows without hovering, so a phone sees it too. Measured from the pixels, since the label sits on the photo: it was dark on the dark collar in the
  // dark theme.
  for (const theme of ['light', 'dark'] as const) {
    test(`the Flip label can be read on the photo in the ${theme} theme`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await startInTheme(page, theme);
      await page.goto('/about');
      await expectTheme(page, theme);
      const card = page.locator('[data-portrait-card]');
      const label = card.locator('.portrait-front .portrait-hint');
      await expect(label).toHaveCSS('opacity', '1');
      const levels = await luminances(page, await label.screenshot());
      const at = (share: number) => levels[Math.floor((levels.length - 1) * share)]!;
      expect((at(0.98) + 0.05) / (at(0.02) + 0.05)).toBeGreaterThanOrEqual(4.5);
    });
  }
});

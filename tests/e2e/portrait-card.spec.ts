import { profile } from '../../src/content';
import { luminance } from '../helpers/colour';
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
    await expect(back).toBeHidden();
    await expect(front.locator('img')).toHaveAttribute('alt', `Portrait of ${profile.fullName}`);

    await card.click();
    await expect(card).toHaveAttribute('aria-pressed', 'true');
    await expect(inner).toHaveAttribute('data-flipped', 'true');
    await expect(front).toHaveAttribute('aria-hidden', 'true');
    await expect(back).toHaveAttribute('aria-hidden', 'false');
    await expect(back).toBeVisible();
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

  // Measured from the pixels, since the label sits on the photo: it was dark on the dark collar in the
  // dark theme.
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`the Flip label can be read on the photo in the ${colorScheme} theme`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.goto('/about');
      const card = page.locator('[data-portrait-card]');
      await card.hover();
      const label = card.locator('.portrait-front .portrait-hint');
      await expect(label).toHaveCSS('opacity', '1');
      const shot = (await label.screenshot()).toString('base64');
      const pixels = await page.evaluate(async (png) => {
        const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
        const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext('2d')!;
        context.drawImage(image, 0, 0);
        const { data } = context.getImageData(0, 0, image.width, image.height);
        return Array.from({ length: data.length / 4 }, (_, i) => [
          ...data.subarray(i * 4, i * 4 + 3),
        ]);
      }, shot);
      const levels = pixels.map(luminance).sort((a, b) => a - b);
      const at = (share: number) => levels[Math.floor((levels.length - 1) * share)]!;
      expect((at(0.98) + 0.05) / (at(0.02) + 0.05)).toBeGreaterThanOrEqual(4.5);
    });
  }
});

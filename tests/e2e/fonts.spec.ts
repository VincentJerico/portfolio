import { expect, test } from '../helpers/test';

test.describe('fonts', () => {
  // C64: labels left the mono, which is kept for code, finding IDs and hashes.
  test('text and labels use Bricolage Grotesque; code uses IBM Plex Mono', async ({ page }) => {
    await page.goto('/projects/accessibility-testing');
    const family = (selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate((el) => getComputedStyle(el).fontFamily);
    expect(await family('h1')).toMatch(/^"?Bricolage Grotesque\b/i);
    expect(await family('main .label')).toMatch(/^"?Bricolage Grotesque\b/i);
    expect(await family('[data-site-header] .nav-link')).toMatch(/^"?Bricolage Grotesque\b/i);
    expect(await family('main .font-mono')).toMatch(/IBM Plex Mono/i);
    const loaded = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts]
        .filter((font) => font.status === 'loaded')
        .map((font) => font.family)
        .join('|');
    });
    expect(loaded).toMatch(/IBM Plex Mono/i);
    expect(loaded).toMatch(/(^|\|)"?Bricolage Grotesque"?(\||$)/i);
  });

  test('no label or mono text is set below 11 px', async ({ page }) => {
    await page.goto('/projects/accessibility-testing');
    const sizes = await page
      .locator('.font-mono, .label')
      .evaluateAll((els) => els.map((el) => parseFloat(getComputedStyle(el).fontSize)));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(11);
  });
});

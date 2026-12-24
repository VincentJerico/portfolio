import { expectNoViolations, focusEntirelyObscured } from '../helpers/a11y';
import { waitForHydration } from '../helpers/hydration';
import { tabKey } from '../helpers/keys';
import { expect, test } from '../helpers/test';

// Spec 12.3 self-test: a page with planted defects must make the gates fail, proving they are not
// vacuous. /selftest exists only in builds with E2E_SELFTEST=1.

test('the axe gate fails on a planted contrast defect', async ({ page }, testInfo) => {
  await page.goto('/selftest');
  await expect(page.locator('h1')).toHaveText('Gate self-test');
  await expect(expectNoViolations(page, testInfo)).rejects.toThrow(/color-contrast/);
});

test('the contrast gate measures what axe skips: dark words over a dark picture', async ({
  page,
}, testInfo) => {
  await page.goto('/selftest');
  await waitForHydration(page);
  await page.evaluate(() => {
    const main = document.querySelector('main')!;
    main.innerHTML = '<h1>Gate self-test</h1><p id="over-picture">Planted words over a picture</p>';
    const canvas = document.createElement('canvas');
    const paint = canvas.getContext('2d')!;
    paint.fillStyle = '#202020';
    paint.fillRect(0, 0, canvas.width, canvas.height);
    const words = main.querySelector<HTMLElement>('#over-picture')!;
    words.style.color = '#303030';
    words.style.backgroundImage = `url(${canvas.toDataURL()})`;
  });
  await expect(expectNoViolations(page, testInfo)).rejects.toThrow(
    /contrast measured at 1\.\d+:1, needs 4\.5:1: #over-picture/,
  );
});

test('the focus-obscured guard catches the planted focus-trap bug', async ({
  page,
  browserName,
}) => {
  await page.goto('/selftest');
  await waitForHydration(page);
  const obscured: boolean[] = [];
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press(tabKey(browserName));
    obscured.push(await focusEntirelyObscured(page));
  }
  expect(obscured).toContain(true);
});

test('the focus-obscured guard catches focus moved off screen', async ({ page }) => {
  await page.goto('/selftest');
  await waitForHydration(page);
  await page.locator('[data-planted-offscreen]').focus();
  expect(await focusEntirelyObscured(page)).toBe(true);
});

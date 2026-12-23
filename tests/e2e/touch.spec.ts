import { expect, test, type Locator } from '../helpers/test';

// Spec 2.5: standalone controls are at least 44x44px on touch layouts. Links inside running text
// or table cells are inline targets (WCAG 2.5.8 inline exception) and are not measured here.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

async function expectTouchSized(targets: Locator, what: string) {
  const count = await targets.count();
  expect(count, `${what}: none found`).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    const box = (await targets.nth(i).boundingBox())!;
    expect(box.height, `${what} #${i + 1} height`).toBeGreaterThanOrEqual(44);
  }
}

test('the folds that open more detail are touch sized', async ({ page }) => {
  for (const path of ['/about', '/projects/accessibility-testing', '/quality']) {
    await page.goto(path);
    await expectTouchSized(page.locator('main summary:visible'), `${path} fold`);
  }
});

test('severity links in a report summary are touch sized', async ({ page }) => {
  await page.goto('/projects/accessibility-testing');
  await expectTouchSized(
    page.getByRole('region', { name: /^Summary/ }).locator('a[data-open-severity]'),
    'severity link',
  );
});

test('the footer links are touch sized', async ({ page }) => {
  await page.goto('/');
  await expectTouchSized(page.locator('[data-site-footer]').getByRole('link'), 'footer link');
});

test('the top bar controls are touch sized', async ({ page }) => {
  await page.goto('/');
  await expectTouchSized(page.locator('[data-site-header]').getByRole('button'), 'top bar button');
});

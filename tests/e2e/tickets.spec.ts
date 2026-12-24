import { expect, test } from '../helpers/test';
import { projectBySlug } from '../../src/lib/content';

const a11y = projectBySlug('accessibility-testing')!;

// These tests click links inside sections that rise into place as they scroll in. On a slow runner
// the section can still be moving when the click lands, so the click hits a neighbouring row (CI
// once opened F-4 instead of F-3). Reduced motion holds the sections still; motion is tested apart.
test.use({ reducedMotion: 'reduce' });

test('a ticket shows the quoted source fields', async ({ page }) => {
  await page.goto('/projects/accessibility-testing');
  const ticket = page.locator('#ticket-F-1');
  await ticket.locator('summary').click();
  for (const term of [
    'Steps to reproduce',
    'Actual',
    'Impact',
    'Recommendation',
    'Tracked by',
    'Status',
  ]) {
    await expect(ticket.getByText(term, { exact: true })).toBeVisible();
  }
});

test('a deep link to a ticket opens it and brings it into view', async ({ page }) => {
  await page.goto('/projects/accessibility-testing#ticket-F-7');
  const ticket = page.locator('#ticket-F-7');
  await expect(ticket).toHaveAttribute('open', '');
  await expect(ticket).toBeInViewport();
});

test('an address that changes to another ticket opens that one too', async ({ page }) => {
  await page.goto('/projects/accessibility-testing#ticket-F-7');
  await expect(page.locator('#ticket-F-7')).toHaveAttribute('open', '');
  await page.evaluate(() => {
    window.location.hash = '#ticket-F-3';
  });
  await expect(page.locator('#ticket-F-3')).toHaveAttribute('open', '');
  await expect(page.locator('#ticket-F-3')).toBeInViewport();
});

test('a severity count in the facts opens every ticket of that severity', async ({ page }) => {
  await page.goto('/projects/accessibility-testing');
  const serious = a11y.findings.filter((f) => f.severity === 'serious');
  await page
    .getByRole('region', { name: 'Facts' })
    .getByRole('link', { name: /serious/i })
    .click();
  await expect(page.locator('[data-ticket-severity="serious"][open]')).toHaveCount(serious.length);
  await expect(page.locator('[data-ticket-severity="critical"][open]')).toHaveCount(0);
  await expect(page.locator(`#ticket-${serious[0]!.id}`)).toBeInViewport();
});

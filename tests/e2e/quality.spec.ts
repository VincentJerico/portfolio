import { expect, test } from '../helpers/test';
import { waitForHydration } from '../helpers/hydration';
import { qualityReport as report } from '../../src/lib/quality-report';

// Sections rise into place as they scroll in. On a slow runner a click can then land on the next gate,
// as it did with findings (tickets.spec.ts). Reduced motion holds them still.
test.use({ reducedMotion: 'reduce' });

// The committed report is a sample until CI on main writes a real one; both must render honestly.
const latestRun = report.sample
  ? { shows: ['Not run yet'], never: /\bPASS\b/ }
  : {
      shows: [report.commit, 'View the GitHub Actions run', ...report.gates.map((g) => g.gate)],
      never: /Not run yet/,
    };

test('/quality explains every gate and its self-test, and never fakes a result', async ({
  page,
}) => {
  await page.goto('/quality');
  await waitForHydration(page);
  const main = page.locator('main');
  await expect(main.locator('h1')).toHaveText('Quality');
  const latest = main.locator('#latest-run');
  for (const text of latestRun.shows) await expect(latest).toContainText(text);
  await expect(latest).not.toContainText(latestRun.never);
  for (const gate of [
    'Lint and format',
    'Types',
    'Unit and content guards',
    'End-to-end',
    'Lighthouse',
    'Link check',
  ]) {
    // Folded (C64): the gate's name shows, and its detail opens under it.
    const row = main.locator('#gates details').filter({ hasText: gate }).first();
    await expect(row.locator('summary')).toBeVisible();
    await row.locator('summary').click();
    await expect(row.getByText(/^Self-test: /)).toBeVisible();
  }
  await expect(main).toContainText('legatalink.free.nf');
});

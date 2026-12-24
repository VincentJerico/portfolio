import { headerDefects } from '../../src/lib/header-check';
import { waitForHydration } from '../helpers/hydration';
import { withoutRoom } from '../helpers/room';
import { expect, test } from '../helpers/test';
import { deployedUrl } from '../helpers/target';

// Local and CI builds are served over http without VERCEL=1; a deployed URL is https on Vercel.
const deployed = deployedUrl() !== undefined;
const CSP =
  "default-src 'self'; img-src 'self' data: https://github.com https://img.shields.io https://avatars.githubusercontent.com; script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self' https://vitals.vercel-insights.com https://va.vercel-scripts.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self' mailto:; object-src 'none'";

// Literal spec Section 10 values; upgrade-insecure-requests only over https (C20), and no
// interest-cohort, which browsers dropped and now log as an error (C63).
const EXPECTED: Record<string, string> = {
  'content-security-policy': deployed ? `${CSP}; upgrade-insecure-requests` : CSP,
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'strict-transport-security': 'max-age=63072000; includeSubDomains; preload',
  'cross-origin-opener-policy': 'same-origin',
};

for (const path of ['/', '/projects/security-testing']) {
  test(`${path} sends every spec 10 security header`, async ({ request }) => {
    const response = await request.get(path);
    expect(headerDefects(response.headers(), EXPECTED)).toEqual([]);
  });
}

// A browser part that reads the content itself, not what the page hands it, brings along every fact and
// zod, the library that checks them: 49 KB, which also tries `eval` on arrival. It happened on /about.
for (const path of ['/', '/projects', '/projects/accessibility-testing', '/about', '/contact']) {
  test(`${path} breaks none of its own rules and leaves the content checker at home`, async ({
    page,
  }) => {
    await withoutRoom(page);
    await page.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (event) => {
        document.documentElement.dataset.broken = `${event.violatedDirective} ${event.blockedURI}`;
      });
    });
    await page.goto(path);
    await waitForHydration(page);
    await expect(page.locator('html')).not.toHaveAttribute('data-broken');
    const withZod = await page.evaluate(async () => {
      const scripts = [...document.scripts].map((el) => el.src).filter(Boolean);
      const texts = await Promise.all(scripts.map(async (src) => (await fetch(src)).text()));
      return scripts.filter((_, i) => texts[i]!.includes('ZodError'));
    });
    expect(withZod).toEqual([]);
  });
}

test('an unknown route returns the custom 404 without a stack trace', async ({ request }) => {
  const response = await request.get('/definitely-not-here');
  expect(response.status()).toBe(404);
  const body = await response.text();
  expect(body).toContain('Page not found');
  expect(body).not.toMatch(/at\s+\S+\s+\(.*:\d+:\d+\)|node_modules|webpack-internal/);
});

test('analytics only load on Vercel builds, so other builds request no missing scripts @local-build', async ({
  page,
}) => {
  // The components inject their scripts at runtime, so watch the network rather than the HTML.
  const vercelRequests: string[] = [];
  page.on('request', (req) => req.url().includes('/_vercel/') && vercelRequests.push(req.url()));
  await withoutRoom(page);
  await page.goto('/');
  await waitForHydration(page);
  await expect(page.locator('script[src*="/_vercel/"]')).toHaveCount(0);
  expect(vercelRequests).toEqual([]);
});

test('OG image routes 404 for unknown slugs instead of erroring', async ({ request }) => {
  expect((await request.get('/projects/not-a-project/opengraph-image')).status()).toBe(404);
  // The cards of the case studies went with their pages (C65).
  expect((await request.get('/work/not-a-case-study/opengraph-image')).status()).toBe(404);
});

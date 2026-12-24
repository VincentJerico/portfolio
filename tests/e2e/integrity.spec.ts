import { expect, test, type Page } from '../helpers/test';
import { navItems } from '../../src/lib/nav-items';
import { projectsInOrder } from '../../src/lib/content';
import { parseRepo } from '../../src/lib/github';
import { qualityReport } from '../../src/lib/quality-report';
import { findBanned, findDenied } from '../../src/lib/strings';
import { loadDenylist } from '../helpers/denylist';
import { roomSettled, withoutRoom, withRoom } from '../helpers/room';

const NOT_FOUND = '/this-page-does-not-exist';
const projects = projectsInOrder();
const PAGES = [
  ...navItems().map((item) => item.href),
  ...projects.map((p) => `/projects/${p.slug}`),
];
const WIDTHS = [320, 375, 768, 1024, 1440, 2560];
// The browser logs the document's own (intended) 404 status; nothing else may error.
const EXPECTED_404_LOG = 'Failed to load resource: the server responded with a status of 404';
const deny = loadDenylist();

/** Everything the page logs or throws as an error, from the first request on. */
function collectErrors(page: Page, allowed: readonly string[] = []): string[] {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !allowed.some((text) => msg.text().startsWith(text))) {
      errors.push(msg.text());
    }
  });
  return errors;
}

async function expectNoSidewaysScroll(page: Page) {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(0);
  }
}

for (const route of [...PAGES, NOT_FOUND]) {
  test(`${route}: layout, headings and published text`, async ({ page }) => {
    const errors = collectErrors(page, route === NOT_FOUND ? [EXPECTED_404_LOG] : []);
    await withoutRoom(page);
    await page.goto(route);
    await expectNoSidewaysScroll(page);

    const levels = await page.evaluate(() =>
      [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((h) => Number(h.tagName[1])),
    );
    expect(levels[0], 'first heading is the h1').toBe(1);
    const skips = levels.filter((level, i) => i > 0 && level > levels[i - 1]! + 1);
    expect(skips, `heading levels ${levels.join(',')}`).toEqual([]);

    // Visible text plus every attribute a reader or crawler can see.
    const published = await page.evaluate(() => {
      const parts = [document.title];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const parent = walker.currentNode.parentElement;
        if (parent && !parent.closest('script, style'))
          parts.push(walker.currentNode.textContent ?? '');
      }
      for (const el of document.querySelectorAll('[alt], [title], [aria-label], meta[content]')) {
        for (const attr of ['alt', 'title', 'aria-label', 'content']) {
          const value = el.getAttribute(attr);
          if (value) parts.push(value);
        }
      }
      return parts.join('\n');
    });
    expect(findBanned(published)).toEqual([]);
    // Count only, so a failure never prints a private term.
    const leaks = findDenied(published, deny).length;
    expect(leaks === 0, `${leaks} denylisted term(s) published`).toBe(true);
    expect(errors).toEqual([]);
  });
}

// The room draws in the same page, under the same security policy, at every size.
test('home with its room open logs no error and never scrolls sideways', async ({ page }) => {
  test.slow(); // Test browsers draw it in software.
  const errors = collectErrors(page);
  await withRoom(page);
  await page.goto('/');
  await roomSettled(page, 'open');
  await expectNoSidewaysScroll(page);
  expect(errors).toEqual([]);
});

test('each of the three old case-study addresses leads to /work for good', async ({
  request,
  baseURL,
}) => {
  for (const slug of [
    'warehouse-operations-platform',
    'project-accounting-platform',
    'retail-operations-platform',
  ]) {
    const response = await request.get(`/work/${slug}`, { maxRedirects: 0 });
    expect(response.status(), slug).toBe(308);
    expect(new URL(response.headers().location!, baseURL).pathname).toBe('/work');
  }
});

// Some code is private or belongs to a team. The whole response is read, not only its links: the page's
// data and scripts are public too.
test('no page names a repository that is not public', async ({ request }) => {
  const open = [...projects.map((p) => p.repo), qualityReport.runUrl.split('/actions')[0]]
    .flatMap((url) => (url ? [parseRepo(url)!.name.toLowerCase()] : []))
    .toSorted();
  const hidden = projects.filter((p) => p.privateCode || p.team);
  expect(hidden.map((p) => p.slug).toSorted()).toEqual([
    'gercon',
    'legatalink',
    'roll-a-restaurant',
    'sentimo',
  ]);
  expect(hidden.filter((p) => p.repo ?? p.ciBadge ?? p.ciUrl)).toEqual([]);

  const named = new Set<string>();
  for (const route of PAGES) {
    const html = await (await request.get(route)).text();
    for (const [, repo] of html.matchAll(/github\.com\/VincentJerico\/([\w.-]+)/gi)) {
      named.add(repo!.toLowerCase());
    }
  }
  expect([...named].toSorted()).toEqual(open);
});

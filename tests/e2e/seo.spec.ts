import { expect, test, type Page } from '../helpers/test';
import { withoutRoom } from '../helpers/room';
import { navItems } from '../../src/lib/nav-items';
import { projectsInOrder } from '../../src/lib/content';

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3210';
const projects = projectsInOrder();
const ROUTES = [...navItems().map((i) => i.href), ...projects.map((p) => `/projects/${p.slug}`)];

test.beforeEach(({ page }) => withoutRoom(page));

async function structuredData(page: Page) {
  return JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
}

for (const route of ROUTES) {
  test(`${route} has a canonical, a description and an og:image`, async ({ page }) => {
    await page.goto(route);
    const canonical = page.locator('link[rel="canonical"]');
    await expect(canonical).toHaveCount(1);
    await expect(canonical).toHaveAttribute('href', route === '/' ? SITE : `${SITE}${route}`);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{20,}/);
    await expect(page.locator('meta[property="og:image"]').first()).toHaveAttribute(
      'content',
      /^http/,
    );
  });
}

test('the overview describes Vincent as a Person in JSON-LD', async ({ page }) => {
  await page.goto('/');
  const data = await structuredData(page);
  expect(data).toMatchObject({ '@type': 'Person', name: 'Vincent Jerico Alcuran' });
  expect(data.sameAs).toContain('https://github.com/VincentJerico');
});

test('a project with public code is described as source code in JSON-LD', async ({ page }) => {
  await page.goto('/projects/security-testing');
  expect(await structuredData(page)).toMatchObject({
    '@type': 'SoftwareSourceCode',
    codeRepository: 'https://github.com/VincentJerico/security-testing',
  });
});

for (const { slug } of projects.filter((p) => p.privateCode || p.team)) {
  test(`${slug}, whose code is not public, names no repository in JSON-LD`, async ({ page }) => {
    await page.goto(`/projects/${slug}`);
    const data = await structuredData(page);
    expect(data['@type']).toBe('CreativeWork');
    expect(data).not.toHaveProperty('codeRepository');
  });
}

test('sitemap and robots are served', async ({ request }) => {
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  for (const route of [...ROUTES, '/work'])
    expect(xml).toContain(`<loc>${route === '/' ? SITE : `${SITE}${route}`}</loc>`);
  // The case-study pages are gone: their addresses only redirect (C65).
  expect(xml).not.toContain('/work/');
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('Allow: /');
  expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
});

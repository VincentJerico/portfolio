import { expect, test } from '../helpers/test';
import { luminance, srgb } from '../helpers/colour';
import { projectBySlug, projectCategories, projectsInOrder } from '../../src/lib/content';
import { severityCounts } from '../../src/lib/labels';
import { expectTheme } from '../helpers/a11y';
import { waitForHydration } from '../helpers/hydration';
import { bringToCentre } from '../helpers/pointer';
import { withoutRoom } from '../helpers/room';
import { startInTheme } from '../helpers/theme';
import { settleTransitions } from '../helpers/transitions';

const all = projectsInOrder();
const CARDS = 'main li[data-slug]:not([inert] *)';

test.describe('projects index', () => {
  test('each filter narrows the grid, syncs the URL and announces the count', async ({ page }) => {
    await page.goto('/projects');
    const cards = page.locator(CARDS);
    await expect(cards).toHaveCount(all.length);
    const status = page.getByRole('status').filter({ hasText: 'Showing' });
    const filters = page.getByRole('group', { name: 'Filter by category' }).getByRole('button');
    await expect(filters).toHaveText(['All', 'Apps', 'Testing', 'Automation']);

    for (const { value, label } of projectCategories()) {
      const filter = page.getByRole('button', { name: label, exact: true });
      const expected = all.filter((p) => p.category === value);
      await filter.click();
      await expect(filter).toHaveAttribute('aria-pressed', 'true');
      await expect(page).toHaveURL(new RegExp(`\\?category=${value}$`));
      await expect(status).toHaveText(`Showing ${expected.length} of ${all.length} projects`);
      await expect(cards.getByRole('heading', { level: 3 })).toHaveText(
        expected.map((p) => p.name),
      );
    }

    // With every project on the page there is nothing to count.
    await page.getByRole('button', { name: 'All', exact: true }).click();
    await expect(cards).toHaveCount(all.length);
    await expect(page).toHaveURL(/\/projects$/);
    await expect(status).toHaveCount(0);
  });

  test('the page never calls the projects public repos: three are private', async ({ page }) => {
    await page.goto('/projects');
    await expect(page.locator('main')).not.toContainText(/public repos/i);
  });

  test('every project shows its own picture, and Roll a Restaurant shows none', async ({
    page,
  }) => {
    await page.goto('/projects');
    const pictured = all.flatMap(({ slug, cover }) => (cover ? [{ slug, alt: cover.alt }] : []));
    expect(pictured).toHaveLength(all.length - 1);
    for (const { slug, alt } of pictured) {
      const picture = page.locator(`li[data-slug="${slug}"] img`);
      await bringToCentre(picture);
      await expect(picture).toHaveAttribute('alt', alt);
      await expect
        .poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth), slug)
        .toBeGreaterThan(0);
    }
    await expect(page.locator('li[data-slug="roll-a-restaurant"]')).toBeVisible();
    await expect(page.locator('li[data-slug="roll-a-restaurant"] img')).toHaveCount(0);
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`the search field has a boundary that stands out from the ${theme} page`, async ({
      page,
    }) => {
      await startInTheme(page, theme);
      await page.goto('/projects');
      await expectTheme(page, theme);
      const search = page.getByRole('combobox', { name: 'Search projects' });
      const [edgeCss, bgCss] = await search.evaluate((el) => [
        getComputedStyle(el).borderBottomColor,
        getComputedStyle(document.body).backgroundColor,
      ]);
      const edge = luminance(await srgb(page, edgeCss));
      const bg = luminance(await srgb(page, bgCss));
      const ratio = (Math.max(edge, bg) + 0.05) / (Math.min(edge, bg) + 0.05);
      // WCAG 1.4.11: a control's only visible boundary needs 3:1 against what is around it.
      expect(ratio).toBeGreaterThanOrEqual(3);
    });
  }

  test('typing searches name, tools and results, and combines with the category', async ({
    page,
  }) => {
    await page.goto('/projects');
    const cards = page.locator(CARDS);
    const search = page.getByRole('combobox', { name: 'Search projects' });
    const matching = all.filter((p) =>
      [p.name, p.line, p.summary, ...p.built, ...p.tested, ...p.stack]
        .join(' ')
        .toLowerCase()
        .includes('playwright'),
    );
    const apps = matching.filter((p) => p.category === 'app');
    expect(apps.length).toBeGreaterThan(0);
    expect(apps.length).toBeLessThan(matching.length);

    await search.fill('playwright');
    await expect(cards).toHaveCount(matching.length);
    // Where the list of matches shows, it lies over the filters until the search is left.
    await search.blur();
    await page.getByRole('button', { name: 'Apps', exact: true }).click();
    await expect(cards).toHaveCount(apps.length);
    await page.getByRole('button', { name: 'All', exact: true }).click();

    const target = projectBySlug('security-testing')!;
    await search.fill(target.name);
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText(target.name);

    await search.fill('no-such-project-anywhere');
    await expect(page.getByText('No projects match "no-such-project-anywhere".')).toBeVisible();
    await page.getByRole('button', { name: 'Show all projects' }).click();
    await expect(search).toHaveValue('');
    await expect(cards).toHaveCount(all.length);
  });

  test('an unknown category shows everything with All pressed', async ({ page }) => {
    await page.goto('/projects?category=nope');
    await expect(page.locator(CARDS)).toHaveCount(all.length);
    await expect(page.getByRole('button', { name: 'All', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('a category in the URL is applied on load', async ({ page }) => {
    await page.goto('/projects?category=automation');
    await expect(page.locator(CARDS)).toHaveCount(
      all.filter((p) => p.category === 'automation').length,
    );
  });
});

test.describe('projects index without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('shows every project and no filter buttons', async ({ page }) => {
    await page.goto('/projects?category=testing');
    await expect(page.locator(CARDS)).toHaveCount(all.length);
    await expect(page.getByRole('button', { name: 'Testing', exact: true })).toHaveCount(0);
  });
});

test.describe('project pages', () => {
  for (const [i, project] of all.entries()) {
    const pictures = project.cover ? [project.cover.alt] : [];
    // After the last project comes the first.
    const next = all[(i + 1) % all.length]!;

    test(`${project.slug} shows its picture, what was built and tested, and the next project`, async ({
      page,
    }) => {
      const response = await page.goto(`/projects/${project.slug}`);
      expect(response?.status()).toBe(200);
      const main = page.locator('main');
      await expect(main.locator('h1')).toHaveText(project.name);
      await expect(main).not.toContainText('`');
      const shown = main.locator('.report-top img:not([alt^="CI status"])');
      expect(await shown.evaluateAll((all) => all.map((img) => img.getAttribute('alt')))).toEqual(
        pictures,
      );
      const points = (name: string) => main.getByRole('region', { name }).getByRole('listitem');
      await expect(points('What I built')).toHaveCount(project.built.length);
      await expect(points('How I tested it')).toHaveCount(project.tested.length);
      await expect(
        page
          .getByRole('navigation', { name: 'Next project' })
          .getByRole('link', { name: next.name }),
      ).toHaveAttribute('href', `/projects/${next.slug}`);
    });
  }

  for (const { slug, name, repo } of all.filter((p) => p.repo)) {
    test(`${slug} links its public code, with its CI status and last commit`, async ({ page }) => {
      await page.goto(`/projects/${slug}`);
      const facts = page.getByRole('region', { name: 'Facts' });
      await expect(facts.getByRole('link', { name: /^Code on GitHub/ })).toHaveAttribute(
        'href',
        repo!,
      );
      await expect(facts.getByRole('img', { name: `CI status for ${name}` })).toBeVisible();
      // Test builds read the commit date from a fixture (lib/github-fixture.ts).
      await expect(facts.getByText('Last commit', { exact: true })).toBeVisible();
      await expect(facts.locator('time')).toHaveText('1 Jan 2000');
      await expect(facts.locator('time')).toHaveAttribute('datetime', '2000-01-01');
      await expect(facts.getByText('Private', { exact: true })).toHaveCount(0);
    });
  }

  for (const { slug, privateCode } of all.filter((p) => !p.repo)) {
    const code = privateCode ? ['Private'] : [];

    test(`${slug}, whose code is not public, links to no repository`, async ({ page }) => {
      await page.goto(`/projects/${slug}`);
      const main = page.locator('main');
      await expect(main.locator('a[href*="github.com"], img[src*="github.com"]')).toHaveCount(0);
      await expect(main.getByText('Last commit', { exact: true })).toHaveCount(0);
      const facts = page.getByRole('region', { name: 'Facts' });
      const row = facts
        .locator('dl > div')
        .filter({ has: page.getByText('Code', { exact: true }) });
      await expect(row.locator('dd')).toHaveText(code);
    });
  }

  // Vincent asked for its screenshot to be removed (C65): the page is words only.
  test('Roll a Restaurant is words only, on its page and on home', async ({ page, request }) => {
    await page.goto('/projects/roll-a-restaurant');
    const main = page.locator('main');
    await expect(main.locator('header, .report-top').locator('img, picture, video')).toHaveCount(0);
    // The one picture here belongs to the project it leads to.
    await expect(main.locator('img')).toHaveCount(1);
    await expect(page.getByRole('navigation', { name: 'Next project' }).locator('img')).toHaveCount(
      1,
    );

    await withoutRoom(page);
    await page.goto('/');
    const row = page.getByRole('listitem').filter({ hasText: 'Roll a Restaurant' });
    await expect(row).toHaveCount(1);
    await expect(row.locator('img')).toHaveCount(0);

    const old = await request.get('/images/projects/roll-a-restaurant/cover.jpg');
    expect(old.status()).toBe(404);
  });

  test('severity counts in the facts equal the rendered tickets', async ({ page }) => {
    const project = projectBySlug('accessibility-testing')!;
    await page.goto(`/projects/${project.slug}`);
    const facts = page.getByRole('region', { name: 'Facts' });
    for (const { severity, count } of severityCounts(project.findings)) {
      await expect(facts.getByText(new RegExp(`^${count}\\s*${severity}$`, 'i'))).toBeVisible();
      await expect(page.locator(`[data-ticket-severity="${severity}"]`)).toHaveCount(count);
    }
  });

  test('evidence opens in a dialog that traps focus and returns it', async ({ page }) => {
    await page.goto('/projects/accessibility-testing');
    await waitForHydration(page);
    const thumb = page.getByRole('button', { name: /^Enlarge image/ }).first();
    await thumb.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(thumb).toBeFocused();
  });

  test('clicking beside the picture closes the dialog and refocuses the thumbnail', async ({
    page,
  }) => {
    await page.goto('/projects/accessibility-testing');
    await waitForHydration(page);
    const thumb = page.getByRole('button', { name: /^Enlarge image/ }).first();
    await thumb.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await settleTransitions(page); // the thumbnail is still growing into the dialog
    await page.mouse.click(5, 5);
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(thumb).toBeFocused();
  });

  test('LegataLink is a team project with a live link', async ({ page }) => {
    await page.goto('/projects/legatalink');
    const facts = page.getByRole('region', { name: 'Facts' });
    await expect(facts).toContainText(/team project/i);
    await expect(facts.getByRole('link', { name: /^Live site/ })).toBeVisible();
  });

  test('a CI badge is never clipped by its placeholder, down to 320 px', async ({ page }) => {
    // Real badges run wider than the 90 px fixture ("CI | passing" is about 140 px).
    await page.route('https://github.com/**/badge.svg*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="140" height="20"><rect width="140" height="20" fill="#3fb950"/></svg>',
      }),
    );
    await page.goto('/projects/accessibility-testing');
    const badge = page.getByRole('img', { name: /^CI status/ });
    for (const width of [320, 768, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(badge).toBeVisible();
      // Compare the image with its wrapper: the wrapper's shimmer pseudo-element inflates
      // scrollWidth while it slides (WebKit counts it).
      const clipped = await badge.evaluate((img) => {
        const box = img.closest('.skeleton')!.getBoundingClientRect();
        const image = img.getBoundingClientRect();
        return image.right > box.right + 1 || image.left < box.left - 1;
      });
      expect(clipped, `at ${width} px`).toBe(false);
    }
  });

  // A picture that lands here has just flown from the page before: a turn of its own would bend it.
  test('the picture a project opens on does not turn in', async ({ page }) => {
    await page.goto(`/projects/${all[0]!.slug}`);
    await expect(page.locator('.report-shot .screen')).toHaveCSS('animation-name', 'none');
  });
});

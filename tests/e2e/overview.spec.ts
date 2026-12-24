import { expect, test, type Page } from '../helpers/test';
import { focusEntirelyObscured } from '../helpers/a11y';
import { waitForHydration } from '../helpers/hydration';
import { tabKey } from '../helpers/keys';
import { bringToCentre, pointAt } from '../helpers/pointer';
import { roomSettled, withoutRoom } from '../helpers/room';
import { settleTransitions } from '../helpers/transitions';
import { onStage, projectsInOrder } from '../../src/lib/content';
import { profile } from '../../src/content';

// The home page (C65) where the room is not drawn: the page is complete without it. The room itself is in
// room.spec.
test.beforeEach(({ page }) => withoutRoom(page));

const projects = projectsInOrder();
// The order on the page: the ones with a screen, then the rest as rows.
const listed = [...projects.filter(onStage), ...projects.filter((project) => !onStage(project))];

const linkTo = (page: Page, slug: string) => page.locator(`a[href="/projects/${slug}"]`);

async function openHome(page: Page) {
  await page.goto('/');
  await roomSettled(page, 'none');
}

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe('the first view', () => {
  test('the name is the one h1 and reads in full to assistive tech', async ({ page }) => {
    await openHome(page);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveAccessibleName(profile.fullName);
    await expect(page.getByText(profile.headline, { exact: true })).toBeInViewport({ ratio: 1 });
    // Crawlers and copy read the text itself, so the words must not run together.
    const text = await page.locator('h1').evaluate((el) => el.textContent!.replace(/\s+/g, ' '));
    expect(text.trim()).toBe(profile.fullName);
  });

  test('never scrolls sideways, even before the font arrives', async ({ page }) => {
    await page.route(/\.woff2?(\?|$)/, (route) => route.abort());
    await page.setViewportSize({ width: 320, height: 800 });
    await openHome(page);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });

  for (const width of [320, 768, 1280, 1920]) {
    test(`fits a window ${width}px wide without spilling`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openHome(page);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    });
  }

  test('shows the nearest projects as decoration, without waiting for them', async ({ page }) => {
    await openHome(page);
    const pictures = page.locator('.stage img');
    await expect(pictures).toHaveCount(3);
    for (const picture of await pictures.all()) await expect(picture).toHaveAttribute('alt', '');
    await expect(page.locator('.stage')).toHaveAttribute('aria-hidden', 'true');
    // Safari never loads a waiting picture that is turned in space.
    for (const picture of await pictures.all()) {
      await expect
        .poll(() =>
          picture.evaluate((img: HTMLImageElement) => (img.complete ? img.naturalWidth : 0)),
        )
        .toBeGreaterThan(0);
    }
    // The nearest one is the largest: it comes before the others.
    await expect(pictures.last()).toHaveAttribute('fetchpriority', 'high');
  });
});

test.describe('projects', () => {
  test('lists every project once, by name and one short line, each linking to its page', async ({
    page,
  }) => {
    await openHome(page);
    const headings = page.locator('main').getByRole('heading', { level: 3 });
    await expect(headings).toHaveText(listed.map((project) => project.name));
    for (const { name, slug, line } of listed) {
      await expect(linkTo(page, slug)).toHaveCount(1);
      await expect(linkTo(page, slug)).toHaveAccessibleName(new RegExp(name));
      await expect(page.locator('main').getByText(line, { exact: true })).toHaveCount(1);
    }
    await expect(page.getByRole('link', { name: `See all ${projects.length}` })).toHaveAttribute(
      'href',
      '/projects',
    );
  });

  test('a project with a picture shows it, in its own shape', async ({ page }) => {
    await openHome(page);
    const pictured = listed.flatMap(({ slug, cover }) => (cover ? [{ slug, cover }] : []));
    expect(pictured.length).toBeGreaterThan(0);
    for (const { slug, cover } of pictured) {
      const image = page
        .getByRole('listitem')
        .filter({ has: linkTo(page, slug) })
        .locator('img');
      await expect(image).toHaveCount(1);
      await expect(image).toHaveAttribute('src', new RegExp(encodeURIComponent(cover.src)));
      await expect(image).toHaveAttribute('alt', cover.alt);
      await image.scrollIntoViewIfNeeded();
      await expect
        .poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth))
        .toBeGreaterThan(0);
      const ratio = await image.evaluate((el) => el.clientWidth / el.clientHeight);
      expect(ratio).toBeCloseTo(cover.width / cover.height, 1);
    }
  });

  // Vincent asked for its screenshot to be taken out (C65): words only, wherever it appears.
  test('Roll a Restaurant has no picture anywhere', async ({ page, request }) => {
    const project = projects.find(({ slug }) => slug === 'roll-a-restaurant')!;
    expect(project.cover).toBeUndefined();
    expect(project.evidence).toEqual([]);
    for (const path of ['/', '/projects', `/projects/${project.slug}`]) {
      await page.goto(path);
      await expect(page.locator('main')).toContainText(project.name);
      expect(await page.content(), path).not.toMatch(
        /images(\/|%2F)projects(\/|%2F)roll-a-restaurant/,
      );
      const entry = page
        .getByRole('listitem')
        .filter({ has: page.getByRole('heading', { name: project.name, exact: true }) });
      await expect(entry.getByRole('img')).toHaveCount(0);
    }
    const picture = await request.get(`/images/projects/${project.slug}/cover.jpg`);
    expect(picture.status()).toBe(404);
  });

  // Twelve names and lines, the job and the email come to about 230 words, those for screen readers
  // included. The budget leaves room for one more project, not for a paragraph.
  test('home stays short: under 260 words', async ({ page }) => {
    await openHome(page);
    const words = (await page.locator('main').innerText()).match(/\S+/g) ?? [];
    expect(words.length).toBeLessThan(260);
  });

  test('projects stand less than a screen apart', async ({ page }) => {
    await openHome(page);
    const tops = await page
      .locator('[data-stop="screen"]')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top / window.innerHeight));
    expect(tops).toHaveLength(projects.filter(onStage).length);
    for (const [i, top] of tops.slice(1).entries()) expect(top - tops[i]!).toBeLessThan(1);
  });

  for (const { name, slug } of [listed[0]!, listed.at(-1)!]) {
    test(`the link of ${name} opens its page`, async ({ page }) => {
      await openHome(page);
      await linkTo(page, slug).click();
      await expect(page).toHaveURL(new RegExp(`/projects/${slug}$`));
      await expect(page.locator('h1')).toHaveText(name);
    });
  }

  test('Back returns to the project that was opened', async ({ page }) => {
    await openHome(page);
    await waitForHydration(page);
    const { slug, name } = listed[8]!;
    const link = linkTo(page, slug);
    await bringToCentre(link);
    const before = (await link.boundingBox())!.y;
    await link.click();
    // Nobody goes back before the page they opened is there.
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await settleTransitions(page);
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await roomSettled(page, 'none');
    await expect
      .poll(async () => Math.abs((await link.boundingBox())!.y - before))
      .toBeLessThanOrEqual(40);
  });

  test('every project shows a focus ring on screen when it is tabbed to', async ({
    page,
    browserName,
  }) => {
    await openHome(page);
    await waitForHydration(page);
    await page.locator('main').focus();
    const paths = listed.map(({ slug }) => `/projects/${slug}`);
    // Between the two lists stands the link to all of them.
    paths.splice(projects.filter(onStage).length, 0, '/projects');
    for (const path of paths) {
      await page.keyboard.press(tabKey(browserName));
      const link = page.locator(`main a[href="${path}"]`);
      await expect(link).toBeFocused();
      await expect(link).toHaveCSS('outline-style', 'solid');
      await expect(link).toHaveCSS('outline-width', '2px');
      await expect(link).toBeInViewport();
      expect(await focusEntirelyObscured(page), path).toBe(false);
    }
  });

  test.describe('with a mouse', () => {
    test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

    for (const [kind, selector] of [
      ['large', '.scene-shot'],
      ['small', '.row-shot'],
    ] as const) {
      test(`clicking a ${kind} picture opens its project`, async ({ page }) => {
        await openHome(page);
        await waitForHydration(page);
        // The link's overlay covers the picture, so this clicks the spot, not the picture element.
        const picture = page.locator(selector).first();
        await bringToCentre(picture);
        const href = await picture.evaluate((el) =>
          el.closest('li')!.querySelector('a')!.getAttribute('href'),
        );
        const box = (await picture.boundingBox())!;
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        await expect(page).toHaveURL(new RegExp(`${href}$`));
      });
    }

    test('a row answers the pointer with an underline', async ({ page }) => {
      await openHome(page);
      const row = page.locator('.row').first();
      const line = row.locator('.sweep-line');
      await expect(line).toHaveCSS('background-size', '0px 1px');
      await pointAt(page, row.getByRole('link'));
      await expect(line).toHaveCSS('background-size', '100% 1px');
    });
  });
});

test.describe('work and contact', () => {
  test('the job is one general section that leads to /work', async ({ page }) => {
    await openHome(page);
    const section = page.getByRole('region', { name: profile.company });
    await expect(section).toContainText(profile.role);
    await expect(section.getByRole('link')).toHaveCount(1);
    await expect(section.getByRole('link')).toHaveAttribute('href', '/work');
    // The client case studies were withdrawn (C65).
    await expect(page.locator('a[href*="/work/"]')).toHaveCount(0);
  });

  test('contact gives the email, a copy button and the CV', async ({ page }) => {
    await openHome(page);
    const section = page.getByRole('region', { name: 'Contact' });
    await expect(section.getByRole('link', { name: profile.email })).toHaveAttribute(
      'href',
      `mailto:${profile.email}`,
    );
    await expect(section.getByRole('button', { name: 'Copy email' })).toBeVisible();
    const cv = section.getByRole('link', { name: 'Download CV' });
    await expect(cv).toHaveAttribute('href', profile.cvPdf);
    await expect(cv).toHaveAttribute('download');
  });

  test('home ends with the email on screen, and GitHub under it', async ({ page }) => {
    await openHome(page);
    await page.evaluate(() =>
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }),
    );
    await expect(page.locator('main').getByRole('link', { name: profile.email })).toBeInViewport({
      ratio: 1,
    });
    await expect(
      page.locator('[data-site-footer]').getByRole('link', { name: 'GitHub' }),
    ).toBeInViewport({ ratio: 1 });
  });
});

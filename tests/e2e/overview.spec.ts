import { expect, test, type Page } from '../helpers/test';
import { sameColour, srgb } from '../helpers/colour';
import { bringToCentre, pointAt } from '../helpers/pointer';
import { approvedCaseStudies, projectsInOrder } from '../../src/lib/content';
import { profile } from '../../src/content';
import { waitForHydration } from '../helpers/hydration';
import { tabKey } from '../helpers/keys';

// The home page (C51): the name as the poster, then the work as lists of big names, then contact.

const projectsRegion = (page: Page) => page.getByRole('region', { name: 'Projects', exact: true });

test.describe('poster', () => {
  test('the name is the one h1 and reads in full to assistive tech', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveAccessibleName(profile.fullName);
    await expect(page.locator('[data-poster]')).toContainText(profile.headline);
    // Crawlers and copy read the text itself, so the words must not run together.
    const text = await page.locator('h1').evaluate((el) => el.textContent!.replace(/\s+/g, ' '));
    expect(text.trim()).toBe(profile.fullName);
  });

  test('never scrolls sideways, even before the poster font arrives', async ({ page }) => {
    await page.route(/\.woff2?(\?|$)/, (route) => route.abort());
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/');
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);
  });

  for (const width of [320, 768, 1280, 1920]) {
    test(`fills the page without spilling at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      // Measure the settled poster: while its letters lean in they are briefly wider (C52).
      await page
        .locator('h1.poster')
        .evaluate((h1) =>
          Promise.all(h1.getAnimations({ subtree: true }).map((animation) => animation.finished)),
        );
      const fit = await page.locator('h1.poster').evaluate((h1) => {
        const box = h1.getBoundingClientRect();
        const lines = [...h1.querySelectorAll(':scope > span:not(.sr-only)')].map((span) => {
          const range = document.createRange();
          range.selectNodeContents(span);
          const { left, right } = range.getBoundingClientRect();
          return { left, right };
        });
        return { left: box.left, right: box.right, width: box.width, lines };
      });
      expect(fit.lines).toHaveLength(2);
      for (const line of fit.lines) {
        expect(line.left).toBeGreaterThanOrEqual(fit.left - 1);
        expect(line.right).toBeLessThanOrEqual(fit.right + 1);
      }
      // A poster, not a heading: the first line takes most of the width at every size.
      expect(fit.lines[0]!.right - fit.lines[0]!.left).toBeGreaterThan(fit.width * 0.8);
    });
  }

  test('the details give the practice and the place, and nothing twice', async ({ page }) => {
    await page.goto('/');
    const poster = page.locator('[data-poster]');
    await expect(poster.locator('.poster-details')).toContainText(profile.location);
    expect((await poster.innerText()).split(profile.role)).toHaveLength(2);
  });
});

test.describe('projects', () => {
  // C64: the ones with a screenshot are shown by it, the rest by name.
  const shown = projectsInOrder().filter((project) => project.evidence.length > 0);
  const listed = [...shown, ...projectsInOrder().filter((p) => p.evidence.length === 0)];

  test('lists every project once with one short line, each linking to its report', async ({
    page,
  }) => {
    await page.goto('/');
    const section = projectsRegion(page);
    const headings = section.getByRole('heading', { level: 3 });
    await expect(headings).toHaveCount(listed.length);
    for (const [i, project] of listed.entries()) {
      await expect(headings.nth(i)).toHaveAccessibleName(project.name);
      await expect(headings.nth(i).getByRole('link')).toHaveAttribute(
        'href',
        `/projects/${project.slug}`,
      );
      await expect(section.locator('.work-row-line').nth(i)).toHaveText(project.line);
    }
  });

  test('a project with a screenshot shows it whole', async ({ page }) => {
    await page.goto('/');
    const images = projectsRegion(page).locator('.work-shot img');
    await expect(images).toHaveCount(shown.length);
    for (const [i, project] of shown.entries()) {
      const image = images.nth(i);
      const shot = project.evidence[0]!;
      await image.scrollIntoViewIfNeeded();
      await expect(image).toHaveAttribute('alt', shot.alt);
      const ratio = await image.evaluate((el) => el.clientWidth / el.clientHeight);
      expect(ratio).toBeCloseTo(shot.width / shot.height, 1);
    }
  });

  test('home stays short: under 160 words', async ({ page }) => {
    await page.goto('/');
    const words = (await page.locator('main').innerText()).match(/\S+/g) ?? [];
    expect(words.length).toBeLessThan(160);
  });

  test('a row takes you to its report', async ({ page }) => {
    await page.goto('/');
    const first = projectsInOrder()[0]!;
    await projectsRegion(page).getByRole('link', { name: first.name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/projects/${first.slug}$`));
    await expect(page.locator('h1')).toHaveText(first.name);
  });

  test.describe('with a mouse', () => {
    test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

    test('a row takes the accent on hover', async ({ page }) => {
      await page.goto('/');
      const row = projectsRegion(page).locator('.work-row').first();
      await pointAt(page, row.getByRole('link'));
      const accent = await page.evaluate(() => {
        const el = document.createElement('span');
        el.style.color = 'var(--accent)';
        document.body.append(el);
        const rgb = getComputedStyle(el).color;
        el.remove();
        return rgb;
      });
      await expect
        .poll(() => row.getByRole('link').evaluate((el) => getComputedStyle(el).color))
        .toBe(accent);
    });

    test('clicking anywhere on a hovered row opens its report', async ({ page }) => {
      await page.goto('/');
      const row = projectsRegion(page).locator('.work-row').first();
      const href = (await row.getByRole('link').getAttribute('href'))!;
      await pointAt(page, row.getByRole('link'));
      // The short line sits under the link's overlay; once hovered it must still be covered.
      const box = (await row.locator('.work-row-line').boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await expect(page).toHaveURL(new RegExp(`${href}$`));
    });

    test('clicking a screenshot opens its report', async ({ page }) => {
      await page.goto('/');
      // The link's overlay covers the picture, so this clicks the spot, not the picture element.
      const frame = projectsRegion(page).locator('.work-shot-frame').first();
      await bringToCentre(frame);
      const box = (await frame.boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await expect(page).toHaveURL(new RegExp(`/projects/${shown[0]!.slug}$`));
    });

    test('keyboard focus nudges a row the same way', async ({ page, browserName }) => {
      await page.goto('/');
      const section = projectsRegion(page);
      await section.locator('.work-shot').last().getByRole('link').focus();
      await page.keyboard.press(tabKey(browserName));
      const first = section.locator('.work-row').first();
      await expect(first.getByRole('link')).toBeFocused();
      await expect(first.locator('.work-row-line')).not.toHaveCSS('translate', 'none');
    });
  });

  // C54 B10: the CSS hover itself, tested without the pointer helper: under reduced motion there is no
  // smooth scrolling and no rise, so a plain hover is exact.
  test.describe('with a mouse, reduced motion', () => {
    test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

    test('a plain hover nudges a row', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      const row = projectsRegion(page).locator('.work-row').first();
      await row.getByRole('link').hover();
      await expect(row.locator('.work-row-line')).not.toHaveCSS('translate', 'none');
    });
  });
});

test.describe('client work and contact', () => {
  test('client work lists each approved case study', async ({ page }) => {
    await page.goto('/');
    const section = page.getByRole('region', { name: 'Client work' });
    for (const study of approvedCaseStudies()) {
      await expect(section.getByRole('link', { name: study.title, exact: true })).toHaveAttribute(
        'href',
        `/work/${study.slug}`,
      );
    }
  });

  test('the footer follows the Contact band with no gap', async ({ page }) => {
    await page.goto('/');
    const gap = await page.evaluate(() => {
      const band = document.querySelector('.contact-sheet')!.getBoundingClientRect();
      return (
        document.querySelector('[data-site-footer]')!.getBoundingClientRect().top - band.bottom
      );
    });
    expect(Math.abs(gap)).toBeLessThanOrEqual(1);
  });

  test('contact gives the email, a copy button, the CV and GitHub', async ({ page }) => {
    await page.goto('/');
    const section = page.getByRole('region', { name: 'Contact' });
    await expect(section.getByRole('link', { name: profile.email })).toHaveAttribute(
      'href',
      `mailto:${profile.email}`,
    );
    await expect(section.getByRole('button', { name: 'Copy email' })).toBeVisible();
    const cv = section.getByRole('link', { name: 'Download CV' });
    await expect(cv).toHaveAttribute('href', profile.cvPdf);
    await expect(cv).toHaveAttribute('download');
    await expect(section.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
      'href',
      profile.github,
    );
  });
});

test.describe('the ending', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test('Contact is set in the other theme', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await waitForHydration(page);
    const contact = page.getByRole('region', { name: 'Contact' });
    const bg = () => contact.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(sameColour(await srgb(page, await bg()), [21, 28, 38])).toBe(true);
    // Set by its tokens, never by a colour filter over the page's own.
    expect(await contact.evaluate((el) => getComputedStyle(el).filter)).toBe('none');
    await page.locator('[data-site-header]').getByRole('button', { name: 'Dark theme' }).click();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await expect
      .poll(async () => sameColour(await srgb(page, await bg()), [239, 233, 222]))
      .toBe(true);
  });
});

import { expect, test } from '../helpers/test';
import { profile } from '../../src/content';
import { FOOTER_NAV, PRIMARY_NAV } from '../../src/lib/nav';
import { footerNavItems, navItems, primaryNavItems } from '../../src/lib/nav-items';
import { waitForHydration } from '../helpers/hydration';
import { tabKey } from '../helpers/keys';
import { withoutRoom } from '../helpers/room';

// The shell around every page (C51, C65): a top bar, the page, and a short footer.

const MOBILE = { width: 375, height: 812 };
const DESKTOP = { width: 1280, height: 800 };

test.beforeEach(async ({ page }) => {
  await withoutRoom(page);
});

test.describe('every route', () => {
  for (const { href, label } of navItems()) {
    test(`${label} (${href}) renders one h1 and one main`, async ({ page }) => {
      const response = await page.goto(href);
      expect(response?.status()).toBe(200);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('main')).toHaveCount(1);
    });
  }
});

test('skip link is the first tab stop and moves focus to main', async ({ page, browserName }) => {
  await page.goto('/about');
  await page.keyboard.press(tabKey(browserName));
  await expect(page.locator(':focus')).toHaveText('Skip to content');
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
});

test.describe('top bar', () => {
  test.use({ viewport: DESKTOP, isMobile: false, hasTouch: false });

  test('links the name home and lists the main pages, nothing more', async ({ page }) => {
    await page.goto('/about');
    const header = page.locator('[data-site-header]');
    await expect(header.getByRole('link', { name: profile.fullName })).toHaveAttribute('href', '/');
    const nav = header.getByRole('navigation', { name: 'Site' });
    await expect(nav.getByRole('link')).toHaveText(primaryNavItems().map((item) => item.label));
    expect(PRIMARY_NAV.map((item) => item.label)).toEqual([
      'Projects',
      'Work',
      'About',
      'Resume',
      'Contact',
    ]);
  });

  test('marks the page you are on, including inside a section', async ({ page }) => {
    await page.goto('/projects/accessibility-testing');
    const nav = page.locator('[data-site-header]').getByRole('navigation', { name: 'Site' });
    await expect(nav.getByRole('link', { name: 'Projects' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(nav.locator('[aria-current]')).toHaveCount(1);
  });

  // The bar is sticky, so a jump to a part of the page must stop below it.
  for (const target of ['/projects/accessibility-testing#findings', '/quality#gates']) {
    test(`a jump to ${target} lands clear of the bar`, async ({ page }) => {
      // A low window, so the page is long enough to bring its last part up to the bar.
      const height = 540;
      await page.setViewportSize({ width: DESKTOP.width, height });
      await page.goto(target);
      await waitForHydration(page);
      const gap = () =>
        page.evaluate(() => {
          const bar = document.querySelector('[data-site-header]')!.getBoundingClientRect();
          return document.querySelector(location.hash)!.getBoundingClientRect().top - bar.bottom;
        });
      await expect.poll(gap).toBeGreaterThanOrEqual(0);
      // Beside the bar, not somewhere further down the page.
      await expect.poll(gap).toBeLessThan(height / 4);
    });
  }

  test('the scrollbar keeps its room, so opening a dialog never shifts the page', async ({
    page,
  }) => {
    await page.goto('/about');
    await expect(page.locator('html')).toHaveCSS('scrollbar-gutter', 'stable');
  });
});

test.describe('footer', () => {
  test('every route shows the name and links the other pages and GitHub', async ({ page }) => {
    test.slow(); // every route
    expect(FOOTER_NAV.map((item) => item.label)).toEqual(['Skills', 'Notes', 'Quality']);
    const expected = [
      ...footerNavItems().map((item) => [item.label, item.href]),
      ['GitHub', profile.github],
    ];
    for (const { href } of navItems()) {
      await page.goto(href);
      const footer = page.locator('[data-site-footer]');
      await expect(footer, href).toContainText(profile.fullName);
      const links = await footer
        .getByRole('link')
        .evaluateAll((els) => els.map((el) => [el.textContent, el.getAttribute('href')]));
      expect(links, href).toEqual(expected);
    }
  });
});

test.describe('phone menu', () => {
  test.use({ viewport: MOBILE });

  test('Menu opens the site menu, Escape closes it and focus goes back', async ({ page }) => {
    await page.goto('/');
    await waitForHydration(page);
    const header = page.locator('[data-site-header]');
    await expect(header.getByRole('navigation', { name: 'Site' })).toBeHidden();
    const menu = header.getByRole('button', { name: 'Menu', exact: true });
    await menu.click();
    const dialog = page.getByRole('dialog', { name: 'Site menu' });
    await expect(dialog).toBeVisible();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    // Focus moves into the menu and Tab wraps inside it.
    await expect(dialog.getByRole('button', { name: 'Close menu' })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(dialog.locator(':focus')).toHaveCount(1);
    for (const item of [...primaryNavItems(), ...footerNavItems()]) {
      await expect(dialog.getByRole('link', { name: item.label, exact: true })).toBeVisible();
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(menu).toBeFocused();
  });

  test('choosing a page closes the menu and goes there', async ({ page }) => {
    await page.goto('/');
    await waitForHydration(page);
    await page
      .locator('[data-site-header]')
      .getByRole('button', { name: 'Menu', exact: true })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Site menu' });
    await dialog.getByRole('link', { name: 'About', exact: true }).click();
    await expect(page).toHaveURL(/\/about$/);
    await expect(dialog).toBeHidden();
  });
});

test.describe('removed parts stay removed', () => {
  test.use({ viewport: DESKTOP, isMobile: false, hasTouch: false });

  test('no status bar, bug hunt, test runner or command palette', async ({ page }) => {
    await page.goto('/');
    await waitForHydration(page);
    await expect(
      page.locator('[data-statusbar], [data-topbar], [data-scroll-progress], [data-runner-panel]'),
    ).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: /Light switch|Bug hunt|Run tests|Search/ }),
    ).toHaveCount(0);
    await page.keyboard.press('ControlOrMeta+k');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  // C65: the poster look, its first-visit intro and its page sheet are gone.
  test('no intro, poster, paper grain or split letters', async ({ page }) => {
    for (const path of ['/', '/work', '/projects']) {
      await page.goto(path);
      await waitForHydration(page);
      await expect(
        page.locator(
          '[data-intro], [data-paper-grain], .poster, .letter, .work-row, .contact-sheet, .theme-flip',
        ),
        path,
      ).toHaveCount(0);
    }
  });
});

test.describe('not found', () => {
  test('unknown route returns the custom 404 with links back', async ({ page }) => {
    const response = await page.goto('/does-not-exist');
    expect(response?.status()).toBe(404);
    await expect(page.locator('h1')).toHaveCount(1);
    const main = page.locator('main');
    await expect(main.getByRole('link', { name: 'Home' })).toBeVisible();
    await expect(main.getByRole('link', { name: 'Projects' })).toBeVisible();
  });

  test('unknown project slug returns 404', async ({ page }) => {
    const response = await page.goto('/projects/anything');
    expect(response?.status()).toBe(404);
  });
});

import { expect, type Page } from '@playwright/test';

/**
 * Waits until the page is ready to use: React has hydrated it, and smooth scrolling has started
 * wherever it runs (a fine pointer with motion allowed). The light switch only exposes
 * aria-pressed once hydrated, and it is in the page at every viewport, so it is a reliable signal.
 * Smooth scrolling starts when the browser is idle, a moment later; acting before it races the page's
 * own setup (on CI a click in that moment once failed to navigate, C53). Tests that inject DOM or need
 * client state must wait for this: on slow machines hydration can discard nodes added before it ends.
 * Home also decides whether it draws its room (C65): without one the projects stand closer together, so
 * nothing below the first view is in its place before that. A test that holds the room back says so.
 */
export async function waitForHydration(page: Page, { roomHeld = false } = {}) {
  await expect(
    page.locator('[data-site-header] button[aria-pressed]').filter({ hasText: 'Lights' }).first(),
  ).toHaveAttribute('aria-pressed', /^(true|false)$/);
  await page.waitForFunction(
    () =>
      document.documentElement.classList.contains('lenis') ||
      !matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)').matches,
  );
  if (roomHeld) return;
  await page.waitForFunction(
    () => !document.querySelector('.room-view') || document.documentElement.dataset.room,
  );
}

import type { Page } from '@playwright/test';

/**
 * Opens every later page in one theme, as a returning visitor would. Dark is the site's default
 * whatever the system says (C65), so `colorScheme` picks nothing. The key is stored only when it is
 * missing: init scripts run again on reload, and must not undo a theme the test has switched to.
 */
export async function startInTheme(page: Page, theme: 'light' | 'dark') {
  await page.addInitScript((value) => {
    try {
      if (!localStorage.getItem('theme')) localStorage.setItem('theme', value);
    } catch {
      // No storage on this page (about:blank).
    }
  }, theme);
}

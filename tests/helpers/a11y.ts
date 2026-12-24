import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, type TestInfo } from '@playwright/test';
import { contrastBehind } from './contrast';
import { bringToCentre } from './pointer';
import { roomStill } from './room';

export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Checks that the page really wears the theme: `colorScheme` alone picks nothing (C65). */
export async function expectTheme(page: Page, theme: 'light' | 'dark') {
  await expect(page.locator('html')).toHaveClass(new RegExp(`(^|\\s)${theme}(\\s|$)`));
}

/**
 * Layers that change no colour behind a word, but make axe give up on the word and file it as
 * "incomplete". They are off during the scan, so axe judges those words like any other.
 */
const NOT_BEHIND_WORDS = `
  /* Underlines, drawn as a 1 px gradient at the foot of the word. */
  .sweep > span, .sweep-line, .email { background-image: none !important; }
  /* Empty boxes that make a larger area one link. */
  .lift-link::after, .scene-link::after, .hit-area::before { content: none !important; }
  /* Rows that come up along the scroll overlap each other on the way: put them in their place. */
  .row, .points > li, .folds > *, .skill-group { animation: none !important; }
  /* A table wider than a phone is cut off by the box it scrolls in: let its cells wrap instead. */
  main table { min-width: 0 !important; }
  /* The empty layer over /projects where cards that were filtered out shrink away. */
  [inert]:empty { display: none !important; }
  /* The bar's words stand on the solid part of its fade (measured in a11y/routes.spec). */
  [data-site-header] { background: var(--bg) !important; }
  [data-site-header]::before { content: none !important; }
  /* While words are measured (helpers/contrast.ts), the words around them are not what they stand on. */
  html:has([data-measured]) * {
    -webkit-text-fill-color: transparent !important;
    text-decoration-line: none !important;
  }
`;

/**
 * Ends every movement that runs on its own; what moves along the scroll stays where the scroll put it.
 * A movement that ends can start the next one, so it looks again until a frame passes with none. The
 * page is drawn in its final place two frames later.
 */
async function finishMotion(page: Page) {
  await page.waitForFunction(() => {
    const running = document
      .getAnimations()
      .filter(
        (animation) =>
          animation.timeline === document.timeline &&
          animation.playState === 'running' &&
          animation.effect?.getComputedTiming().endTime !== Infinity,
      );
    running.forEach((animation) => animation.finish());
    return running.length === 0;
  });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

/**
 * Scans the page with axe (spec 12.3) and attaches the full JSON to the report. No word is skipped:
 * where axe cannot tell the colour behind one (a gradient, a picture, a box that overlaps it), the
 * contrast is measured from the pixels instead. `within` limits the scan to an open dialog or list,
 * because what it covers cannot be read. With `room`, it waits until the camera has caught up.
 */
export async function expectNoViolations(
  page: Page,
  testInfo: TestInfo,
  { within, room = false }: { within?: string; room?: boolean } = {},
) {
  await finishMotion(page);
  const layers = await page.addStyleTag({ content: NOT_BEHIND_WORDS });
  const builder = new AxeBuilder({ page }).withTags(WCAG_TAGS);
  const results = await (within ? builder.include(within) : builder).analyze();
  await testInfo.attach('axe-results.json', {
    body: JSON.stringify(results, null, 2),
    contentType: 'application/json',
  });
  const defects = results.violations.map(
    (v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
  const unjudged = results.incomplete.filter((r) => r.id === 'color-contrast');
  for (const node of unjudged.flatMap((r) => r.nodes)) {
    const target = node.target.join(' ');
    const needed = Number.parseFloat(node.any[0]?.data?.expectedContrastRatio ?? '4.5');
    const words = page.locator(target);
    await bringToCentre(words);
    if (room) await roomStill(page);
    const ratio = await contrastBehind(page, words);
    if (ratio < needed) {
      defects.push(`contrast measured at ${ratio.toFixed(2)}:1, needs ${needed}:1: ${target}`);
    }
  }
  await layers.evaluate((el) => (el as Element).remove());
  expect(defects).toEqual([]);
}

/** Port of isFocusEntirelyObscured() from accessibility-testing (SC 2.4.11, no axe rule). */
export async function focusEntirelyObscured(page: Page): Promise<boolean> {
  return page.evaluate(async () => {
    // Let the browser finish scrolling the newly focused element into view first: something truly
    // hidden stays hidden, but a scroll still in progress is not a defect (C54, seen on CI WebKit).
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const el = document.activeElement;
    if (!el || el === document.body) return false;
    const r = el.getBoundingClientRect();
    // Focus somewhere off screen (moved by a transform the browser can't scroll to) is hidden too (C54).
    if (r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) return true;
    const points = [
      [r.left + r.width / 2, r.top + r.height / 2],
      [r.left + 1, r.top + 1],
      [r.right - 1, r.top + 1],
      [r.left + 1, r.bottom - 1],
      [r.right - 1, r.bottom - 1],
    ];
    return points.every(([x, y]) => {
      const hit = document.elementFromPoint(x!, y!);
      return hit !== null && hit !== el && !el.contains(hit);
    });
  });
}

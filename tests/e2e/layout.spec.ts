import { expect, test, type Page } from '../helpers/test';
import { visibleNotes } from '../../src/content/notes';
import type { Project } from '../../src/content/schema';
import { projectsInOrder } from '../../src/lib/content';
import { navItems } from '../../src/lib/nav-items';
import { waitForHydration } from '../helpers/hydration';
import { bringToCentre, pointAt } from '../helpers/pointer';
import { roomSettled, withoutRoom, withRoom } from '../helpers/room';
import { startInTheme } from '../helpers/theme';

const EVERY_ROUTE = [
  ...navItems().map((item) => item.href),
  ...projectsInOrder().map((project) => `/projects/${project.slug}`),
  ...visibleNotes().map((note) => `/notes/${note.slug}`),
  '/this-page-does-not-exist',
];

/** A small phone, a phone, a tablet, a small laptop, a laptop and a desktop. */
const SIZES = [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];

/**
 * Walks the whole page a screen at a time, as parts move with the scroll, and reports any sideways
 * scroll and any text that reaches past a side of the page. A page never scrolls to its left, so text
 * cut there widens nothing and only this finds it. Tables scroll inside their own region.
 */
async function pastTheSides(): Promise<string[]> {
  const root = document.documentElement;
  const found = new Set<string>();
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  const inOwnScroller = (el: Element) => {
    for (let node: Element | null = el; node && node !== document.body; node = node.parentElement)
      if (/auto|scroll/.test(getComputedStyle(node).overflowX)) return true;
    return false;
  };
  const texts: Text[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const el = walker.currentNode.parentElement!;
    if (!walker.currentNode.textContent!.trim()) continue;
    if (el.closest('script, style, noscript, .sr-only') || !el.checkVisibility()) continue;
    if (!inOwnScroller(el)) texts.push(walker.currentNode as Text);
  }
  const range = document.createRange();
  const step = root.clientHeight * 0.75;
  for (let top = 0; ; top += step) {
    window.scrollTo({ top, behavior: 'instant' });
    await frame();
    await frame();
    const over = root.scrollWidth - root.clientWidth;
    if (over > 0) found.add(`scrolls sideways by ${over} px`);
    for (const text of texts) {
      range.selectNodeContents(text);
      const box = range.getBoundingClientRect();
      if (!box.width || box.bottom < 0 || box.top > root.clientHeight) continue;
      if (box.left < -1 || box.right > root.clientWidth + 1)
        found.add(
          `"${text.textContent!.trim().slice(0, 40)}" from ${Math.round(box.left)} to ${Math.round(box.right)} px`,
        );
    }
    if (top + root.clientHeight >= root.scrollHeight - 1) break;
  }
  return [...found];
}

/** Opens a page in a theme and waits until it stands still. Home decides about its room first. */
async function arrive(page: Page, route: string, theme: 'dark' | 'light', room: 'open' | 'none') {
  await (room === 'open' ? withRoom : withoutRoom)(page);
  await startInTheme(page, theme);
  await page.goto(route);
  await waitForHydration(page);
  await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${theme}\\b`));
  if (route === '/') await roomSettled(page, room);
}

for (const theme of ['dark', 'light'] as const) {
  test.describe(`${theme} theme`, () => {
    for (const route of EVERY_ROUTE) {
      test(`${route} keeps inside its sides from 320 to 1920 px`, async ({ page }) => {
        await arrive(page, route, theme, 'none');
        for (const size of SIZES) {
          await page.setViewportSize(size);
          expect(await page.evaluate(pastTheSides), `at ${size.width} px`).toEqual([]);
        }
      });
    }

    test.describe('with the room open', () => {
      test.use({ deviceScaleFactor: 1 }); // drawn in software here: more pixels only cost time

      test('/ keeps inside its sides from 320 to 1920 px', async ({ page }) => {
        test.slow();
        await arrive(page, '/', theme, 'open');
        for (const size of SIZES) {
          await page.setViewportSize(size);
          expect(await page.evaluate(pastTheSides), `at ${size.width} px`).toEqual([]);
        }
      });
    });
  });
}

/**
 * Every box a visitor can see (a border all round, or a ground of its own) must hold its text and its
 * parts. Scroll containers are exempt, since scrolling is how they hold it, and so is anything not on
 * show: inert faces, closed disclosures and screen-reader-only text.
 */
function escapes() {
  const shown = (el: Element) => {
    if (el.closest('.sr-only, [hidden], [inert], dialog:not([open])')) return false;
    const closed = el.closest('details:not([open])');
    if (closed && closed !== el && !el.closest('summary')) return false;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    const rect = el.getBoundingClientRect();
    return rect.width >= 2 && rect.height >= 2;
  };
  const name = (el: Element) =>
    `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 40)}"`;
  const spills: string[] = [];
  let boxes = 0;
  const range = document.createRange();
  for (const box of document.querySelectorAll('main *, [data-site-header] *')) {
    if (!box.childNodes.length || box.closest('svg') || !shown(box)) continue;
    const style = getComputedStyle(box);
    const bordered = ['top', 'right', 'bottom', 'left'].every(
      (side) => parseFloat(style.getPropertyValue(`border-${side}-width`)) > 0,
    );
    const filled = !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(style.backgroundColor);
    const scrolls = [style.overflowX, style.overflowY].some((v) => v === 'auto' || v === 'scroll');
    // Code runs inside a line and wraps with it; it is not a box.
    if ((!bordered && !filled) || scrolls || style.display === 'inline') continue;
    boxes++;
    const outer = box.getBoundingClientRect();
    // A screen crops its picture on purpose, to the part that can be read at that size.
    const crops = style.overflow === 'hidden' || style.overflow === 'clip';
    const inside = [...box.querySelectorAll('*')].filter(
      (child) =>
        !child.closest('svg') && shown(child) && !(crops && child instanceof HTMLImageElement),
    );
    const parts = [...box.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim())
      .map((node) => {
        range.selectNodeContents(node);
        return { what: node.textContent!.trim().slice(0, 40), rect: range.getBoundingClientRect() };
      });
    parts.push(
      ...inside.map((child) => ({ what: name(child), rect: child.getBoundingClientRect() })),
    );
    for (const { what, rect } of parts) {
      if (
        rect.left < outer.left - 1 ||
        rect.right > outer.right + 1 ||
        rect.top < outer.top - 1 ||
        rect.bottom > outer.bottom + 1
      ) {
        spills.push(`${what} spills out of ${name(box)}`);
        break;
      }
    }
  }
  return { boxes, spills };
}

/** The folds on a project's page: one per finding, then its decisions, tables and limits. */
const foldsOf = (project: Project) =>
  project.findings.length +
  project.tables.length +
  Number(project.decisions.length > 0) +
  Number(project.limits.length > 0);

/** The largest sideways scroll while the element's transitions run, frame by frame. */
const widestWhileMoving = (target: ReturnType<Page['locator']>) =>
  target.evaluate(async (el) => {
    const root = document.documentElement;
    const moving = () =>
      el
        .getAnimations({ subtree: true })
        .some((a) => a instanceof CSSTransition && a.playState !== 'finished');
    let worst = 0;
    do {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      worst = Math.max(worst, root.scrollWidth - root.clientWidth);
    } while (moving());
    return worst;
  });

test.describe('layout', () => {
  test.beforeEach(async ({ page }) => {
    await withoutRoom(page);
  });

  for (const route of ['/', '/about', '/contact', '/resume', '/projects/accessibility-testing']) {
    test(`content stays inside its box on ${route}`, async ({ page }) => {
      await page.goto(route);
      await waitForHydration(page);
      // The portrait's back is hidden until the card is flipped, so flip it to measure it. The resume has
      // one only on a wide window.
      await page.setViewportSize({ width: 1280, height: 900 });
      for (const card of await page.locator('[data-portrait-card]').all()) {
        await card.click();
        await expect(card.locator('.portrait-back')).toBeVisible();
      }
      for (const { width } of SIZES) {
        await page.setViewportSize({ width, height: 900 });
        // Polled: the flip and any resize reflow must finish before the card is measured.
        await expect
          .poll(async () => (await page.evaluate(escapes)).spills, { message: `at ${width} px` })
          .toEqual([]);
        expect((await page.evaluate(escapes)).boxes).toBeGreaterThan(0);
      }
    });
  }

  // Closed findings and folds hide their width, so each one is opened on a phone. A long file path in
  // a finding once widened the whole page to 482 px. Wide tables stack there.
  for (const { route, folds } of [
    ...projectsInOrder().map((p) => ({ route: `/projects/${p.slug}`, folds: foldsOf(p) })),
    { route: '/about', folds: 1 },
    { route: '/quality', folds: 1 },
  ].filter(({ folds }) => folds > 0)) {
    test(`opening any fold on ${route} never scrolls the page sideways`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(route);
      await waitForHydration(page);
      expect(await page.locator('main details').count()).toBeGreaterThanOrEqual(folds);
      for (const width of [320, 390]) {
        await page.setViewportSize({ width, height: 844 });
        const wide = await page.evaluate(() => {
          const root = document.documentElement;
          return [...document.querySelectorAll<HTMLDetailsElement>('main details')].flatMap(
            (fold) => {
              const wasOpen = fold.open;
              fold.open = true;
              const over = root.scrollWidth - root.clientWidth;
              fold.open = wasOpen;
              const name = fold.querySelector('summary')?.textContent?.trim().slice(0, 60);
              return over > 0 ? [`"${name}" by ${over} px`] : [];
            },
          );
        });
        expect(wide, `at ${width} px`).toEqual([]);
      }
    });
  }

  test('a wide table becomes one block per row on a phone, and is still a table', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/quality');
    await waitForHydration(page);
    await page.evaluate(() => {
      for (const fold of document.querySelectorAll('details')) fold.open = true;
    });
    const tables = page.locator('main table.table-wide');
    const shapes = () =>
      tables.evaluateAll((all) =>
        all.map((table) => {
          const region = table.closest('[role="region"]')!;
          const cells = [...table.querySelector('tbody tr')!.children];
          const boxes = cells.map((cell) => cell.getBoundingClientRect());
          return {
            fits: region.scrollWidth <= region.clientWidth,
            stacked: boxes.every((box, i) => i === 0 || box.top >= boxes[i - 1]!.bottom - 1),
            inARow: boxes.every((box) => Math.abs(box.top - boxes[0]!.top) < 1),
            // The first cell is the row's name; every other one says which column it is from.
            named: cells
              .slice(1)
              .every((cell) =>
                getComputedStyle(cell, '::before').content.includes(
                  cell.getAttribute('data-column')!,
                ),
              ),
          };
        }),
      );
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await tables.count()).toBeGreaterThan(0);
    for (const shape of await shapes())
      expect(shape).toEqual({ fits: true, stacked: true, inARow: false, named: true });
    // Laid out as blocks it keeps its roles, so a screen reader still walks it by row and column.
    await expect(
      page.getByRole('table').first().getByRole('row').nth(1).getByRole('cell').first(),
    ).toBeVisible();

    await page.setViewportSize({ width: 1280, height: 800 });
    for (const { fits, stacked, inARow } of await shapes())
      expect({ fits, stacked, inARow }).toEqual({ fits: true, stacked: false, inARow: true });
  });

  // Final review (C53) #1: a focused project's screen turns and grows, and stays inside the page.
  for (const [route, item] of [
    ['/', '.row'],
    ['/projects', '.card'],
    ['/projects/accessibility-testing', '.next'],
  ] as const) {
    for (const width of [320, 768]) {
      test(`focusing a project on ${route} never scrolls sideways at ${width}px`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(route);
        await waitForHydration(page);
        const items = page.locator(`main ${item}`);
        for (const i of [0, (await items.count()) - 1]) {
          await items.nth(i).getByRole('link').focus();
          await expect(items.nth(i).getByRole('link')).toBeFocused();
          expect(await widestWhileMoving(items.nth(i))).toBeLessThanOrEqual(0);
        }
      });
    }
  }

  // WebKit once sized a two-line name's row for one line, so the name ran over what is below it.
  for (const [route, item, name, line] of [
    ['/', '.scene-text', '.scene-name', '.scene-line'],
    ['/', '.row', '.row-name', '.row-line'],
    ['/projects', '.card', '.card-name', '.card-line'],
  ] as const) {
    test(`every ${name} on ${route} stays inside its place and above its line`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(route);
      await waitForHydration(page);
      for (const { width, height } of SIZES) {
        await page.setViewportSize({ width, height });
        const { found, spills } = await page.locator(`main ${item}`).evaluateAll(
          (items, [nameIs, lineIs]) => ({
            found: items.length,
            spills: items.flatMap((el) => {
              const box = el.getBoundingClientRect();
              const heading = el.querySelector(nameIs!)!;
              const under = el.querySelector(lineIs!)!.getBoundingClientRect();
              // The words alone: the link around them has padding for its underline.
              const text = document.createRange();
              text.selectNodeContents(
                document.createTreeWalker(heading, NodeFilter.SHOW_TEXT).nextNode()!,
              );
              const lines = [...text.getClientRects()];
              // A glyph box is taller than its line: what hangs over evenly, above and below, is cut.
              const hang =
                (lines[0]!.height - parseFloat(getComputedStyle(heading).lineHeight)) / 2;
              const top = Math.min(...lines.map((r) => r.top)) + hang;
              const bottom = Math.max(...lines.map((r) => r.bottom)) - hang;
              const beside = under.left >= Math.max(...lines.map((r) => r.right));
              const over = Math.round(
                Math.max(box.top - top, bottom - box.bottom, beside ? 0 : bottom - under.top),
              );
              return over > 1 ? [`"${heading.textContent}" by ${over} px`] : [];
            }),
          }),
          [name, line],
        );
        expect(found).toBeGreaterThan(0);
        expect(spills, `at ${width} px`).toEqual([]);
      }
    });
  }

  for (const theme of ['dark', 'light'] as const) {
    // C54: rules are the ink at low alpha; a form field keeps a solid boundary of at least 3:1.
    test(`rules are see-through ink, and form fields keep a solid boundary (${theme})`, async ({
      page,
    }) => {
      await startInTheme(page, theme);
      await page.goto('/about');
      await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${theme}\\b`));
      const rule = await page
        .locator('main .border-line')
        .first()
        .evaluate((el) => getComputedStyle(el).borderTopColor);
      expect(rule).toMatch(/\/\s*0?\.\d+\)$|,\s*0?\.\d+\)$/);
      await page.goto('/contact');
      const ratios = await page
        .locator('form')
        .getByRole('textbox')
        .evaluateAll((fields) =>
          fields
            .filter((el) => !el.closest('[aria-hidden="true"]'))
            .map((el) => {
              // The browser converts any colour (OKLCH included) to sRGB through color-mix; a see-through
              // boundary is blended over the field's own background before it is measured.
              const probe = document.createElement('span');
              document.body.append(probe);
              const rgba = (css: string) => {
                probe.style.color = `color-mix(in srgb, ${css} 100%, transparent)`;
                const value = getComputedStyle(probe).color;
                const nums = (value.match(/[\d.]+/g) ?? []).map(Number);
                const srgb = value.startsWith('color(srgb');
                const [r, g, b] = srgb ? nums.slice(0, 3) : nums.slice(0, 3).map((n) => n / 255);
                return [r!, g!, b!, nums[3] ?? 1] as const;
              };
              const lum = ([r, g, b]: readonly number[]) => {
                const lin = (v: number) =>
                  v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
                return 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(b!);
              };
              const style = getComputedStyle(el);
              const back = rgba(style.backgroundColor);
              const [r, g, b, a] = rgba(style.borderTopColor);
              const edge = [r, g, b].map((c, k) => c * a + back[k]! * (1 - a));
              const [hi, lo] = [lum(edge), lum(back)].sort((x, y) => y - x);
              probe.remove();
              return (hi! + 0.05) / (lo! + 0.05);
            }),
        );
      expect(ratios).toHaveLength(3);
      expect(Math.min(...ratios)).toBeGreaterThanOrEqual(3);
    });
  }

  test('the inline-block utility sets display only, never a width', async ({ page }) => {
    await page.goto('/about');
    // A spacing token named "block" once made Tailwind emit inline-block as an inline-size rule.
    const width = await page.evaluate(() => {
      const probe = document.createElement('span');
      probe.className = 'inline-block';
      document.body.append(probe);
      const value = getComputedStyle(probe).width;
      probe.remove();
      return value;
    });
    expect(width).toBe('0px');
  });
});

/** The longest stretch of the page where nothing reaches past this share of its width, in px. */
function emptyPast(share: number): number {
  const main = document.querySelector('main')!;
  const past = document.documentElement.clientWidth * share;
  const spans: [top: number, bottom: number][] = [];
  const add = (box: DOMRect) => {
    if (box.width && box.right > past) spans.push([box.top + scrollY, box.bottom + scrollY]);
  };
  const seen = [...main.querySelectorAll('*')].filter(
    (el) => el.checkVisibility() && !el.closest('.sr-only'),
  );
  const range = document.createRange();
  for (const el of seen) {
    if (el.matches('img, svg, input, textarea, button')) add(el.getBoundingClientRect());
    for (const node of el.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || !node.textContent!.trim()) continue;
      range.selectNodeContents(node);
      for (const box of range.getClientRects()) add(box);
    }
  }
  const end = Math.max(...seen.map((el) => el.getBoundingClientRect().bottom + scrollY));
  let filledTo = main.getBoundingClientRect().top + scrollY;
  let longest = 0;
  for (const [top, bottom] of [...spans.sort((a, b) => a[0] - b[0]), [end, end] as const]) {
    longest = Math.max(longest, top - filledTo);
    filledTo = Math.max(filledTo, bottom);
  }
  return Math.round(longest);
}

// C66: Vincent's resume once had nothing on its right from top to bottom: at 1280 px it stopped at 63% of the
// width, so the right half alone would not have shown it there. Home is the room, which fills the
// window itself, and a note is one column of text.
test.describe('no page leaves its right side empty', () => {
  test.use({ isMobile: false, hasTouch: false });
  const routes = EVERY_ROUTE.filter((route) => route !== '/' && !route.startsWith('/notes'));

  for (const width of [1280, 1722]) {
    test(`at ${width} px`, async ({ page }) => {
      test.slow();
      await page.setViewportSize({ width, height: 900 });
      const longest: { route: string; half: number; third: number }[] = [];
      for (const route of routes) {
        await arrive(page, route, 'dark', 'none');
        const half = await page.evaluate(emptyPast, 0.52);
        longest.push({ route, half, third: await page.evaluate(emptyPast, 0.65) });
      }
      // Half a window or so with nothing on the right, and never a whole one with the last third bare.
      expect(longest.filter(({ half, third }) => half > 520 || third > 900)).toEqual([]);
    });
  }
});

test.describe('nothing moves under the reader', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test.beforeEach(async ({ page }) => {
    await withoutRoom(page);
  });

  /** Where every part of the page stands in its layout; transforms, which move no neighbour, don't count. */
  const places = (page: Page) =>
    page
      .locator('main *')
      .evaluateAll((els) =>
        els.flatMap((el) =>
          el instanceof HTMLElement
            ? [[el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight].join(' ')]
            : [],
        ),
      );

  for (const [route, item] of [
    ['/', '.row'],
    ['/projects', '.card'],
  ] as const) {
    test(`D4: pointing at the projects on ${route} shifts nothing`, async ({ page }) => {
      await page.goto(route);
      await waitForHydration(page);
      const items = page.locator(`main ${item}`);
      await bringToCentre(items.nth(1));
      const before = await places(page);
      for (const i of [0, 1, 2]) {
        await pointAt(page, items.nth(i).getByRole('link'));
        // The hover has landed: the name's underline is drawn.
        await expect(items.nth(i).locator('.sweep-line')).toHaveCSS('background-size', '100% 1px');
        expect(await places(page), `${item} ${i + 1}`).toEqual(before);
      }
    });
  }

  test('D4: a form error never moves the send button', async ({ page }) => {
    await page.goto('/contact');
    await waitForHydration(page);
    const send = page.getByRole('button', { name: 'Send message' });
    // Its place in the layout: offsetTop ignores the scroll and the section's scroll-linked rise.
    const top = () =>
      send.evaluate((el) => {
        let y = 0;
        for (
          let node = el as HTMLElement | null;
          node;
          node = node.offsetParent as HTMLElement | null
        )
          y += node.offsetTop;
        return y;
      });
    const before = await top();
    await send.click();
    await expect(page.getByText(/enter your name|name is required/i).first()).toBeVisible();
    expect(await top()).toBe(before);
  });
});

test.describe('safe areas', () => {
  test.beforeEach(async ({ page }) => {
    await withoutRoom(page);
  });

  test('D13: the page reaches the screen edges and pads by the safe area', async ({ page }) => {
    await page.goto('/about');
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
      'content',
      /viewport-fit=cover/,
    );
  });

  test(
    'D13: safe-area insets pad every gutter and the open menu',
    { tag: '@chromium-only' },
    async ({ page }) => {
      await page.setViewportSize({ width: 740, height: 390 });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send(
        'Emulation.setSafeAreaInsetsOverride' as never,
        { insets: { top: 0, left: 47, right: 47, bottom: 21 } } as never,
      );
      await page.goto('/');
      await waitForHydration(page);
      const pads = await page.locator('.shell:visible').evaluateAll((shells) =>
        shells.map((el) => {
          const style = getComputedStyle(el);
          return Math.min(parseFloat(style.paddingLeft), parseFloat(style.paddingRight));
        }),
      );
      // The top bar, the name, the projects, the rest of home, the ending and the footer.
      expect(pads.length).toBeGreaterThanOrEqual(6);
      expect(Math.min(...pads)).toBeGreaterThanOrEqual(47);
      await page.getByRole('button', { name: 'Menu' }).click();
      const bottom = await page
        .getByRole('dialog')
        .evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom));
      expect(bottom).toBeGreaterThanOrEqual(21);
    },
  );
});

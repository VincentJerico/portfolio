import { projectsInOrder } from '../../src/lib/content';
import { sameColour, srgb } from '../helpers/colour';
import { contrastBehind } from '../helpers/contrast';
import { waitForHydration } from '../helpers/hydration';
import { bringToCentre, pointAt } from '../helpers/pointer';
import { roomSettled, withoutRoom } from '../helpers/room';
import { expect, test, type Locator, type Page } from '../helpers/test';
import { startInTheme } from '../helpers/theme';

// Motion (C65): titles come up from the floor, pictures turn in out of the dark along the scroll, lists
// rise, and a few parts answer the pointer. It is short, it never blocks reading or scrolling, and it
// ends with everything exactly in place. The room has its own tests (room.spec), what is left without
// motion is in motion-fallback.spec, and page changes are in morph.spec.

const DESKTOP = { viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false };
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

test.beforeEach(({ page }) => withoutRoom(page));

/** Opens a page and waits until home, if it is home, has taken its final height. */
async function open(page: Page, path: string) {
  await page.goto(path);
  await waitForHydration(page);
  if (path === '/') await roomSettled(page, 'none');
}

test.describe('a page header arrives', () => {
  interface Moment {
    /** Each text's distance from its resting place, and its lower edge in the window. */
    texts: { text: string; dx: number; dy: number; bottom: number; opacity: number }[];
    /** When each title word sets off, in ms. */
    starts: number[];
    /** When the last part has stopped, in ms. */
    over: number;
  }

  /**
   * The header at a given moment of its arrival. The arrival is started again and held there: on a slow
   * machine it may be over before the test looks.
   */
  const headerAt = (page: Page, ms: number): Promise<Moment> =>
    page.locator('main header').evaluate((header, moment) => {
      const all = [...header.querySelectorAll<HTMLElement>('*')];
      const moving = all.filter((el) =>
        /^(word-in|rise)$/.test(getComputedStyle(el).animationName),
      );
      const texts = all.filter((el) => el.matches('.title-word, p, li'));
      for (const el of moving) el.style.animation = 'none';
      const rest = texts.map((el) => el.getBoundingClientRect());
      for (const el of moving) el.style.animation = '';
      const runs = moving.flatMap((el) => el.getAnimations());
      for (const run of runs) {
        run.pause();
        run.currentTime = moment;
      }
      const seen = (el: Element | null): number =>
        el ? Number(getComputedStyle(el).opacity) * seen(el.parentElement) : 1;
      return {
        texts: texts.map((el, i) => {
          const box = el.getBoundingClientRect();
          return {
            text: el.textContent!.trim(),
            dx: box.left - rest[i]!.left,
            dy: box.top - rest[i]!.top,
            bottom: box.bottom,
            opacity: seen(el),
          };
        }),
        starts: moving
          .filter((el) => el.matches('.title-word'))
          .map((el) => parseFloat(getComputedStyle(el).animationDelay) * 1000),
        over: Math.max(...runs.map((run) => Number(run.effect!.getComputedTiming().endTime))),
      };
    }, ms);

  const LONG = '/projects/playwright-framework-template';

  for (const path of ['/', LONG, '/resume', '/no-such-page']) {
    test(`on ${path}: words come up one after another and end exactly in place`, async ({
      page,
    }) => {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const title = page.locator('main h1');
      // The words are boxes of their own, so the heading must still read as one text.
      const text = await title.evaluate((el) => el.textContent!);
      await expect(title).toHaveAccessibleName(text);

      const start = await headerAt(page, 0);
      expect(start.starts.length).toBeGreaterThan(1);
      expect(start.starts).toEqual(start.starts.map((_, i) => i * 70));
      for (const { text, dy, opacity } of start.texts) {
        expect(dy, text).toBeGreaterThan(5);
        // Text moves but never fades in, so the largest paint is not held back by the motion.
        expect(opacity, text).toBe(1);
      }
      const end = await headerAt(page, start.over);
      for (const { text, dx, dy } of end.texts) {
        expect(Math.abs(dx), text).toBeLessThan(0.1);
        expect(Math.abs(dy), text).toBeLessThan(0.1);
      }
    });
  }

  // Vincent, 2026-11-22: "the header is too long". The last pixels settle slowly on purpose; to the eye
  // it has arrived.
  test('within 0.7 s, even with the longest title, and is over in 1.2 s', async ({ page }) => {
    for (const path of [LONG, '/resume', '/no-such-page']) {
      await page.goto(path);
      const { texts, over } = await headerAt(page, 700);
      for (const { text, dx, dy } of texts) {
        expect(Math.hypot(dx, dy), `${path}: ${text}`).toBeLessThanOrEqual(2);
      }
      expect(over, path).toBeLessThanOrEqual(1200);
    }
  });

  test('with the name on screen from the first frame on home', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const { texts } = await headerAt(page, 0);
    const height = await page.evaluate(() => window.innerHeight);
    for (const { text, bottom } of texts) expect(bottom, text).toBeLessThanOrEqual(height);
  });

  test('with one timing for everything under the title', async ({ page }) => {
    const timings = new Set<string>();
    for (const path of [LONG, '/quality', '/work', '/resume', '/no-such-page']) {
      await page.goto(path);
      const parts = await page.locator('main header > :not(h1)').evaluateAll((els) =>
        els.map((el) => {
          const style = getComputedStyle(el);
          return [
            style.animationName,
            style.animationDuration,
            style.animationDelay,
            style.animationTimingFunction,
          ].join(' ');
        }),
      );
      expect(parts.length, path).toBeGreaterThan(0);
      parts.forEach((part) => timings.add(part));
    }
    expect([...timings]).toEqual(['rise 1s 0.14s cubic-bezier(0.16, 1, 0.3, 1)']);
  });
});

/** Scrolls until a part's top edge is `px` above the bottom of the window, wherever it has moved to. */
async function raise(part: Locator, px: number) {
  await part.evaluate(async (el, rise) => {
    let top = 0;
    // Its place in the layout: the box on screen is moved by the very animation being tested.
    for (let at = el as HTMLElement | null; at; at = at.offsetParent as HTMLElement | null)
      top += at.offsetTop;
    window.scrollTo({ top: top - window.innerHeight + rise, behavior: 'instant' });
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    await frame();
    await frame();
  }, px);
}

// Every engine the suite runs has scroll-driven animations; engines without them are covered by
// motion-fallback.spec.
test.describe('along the scroll', () => {
  for (const [name, path, item] of [
    ['a card on /projects', '/projects', '.card'],
    ['a project on home without the room', '/', '.scene'],
  ] as const) {
    test(`${name} turns to face you from its own side`, async ({ page }) => {
      await open(page, path);
      const turn = (screen: Locator) =>
        screen.evaluate((el) => {
          const { transform } = getComputedStyle(el);
          return transform === 'none' ? 0 : new DOMMatrix(transform).m13;
        });
      const sides: number[] = [];
      for (const index of [2, 3]) {
        const screen = page.locator(`${item} .screen`).nth(index);
        await raise(screen, 24);
        await expect.poll(async () => Math.abs(await turn(screen))).toBeGreaterThan(0.2);
        sides.push(Math.sign(await turn(screen)));
        await bringToCentre(screen);
        await expect.poll(async () => Math.abs(await turn(screen))).toBeLessThan(0.001);
      }
      // Left ones come from the left, right ones from the right.
      expect(sides[0]).toBe(-sides[1]!);
    });
  }

  for (const [name, path, picture] of [
    ['a card on /projects', '/projects', '.card .screen'],
    ['a project on home without the room', '/', '.scene .screen'],
    ['the next project', '/projects/accessibility-testing', '.next-shot .screen'],
  ] as const) {
    test(`the picture of ${name} comes up out of the dark`, async ({ page }) => {
      await open(page, path);
      const screen = page.locator(picture).last();
      const dark = () => screen.evaluate((el) => Number(getComputedStyle(el, '::after').opacity));
      await raise(screen, 24);
      await expect.poll(dark).toBeGreaterThan(0.4);
      await bringToCentre(screen);
      await expect.poll(dark).toBe(0);
    });
  }

  for (const theme of ['dark', 'light'] as const) {
    test(`an area on /work lights up at the middle of the window (${theme})`, async ({ page }) => {
      await startInTheme(page, theme);
      await open(page, '/work');
      const area = page.locator('.area').last();
      const isInk = async (token: '--text' | '--text-muted') => {
        const [ink, wanted] = await area.evaluate(
          (el, name) => [
            getComputedStyle(el).color,
            getComputedStyle(document.documentElement).getPropertyValue(name),
          ],
          token,
        );
        return sameColour(await srgb(page, ink!), await srgb(page, wanted!));
      };
      await raise(area, 30);
      await expect.poll(() => isInk('--text-muted')).toBe(true);
      await bringToCentre(area);
      await expect.poll(() => isInk('--text')).toBe(true);
    });
  }

  for (const [path, item] of [
    ['/', '.row'],
    ['/skills', '.skill-group'],
    ['/projects/accessibility-testing', '#built .points > li'],
    ['/projects/accessibility-testing', '.folds > *'],
  ] as const) {
    test(`each ${item} on ${path} rises 40 px into its place`, async ({ page }) => {
      await open(page, path);
      const part = page.locator(item).last();
      const below = () =>
        part.evaluate((el) => parseFloat(getComputedStyle(el).translate.split(' ')[1] ?? '0'));
      await raise(part, 2);
      await expect.poll(below).toBeGreaterThan(35);
      expect(await below()).toBeLessThanOrEqual(40);
      await bringToCentre(part);
      await expect.poll(below).toBe(0);
    });
  }

  test.describe('nothing is left half way at the end of the page', () => {
    test.use(DESKTOP);

    // A tall or a large window reaches the end of the page sooner, with more of it still below the
    // middle: everything on screen there must have finished all the same.
    for (const path of ['/', '/projects', '/work', '/skills', '/projects/accessibility-testing']) {
      test(`on ${path}`, async ({ page }) => {
        await open(page, path);
        const left: string[] = [];
        for (const [width, height] of [
          [1280, 800],
          [1920, 1080],
          [1080, 1920],
          [1440, 2400],
        ] as const) {
          await page.setViewportSize({ width, height });
          const unfinished = await page.evaluate(async () => {
            const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
            // Twice: pictures that load on the way down can still move the end.
            for (let i = 0; i < 2; i++) {
              window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
              for (let n = 0; n < 4; n++) await frame();
            }
            return document
              .getAnimations()
              .filter((animation) => animation.timeline !== document.timeline)
              .flatMap((animation) => {
                const effect = animation.effect as KeyframeEffect;
                const progress = effect.getComputedTiming().progress ?? 1;
                const box = effect.target!.getBoundingClientRect();
                const onScreen = box.bottom > 0 && box.top < innerHeight;
                return onScreen && progress < 0.99
                  ? [
                      `${(animation as CSSAnimation).animationName} at ${Math.round(progress * 100)}%`,
                    ]
                  : [];
              });
          });
          left.push(...unfinished.map((what) => `${width}x${height}: ${what}`));
        }
        expect(left).toEqual([]);
      });
    }
  });

  // The browser holds the reader's place by watching one element. When WebKit watched one that was still
  // moving in, a few jumps in a hundred stopped short by the 40 px it moved (#70). The miss is a matter of
  // timing, so this checks its cause: nothing that moves along the scroll may be the element watched.
  for (const path of ['/', '/projects', '/projects/accessibility-testing', '/skills']) {
    test(`parts that move in on ${path} never hold the scroll position`, async ({ page }) => {
      await open(page, path);
      const moving = await page.evaluate(() =>
        document
          .getAnimations()
          .filter((animation) => animation.timeline !== document.timeline)
          .filter((animation) => /^(rise|turn-in)$/.test((animation as CSSAnimation).animationName))
          .map((animation) => {
            const target = (animation.effect as KeyframeEffect).target!;
            let el: Element | null = target;
            while (el && getComputedStyle(el).overflowAnchor !== 'none') el = el.parentElement;
            return {
              part: `${target.tagName.toLowerCase()} in .${target.parentElement!.className}`,
              excluded: el !== null,
            };
          }),
      );
      expect(moving.length).toBeGreaterThan(0);
      expect([...new Set(moving.filter((m) => !m.excluded).map((m) => m.part))]).toEqual([]);
    });
  }

  for (const theme of ['dark', 'light'] as const) {
    test(`a picture passing under the top bar never hides its links (${theme})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await startInTheme(page, theme);
      await open(page, '/projects');
      const links = page.locator('[data-site-header] a:visible');
      const count = await links.count();
      expect(count).toBeGreaterThan(0);
      // The two columns: a dark picture on one side, a white one on the other, then the reverse.
      for (const index of [2, 4]) {
        await page
          .locator('.card .screen')
          .nth(index)
          .evaluate((el) =>
            window.scrollTo({
              top: el.getBoundingClientRect().top + window.scrollY + 100,
              behavior: 'instant',
            }),
          );
        for (let i = 0; i < count; i++) {
          const link = links.nth(i);
          expect(
            await contrastBehind(page, link),
            `${await link.innerText()} over picture ${index + 1}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    });
  }
});

// Moving or fading a part is cheap: the browser does it without laying the page out again. Animating a
// size, a margin or a letter's shape makes every frame a new layout, and moves what stands beside it.
test('no animation changes the layout', async ({ page }) => {
  await page.goto('/');
  const found = await page.evaluate(() => {
    const layout =
      /^(all|(min-|max-)?(width|height|inline-size|block-size)|top|right|bottom|left|inset|margin|padding|gap|row-gap|column-gap|font|letter-spacing|word-spacing|line-height|text-indent|grid|flex|border.*-width)/;
    const seen: string[] = [];
    let animations = 0;
    let transitions = 0;
    const read = (rules: CSSRuleList) => {
      for (const rule of rules) {
        if (rule instanceof CSSKeyframesRule) {
          animations += 1;
          for (const frame of rule.cssRules)
            for (const property of (frame as CSSKeyframeRule).style)
              if (layout.test(property)) seen.push(`@keyframes ${rule.name}: ${property}`);
        } else if (rule instanceof CSSStyleRule && rule.style.transitionProperty) {
          transitions += 1;
          // A fold's own height is the one size that eases: it answers a click, once.
          if (!rule.selectorText.includes('::details-content'))
            for (const property of rule.style.transitionProperty.split(/,\s*/))
              if (layout.test(property)) seen.push(`${rule.selectorText}: ${property}`);
        }
        if ('cssRules' in rule) read((rule as CSSGroupingRule).cssRules);
      }
    };
    for (const sheet of document.styleSheets) read(sheet.cssRules);
    return { animations, transitions, seen: [...new Set(seen)] };
  });
  expect(found.animations).toBeGreaterThan(5);
  expect(found.transitions).toBeGreaterThan(5);
  expect(found.seen).toEqual([]);
});

test.describe('answers the pointer', () => {
  test.describe('a mouse', () => {
    test.use(DESKTOP);

    test('a card leans toward it, and straightens when it leaves', async ({ page }) => {
      await open(page, '/projects');
      const card = page.locator('.card').nth(1);
      const screen = card.locator('.lean');
      const lean = () =>
        screen.evaluate((el) => {
          const { m13, m23 } = new DOMMatrix(getComputedStyle(el).transform);
          return {
            across: Math.sign(Math.round(m13 * 100)),
            down: Math.sign(Math.round(m23 * 100)),
          };
        });
      await pointAt(page, card);
      const box = (await screen.boundingBox())!;
      const point = (x: number, y: number) =>
        page.mouse.move(box.x + box.width * x, box.y + box.height * y);

      await point(0.9, 0.1);
      await expect(screen).toHaveAttribute('data-leaning', '');
      await expect.poll(lean).toEqual({ across: -1, down: 1 });
      await point(0.1, 0.9);
      await expect.poll(lean).toEqual({ across: 1, down: -1 });

      await page.locator('[data-site-header] a').first().hover();
      await expect(screen).not.toHaveAttribute('data-leaning', '');
      await expect.poll(lean).toEqual({ across: 0, down: 0 });
    });

    test('under reduced motion no card leans', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await open(page, '/projects');
      const card = page.locator('.card').nth(1);
      await pointAt(page, card);
      await expect(card.locator('.sweep-line')).not.toHaveCSS('background-size', '0px 1px');
      await expect(page.locator('[data-leaning]')).toHaveCount(0);
    });

    test("a row's small picture turns to face it, and the keyboard too", async ({ page }) => {
      await open(page, '/');
      const row = page.locator('.row').first();
      const turn = () =>
        row
          .locator('.screen')
          .evaluate((el) => Math.abs(new DOMMatrix(getComputedStyle(el).transform).m13));
      await bringToCentre(row);
      await expect.poll(turn).toBeGreaterThan(0.3);
      await pointAt(page, row);
      await expect.poll(turn).toBeLessThan(0.001);
      await page.locator('[data-site-header] a').first().hover();
      await expect.poll(turn).toBeGreaterThan(0.3);
      await row.getByRole('link').focus();
      await expect.poll(turn).toBeLessThan(0.001);
    });

    test('a button presses in while it is held', async ({ page }) => {
      // The theme switch is the pull cord on wide screens (it is tugged, not pressed), so press a button.
      await open(page, '/contact');
      const button = page.getByRole('button', { name: 'Copy email' });
      await button.hover();
      await page.mouse.down();
      await expect(button).toHaveCSS('scale', '0.97');
      await page.mouse.up();
      await expect(button).toHaveCSS('scale', /^(none|1)$/);
    });
  });

  test.describe('a finger', () => {
    test.use(PHONE);

    test('no card leans', async ({ page }) => {
      await open(page, '/projects');
      const card = page.locator('.card').nth(1);
      await bringToCentre(card);
      const moved = await card.evaluate((el) => {
        const box = el.getBoundingClientRect();
        el.querySelector('a')!.dispatchEvent(
          new PointerEvent('pointermove', {
            bubbles: true,
            pointerType: 'touch',
            clientX: box.left + 10,
            clientY: box.top + 10,
          }),
        );
        return document.querySelectorAll('[data-leaning]').length;
      });
      expect(moved).toBe(0);
    });
  });
});

test.describe('the phone menu', () => {
  test.use(PHONE);

  const openMenu = async (page: Page) => {
    await open(page, '/');
    const button = page.getByRole('button', { name: 'Menu', exact: true });
    const box = (await button.boundingBox())!;
    await button.click();
    const dialog = page.getByRole('dialog', { name: 'Site menu' });
    await expect(dialog).toBeVisible();
    return { dialog, button: { x: box.x + box.width / 2, y: box.y + box.height / 2 } };
  };

  test('grows from its button (C55 D10)', async ({ page }) => {
    const { dialog, button } = await openMenu(page);
    // A quarter of the way through: the point under the button is the menu, the far corner not yet.
    const early = await dialog.evaluate((el, at) => {
      const grow = el
        .getAnimations()
        .find((a) => (a as CSSTransition).transitionProperty === 'clip-path');
      if (!grow) return 'no circle';
      grow.pause();
      grow.currentTime = Number(grow.effect!.getComputedTiming().duration) / 4;
      const under = document.elementFromPoint(at.x, at.y);
      const corner = document.elementFromPoint(4, innerHeight - 4);
      // Inside the menu's content, not its backdrop (a hit on the backdrop returns the dialog itself).
      const inMenu = (hit: Element | null) => hit !== null && hit !== el && el.contains(hit);
      return { underButton: inMenu(under), corner: inMenu(corner) };
    }, button);
    expect(early).toEqual({ underButton: true, corner: false });
  });

  test('brings its links up in turn, and can turn back half way (C55 D18)', async ({ page }) => {
    const { dialog } = await openMenu(page);
    const links = await dialog.locator('nav[aria-label="Pages"] > ul > li').evaluateAll((els) =>
      els.map((el) => {
        const [rise, ...others] = el.getAnimations();
        return {
          // Transitions reverse from where they are; keyframe animations would jump.
          kind: rise?.constructor.name,
          others: others.length,
          from: (rise?.effect as KeyframeEffect | undefined)?.getKeyframes()[0]?.translate,
          delay: parseFloat(getComputedStyle(el).transitionDelay) * 1000,
        };
      }),
    );
    expect(links.length).toBeGreaterThan(1);
    expect(links).toEqual(
      links.map((_, i) => ({
        kind: 'CSSTransition',
        others: 0,
        from: '0px 28px',
        delay: (i + 1) * 40,
      })),
    );
  });
});

test.describe('lists that change', () => {
  test.use({ viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false });

  test('filtering moves the cards that stay, lifts away the ones that go, and rolls the count', async ({
    page,
  }) => {
    const testing = projectsInOrder().filter((project) => project.category === 'testing');
    await open(page, '/projects');
    // Record every animation the filter starts (they are short, so read them as they begin).
    await page.evaluate(() => {
      const w = window as unknown as { __moves: { kind: string; properties: string[] }[] };
      w.__moves = [];
      const original = Element.prototype.animate;
      Element.prototype.animate = function (keyframes, options) {
        const frames = keyframes as Keyframe[];
        const ghost = Boolean(this.parentElement?.hasAttribute('inert'));
        w.__moves.push({
          kind: ghost ? 'ghost' : frames[0]?.translate === '0 16px' ? 'enter' : 'move',
          properties: frames.flatMap((frame) => Object.keys(frame)),
        });
        return original.call(this, keyframes, options);
      };
    });
    const moves = () =>
      page.evaluate(
        () => (window as unknown as { __moves: { kind: string; properties: string[] }[] }).__moves,
      );
    const kinds = async () => (await moves()).map(({ kind }) => kind);

    await page.getByRole('button', { name: 'Testing', exact: true }).click();
    await expect(page.locator('main li[data-slug]')).toHaveCount(testing.length);
    expect(await kinds()).toEqual(expect.arrayContaining(['ghost', 'move']));
    const roll = page.getByRole('status').filter({ hasText: 'Showing' }).locator('.count-roll');
    await expect(roll).toHaveText(String(testing.length));
    await expect(roll).toHaveCSS('animation-name', 'rise');

    await page.getByRole('button', { name: 'All', exact: true }).click();
    await expect.poll(kinds).toEqual(expect.arrayContaining(['enter', 'move', 'ghost']));
    // The removed cards' copies leave once they have lifted away.
    await expect(page.locator('[inert] > li')).toHaveCount(0);
    expect(new Set((await moves()).flatMap(({ properties }) => properties))).toEqual(
      new Set(['translate', 'opacity']),
    );
  });
});

test('quality scores show with a bar filled to the score', async ({ page }) => {
  await page.goto('/quality');
  // The tables are folded until asked for (C55 D19).
  await page.getByText('Lighthouse scores').click();
  const scores = page.getByRole('region', { name: /Lighthouse/ }).locator('td > span');
  await expect(scores.first()).toBeVisible();
  for (const score of (await scores.all()).slice(0, 4)) {
    const fill = await score
      .locator('.score-bar')
      .evaluate((el) => parseFloat(getComputedStyle(el, '::before').scale));
    expect(fill).toBeCloseTo(Number(await score.innerText()) / 100, 5);
  }
});

// C52 move 9: smooth scrolling for mouse and trackpad only; touch, keyboard, reduced motion and open
// dialogs keep native scrolling.
test.describe('smooth scrolling', () => {
  const smooth = (page: Page) =>
    page.evaluate(() => document.documentElement.classList.contains('lenis'));
  // The component decides on an idle callback; once one has run here, its decision is made.
  const afterIdle = (page: Page) =>
    page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          (window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 200)))(() =>
            window.setTimeout(resolve, 50),
          ),
        ),
    );
  const frames = (page: Page, count: number) =>
    page.evaluate(
      (n) =>
        new Promise<void>((resolve) => {
          const tick = () => (n-- > 0 ? requestAnimationFrame(tick) : resolve());
          tick();
        }),
      count,
    );
  const atBottom = (page: Page) =>
    page.evaluate(
      () => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2,
    );

  test.describe('with a mouse', () => {
    test.use(DESKTOP);

    test('the wheel glides, and still reaches the bottom', async ({ page }) => {
      await open(page, '/');
      expect(await smooth(page)).toBe(true);
      await page.mouse.move(640, 400);
      await page.mouse.wheel(0, 30000);
      await expect.poll(() => atBottom(page), { timeout: 10_000 }).toBe(true);
    });

    test('the keyboard still scrolls natively', async ({ page }) => {
      await open(page, '/');
      expect(await smooth(page)).toBe(true);
      await page.keyboard.press('End');
      await expect.poll(() => atBottom(page), { timeout: 10_000 }).toBe(true);
    });
  });

  test.describe('with a narrow mouse window', () => {
    test.use({ viewport: { width: 700, height: 800 }, isMobile: false, hasTouch: false });

    test('an open menu keeps the page still under the wheel', async ({ page }) => {
      await open(page, '/');
      expect(await smooth(page)).toBe(true);
      await page
        .locator('[data-site-header]')
        .getByRole('button', { name: 'Menu', exact: true })
        .click();
      await expect(page.getByRole('dialog', { name: 'Site menu' })).toBeVisible();
      const before = await page.evaluate(() => window.scrollY);
      await page.mouse.move(350, 400);
      await page.mouse.wheel(0, 2000);
      await frames(page, 30);
      expect(await page.evaluate(() => window.scrollY)).toBe(before);
    });
  });

  test.describe('in a phone-width mouse window', () => {
    test.use({ viewport: { width: 420, height: 800 }, isMobile: false, hasTouch: false });

    // A sideways trackpad swipe over a wide table scrolls the table, not the page.
    test('a sideways swipe over a wide table scrolls the table', async ({ page }) => {
      await open(page, '/quality');
      expect(await smooth(page)).toBe(true);
      await page.getByText('Results by gate').click(); // folded until asked for (C55 D19)
      const scroller = page.locator('main .overflow-x-auto').first();
      // The site's own tables fold up to fit a phone; hold this one wide.
      await scroller.locator('table').evaluate((el) => (el.style.minWidth = '60rem'));
      await scroller.scrollIntoViewIfNeeded();
      const max = await scroller.evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(max).toBeGreaterThan(0);
      const box = (await scroller.boundingBox())!;
      // Folded up, the table is taller than the window: its middle can be off the screen.
      const y = Math.min(700, Math.max(100, box.y + box.height / 2));
      await page.mouse.move(box.x + box.width / 2, y);
      await page.mouse.wheel(120, 8);
      // Natively, the table takes the whole sideways swipe (up to its end).
      await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBe(Math.min(120, max));
    });
  });

  test.describe('on a touch screen', () => {
    test.use(PHONE);

    test('scrolling stays native', async ({ page }) => {
      await open(page, '/');
      await afterIdle(page);
      expect(await smooth(page)).toBe(false);
    });
  });

  test('reduced motion keeps native scrolling', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, '/');
    await afterIdle(page);
    expect(await smooth(page)).toBe(false);
  });
});

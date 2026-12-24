import { expect, test, type Page } from '../helpers/test';
import { roomSettled, roomStill, withoutRoom, withRoom } from '../helpers/room';

// Spec 12.5: CLS <= 0.05. Measured on a cold load with a throttled CPU, where hydration is late.
test.describe('nothing jumps while the page loads', { tag: '@chromium-only' }, () => {
  interface Shifting extends Window {
    __cls: number;
  }

  async function shiftOf(page: Page, path: string, ready: () => Promise<void>) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
    await page.addInitScript(() => {
      (window as unknown as Shifting).__cls = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as (PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
        })[]) {
          if (!entry.hadRecentInput) (window as unknown as Shifting).__cls += entry.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(path);
    await ready();
    return page.evaluate(() => (window as unknown as Shifting).__cls);
  }

  test('projects, as the search bar arrives', async ({ page }) => {
    const shift = await shiftOf(page, '/projects', () =>
      expect(page.getByRole('button', { name: 'All', exact: true })).toBeVisible(),
    );
    expect(shift).toBeLessThanOrEqual(0.05);
  });

  // The page gives up the distance the camera would have walked.
  test('home, where the room cannot open', async ({ page }) => {
    await withoutRoom(page);
    expect(await shiftOf(page, '/', () => roomSettled(page, 'none'))).toBeLessThanOrEqual(0.05);
  });

  test('home, as the room opens over its still picture', async ({ page }) => {
    test.slow();
    await withRoom(page);
    const shift = await shiftOf(page, '/', async () => {
      await roomSettled(page, 'open');
      await roomStill(page);
    });
    expect(shift).toBeLessThanOrEqual(0.05);
  });
});

// Titles and pictures move and change width along the scroll. None of that may change a line's height: the
// page would jump under the reader.
test('no text on home changes height as it scrolls by', async ({ page }) => {
  await withoutRoom(page);
  await page.goto('/');
  await roomSettled(page, 'none');
  const changed = await page.evaluate(async () => {
    await document.fonts.ready;
    const frame = () => new Promise((next) => requestAnimationFrame(next));
    const texts = [...document.querySelectorAll<HTMLElement>('main :is(h1, h2, h3, p, li)')];
    const heights = texts.map((el) => el.offsetHeight);
    const found = new Set<string>();
    const end = document.documentElement.scrollHeight;
    for (let top = 0; top <= end; top += window.innerHeight / 4) {
      window.scrollTo({ top, behavior: 'instant' });
      await frame();
      await frame();
      texts.forEach((el, i) => {
        if (el.offsetHeight !== heights[i])
          found.add(`${el.textContent!.trim().slice(0, 40)}: ${heights[i]} to ${el.offsetHeight}`);
      });
    }
    return [...found];
  });
  expect(changed).toEqual([]);
});

// Chrome sometimes paints a frame once the CSS is in but before it has parsed the body. Nothing may paint
// there on its own: whatever came first would start the clock, and the page would count as slow. This
// holds the parser at that point, right after the theme script that opens the body.
test.describe(
  'the first thing painted is the page, even when the body is parsed late',
  { tag: '@chromium-only' },
  () => {
    for (const path of ['/', '/projects']) {
      test(`on ${path}`, async ({ page }) => {
        await withoutRoom(page);
        await page.route('**/hold-parser.js', async (route) => {
          await new Promise((resolve) => setTimeout(resolve, 300));
          await route.fulfill({ contentType: 'text/javascript', body: '' });
        });
        await page.route(
          (url) => url.pathname === path,
          async (route) => {
            if (route.request().resourceType() !== 'document') return route.fallback();
            const response = await route.fetch();
            const html = await response.text();
            const afterThemeScript =
              html.indexOf('</script>', html.indexOf('<body')) + '</script>'.length;
            await route.fulfill({
              response,
              body: `${html.slice(0, afterThemeScript)}<script src="/hold-parser.js"></script>${html.slice(afterThemeScript)}`,
            });
          },
        );
        await page.goto(path);
        const paint = await page.evaluate(
          () =>
            new Promise<{ first?: number; largest: string; waits: boolean }>((resolve) => {
              new PerformanceObserver((list) => {
                const { element } = list.getEntries().at(-1) as PerformanceEntry & {
                  element: Element | null;
                };
                resolve({
                  first: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
                  largest:
                    element instanceof HTMLImageElement
                      ? 'picture'
                      : (element?.closest('h1')?.tagName ??
                        element?.outerHTML.slice(0, 80) ??
                        'gone'),
                  // A picture may be the largest thing on screen only if the browser fetched it first.
                  waits:
                    element instanceof HTMLImageElement &&
                    !(element.loading === 'eager' && element.fetchPriority === 'high'),
                });
              }).observe({ type: 'largest-contentful-paint', buffered: true });
            }),
        );
        expect(paint.first).toBeGreaterThan(300);
        expect(['H1', 'picture']).toContain(paint.largest);
        expect(paint.waits).toBe(false);
      });
    }
  },
);

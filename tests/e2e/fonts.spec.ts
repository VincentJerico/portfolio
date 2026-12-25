import { expect, test, type Page } from '../helpers/test';
import { visibleNotes } from '../../src/content/notes';
import { navItems } from '../../src/lib/nav-items';
import { withoutRoom } from '../helpers/room';

// C65: one typeface, Mona Sans, served by this site. Code, IDs and hashes use the reader's own
// monospace face, which costs no download.

const PAGES = [
  ...navItems().map((item) => item.href),
  '/projects/accessibility-testing',
  ...visibleNotes().map((note) => `/notes/${note.slug}`),
];

interface Words {
  text: string;
  family: string;
  size: number;
  mono: boolean;
}

/** Every piece of text on show, with the first family and the size it is set in. */
function wordsOnShow(page: Page): Promise<Words[]> {
  return page.evaluate(() => {
    const found: Words[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode.textContent!.trim();
      const el = walker.currentNode.parentElement!;
      if (!text || el.closest('script, style, noscript, .sr-only') || !el.checkVisibility())
        continue;
      const style = getComputedStyle(el);
      found.push({
        text: text.slice(0, 40),
        family: style.fontFamily.split(',')[0]!.replaceAll('"', ''),
        size: parseFloat(style.fontSize),
        mono: el.closest('code, pre, kbd, samp, .font-mono') !== null,
      });
    }
    for (const field of document.querySelectorAll<HTMLElement>('input, textarea, select')) {
      if (!field.checkVisibility()) continue;
      const style = getComputedStyle(field);
      found.push({
        text: `<${field.tagName.toLowerCase()} ${field.id}>`,
        family: style.fontFamily.split(',')[0]!.replaceAll('"', ''),
        size: parseFloat(style.fontSize),
        mono: false,
      });
    }
    return found;
  });
}

test.beforeEach(async ({ page }) => {
  await withoutRoom(page);
});

test('one font family is downloaded, Mona Sans, and from this site', async ({ page, baseURL }) => {
  test.slow(); // every kind of page
  const requested = new Set<string>();
  page.on('request', (request) => {
    if (request.resourceType() === 'font') requested.add(request.url());
  });
  for (const path of PAGES) {
    await page.goto(path);
    const { loaded, files } = await page.evaluate(async () => {
      await document.fonts.ready;
      const faces = [...document.styleSheets]
        .flatMap((sheet) => [...sheet.cssRules])
        .filter((rule) => rule instanceof CSSFontFaceRule);
      return {
        loaded: [...document.fonts]
          .filter((font) => font.status === 'loaded')
          .map((font) => font.family.replaceAll('"', '')),
        // The metric-matched fallback is a local() face: nothing to download.
        files: faces
          .filter((face) => face.style.getPropertyValue('src').includes('url('))
          .map((face) => face.style.getPropertyValue('font-family').replaceAll('"', '')),
      };
    });
    expect(loaded, path).toContain('Mona Sans');
    expect([...new Set(files)], path).toEqual(['Mona Sans']);
  }
  expect(requested.size).toBeGreaterThan(0);
  for (const url of requested) {
    expect(new URL(url).origin).toBe(new URL(baseURL!).origin);
    expect(new URL(url).pathname).toMatch(/^\/_next\/static\/media\/.+\.woff2$/);
  }
});

for (const path of PAGES) {
  test(`every word on ${path} is set in Mona Sans, code in the system's monospace, and none below 11 px`, async ({
    page,
  }) => {
    await page.goto(path);
    const words = await wordsOnShow(page);
    // Never a pass because nothing was measured. A note list on a phone has the fewest: ten.
    expect(words.length).toBeGreaterThanOrEqual(10);
    expect(words.filter((word) => !word.mono && word.family !== 'Mona Sans')).toEqual([]);
    expect(words.filter((word) => word.mono && word.family !== 'ui-monospace')).toEqual([]);
    expect(words.filter((word) => word.size < 11)).toEqual([]);
  });
}

test('the width axis is in the font: titles are really set wide', async ({ page }) => {
  await page.goto('/about');
  const [narrow, normal, wide] = await page.evaluate(async () => {
    await document.fonts.ready;
    const probe = document.createElement('span');
    probe.textContent = 'Testing';
    probe.style.cssText = 'position:absolute;font-size:100px';
    document.body.append(probe);
    const widths = ['75%', '100%', '125%'].map((stretch) => {
      probe.style.fontStretch = stretch;
      return probe.getBoundingClientRect().width;
    });
    probe.remove();
    return widths;
  });
  expect(narrow! / normal!).toBeLessThan(0.95);
  expect(wide! / normal!).toBeGreaterThan(1.05);
});

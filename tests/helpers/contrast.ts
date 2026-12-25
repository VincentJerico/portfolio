import type { Locator, Page } from '@playwright/test';
import { luminance, srgb } from './colour';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The pixels of a PNG inside each box (in its own pixels), each packed as 0xRRGGBB. */
async function pixelsIn(page: Page, png: Buffer, boxes: Box[] | null): Promise<number[][]> {
  return page.evaluate(
    async ([base64, areas]) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      const whole = [{ x: 0, y: 0, width: image.width, height: image.height }];
      return (areas ?? whole).map((area) => {
        const width = Math.max(1, Math.round(area.width));
        const height = Math.max(1, Math.round(area.height));
        const { data } = context.getImageData(
          Math.round(area.x),
          Math.round(area.y),
          width,
          height,
        );
        return Array.from(
          { length: width * height },
          (_, i) => (data[i * 4]! << 16) | (data[i * 4 + 1]! << 8) | data[i * 4 + 2]!,
        );
      });
    },
    [png.toString('base64'), boxes] as const,
  );
}

const luminanceOf = (packed: number) =>
  luminance([packed >> 16, (packed >> 8) & 255, packed & 255]);

/** The luminance of every pixel in a PNG, darkest first. */
export async function luminances(page: Page, png: Buffer): Promise<number[]> {
  const [pixels = []] = await pixelsIn(page, png, null);
  return pixels.map(luminanceOf).sort((a, b) => a - b);
}

export interface Reading {
  text: string;
  /** In CSS pixels: WCAG asks 3 of text from 24 px up, and 4.5 of the rest. */
  fontSize: number;
  ratio: number;
}

/**
 * The contrast of texts over whatever is really painted behind them, which axe cannot judge when that is
 * a canvas or a picture: the words are hidden, the place they stand is photographed, and each text's
 * colour is compared with every pixel there. The ratio is the one that 99% of the pixels reach, so a
 * speck of noise never decides. The texts must be on screen and done fading. An icon button is held to the
 * same measure as its words would be.
 */
export async function contrastsBehind(page: Page, texts: Locator): Promise<Reading[]> {
  const found = await texts.evaluateAll((elements) =>
    elements.map((el) => {
      // Only where letters stand: a paragraph's box can reach far past its last word. Words for screen
      // readers only are clipped to a single pixel.
      const rects: DOMRect[] = [];
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        if (walk.currentNode.parentElement!.getBoundingClientRect().width <= 1) continue;
        const range = document.createRange();
        range.selectNodeContents(walk.currentNode);
        rects.push(...[...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0));
      }
      // A button that shows an icon and no words stands where its icon does.
      const icon = el.querySelector('svg');
      let painted: string | undefined;
      if (rects.length === 0 && icon) {
        rects.push(icon.getBoundingClientRect());
        // What its first shape is really painted with, which need not be the button's own colour.
        const shape = [...icon.querySelectorAll('path, circle, rect')].find(
          (part) => !part.closest('mask, clipPath, defs'),
        )!;
        const { fill, stroke } = getComputedStyle(shape);
        painted = fill === 'none' ? stroke : fill;
      }
      let opacity = 1;
      for (let at: Element | null = el; at; at = at.parentElement)
        opacity *= Number(getComputedStyle(at).opacity);
      const { color: ink, fontSize } = getComputedStyle(el);
      return {
        text: el.textContent!.trim(),
        color: painted ?? ink,
        fontSize: parseFloat(fontSize),
        opacity,
        left: Math.min(...rects.map((r) => r.left)),
        top: Math.min(...rects.map((r) => r.top)),
        right: Math.max(...rects.map((r) => r.right)),
        bottom: Math.max(...rects.map((r) => r.bottom)),
        screen: { width: window.innerWidth, height: window.innerHeight },
      };
    }),
  );
  if (found.length === 0) throw new Error('No text to measure');
  for (const { text, opacity, left, top, right, bottom, screen } of found) {
    const inside = left >= 0 && top >= 0 && right <= screen.width && bottom <= screen.height;
    if (!inside) throw new Error(`"${text}" is not whole on screen`);
    if (opacity < 0.99) throw new Error(`"${text}" is still fading (opacity ${opacity})`);
  }

  // The fill colour hides the letters and nothing else: `color` would ease back afterwards, and spoil
  // the next reading of the same text.
  const hide = await page.addStyleTag({
    content:
      '[data-measured], [data-measured] * { -webkit-text-fill-color: transparent !important; background-image: none !important; text-decoration-line: none !important; transition: none !important; } [data-measured] svg { visibility: hidden !important; }',
  });
  await texts.evaluateAll((elements) =>
    elements.forEach((el) => el.setAttribute('data-measured', '')),
  );
  const x = Math.floor(Math.min(...found.map((f) => f.left)));
  const y = Math.floor(Math.min(...found.map((f) => f.top)));
  const clip = {
    x,
    y,
    width: Math.ceil(Math.max(...found.map((f) => f.right))) - x,
    height: Math.ceil(Math.max(...found.map((f) => f.bottom))) - y,
  };
  const png = await page.screenshot({ clip, scale: 'css' });
  await texts.evaluateAll((elements) =>
    elements.forEach((el) => el.removeAttribute('data-measured')),
  );
  await hide.evaluate((el) => (el as Element).remove());

  const behind = await pixelsIn(
    page,
    png,
    found.map((f) => ({
      x: f.left - x,
      y: f.top - y,
      width: f.right - f.left,
      height: f.bottom - f.top,
    })),
  );
  const readings: Reading[] = [];
  for (const [i, { text, color, fontSize }] of found.entries()) {
    const ink = luminance(await srgb(page, color));
    const ratios = behind[i]!.map(luminanceOf)
      .map((l) => (Math.max(ink, l) + 0.05) / (Math.min(ink, l) + 0.05))
      .sort((a, b) => a - b);
    readings.push({ text, fontSize, ratio: ratios[Math.floor(ratios.length * 0.01)]! });
  }
  return readings;
}

/** The same for one text. */
export async function contrastBehind(page: Page, text: Locator): Promise<number> {
  return (await contrastsBehind(page, text.first()))[0]!.ratio;
}

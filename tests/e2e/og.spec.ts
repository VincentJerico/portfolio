import { expect, test, type Page } from '../helpers/test';
import { withoutRoom } from '../helpers/room';
import { visibleNotes } from '../../src/content/notes';
import { navItems } from '../../src/lib/nav-items';
import { projectsInOrder } from '../../src/lib/content';

const ROUTES = [
  ...navItems().map((i) => i.href),
  ...projectsInOrder().map((p) => `/projects/${p.slug}`),
  ...visibleNotes().map((n) => `/notes/${n.slug}`),
];

for (const route of ROUTES) {
  test(`${route} has a 1200x630 PNG social card with alt text`, async ({ page, request }) => {
    await withoutRoom(page);
    await page.goto(route);
    const imageUrl = await page
      .locator('meta[property="og:image"]')
      .first()
      .getAttribute('content');
    await expect(page.locator('meta[property="og:image:alt"]').first()).toHaveAttribute(
      'content',
      /.{10,}/,
    );
    const response = await request.get(new URL(imageUrl!).pathname);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('image/png');
    const png = await response.body();
    expect({ width: png.readUInt32BE(16), height: png.readUInt32BE(20) }).toEqual({
      width: 1200,
      height: 630,
    });
  });
}

/** How many colours a card has in the strip where a picture runs off its right edge (lib/og.tsx). */
async function coloursAtTheEdge(page: Page, png: Buffer): Promise<number> {
  return page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const pixels = new Uint32Array(context.getImageData(1100, 0, 100, image.height).data.buffer);
    return new Set(pixels).size;
  }, png.toString('base64'));
}

// Vincent asked for the screenshot of Roll a Restaurant to be removed (C65).
test('the card of Roll a Restaurant has no picture, unlike the others', async ({
  page,
  request,
}) => {
  const card = async (slug: string) =>
    (await request.get(`/projects/${slug}/opengraph-image`)).body();
  expect(await coloursAtTheEdge(page, await card('gercon'))).toBeGreaterThan(100);
  expect(await coloursAtTheEdge(page, await card('roll-a-restaurant'))).toBe(1);
});

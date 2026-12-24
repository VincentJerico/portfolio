import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BRAND } from '@/lib/brand-colours';
import { toRgb } from '@/lib/contrast';
import { parseTokens } from '@/lib/tokens';

// C55 D11: the colours outside CSS (share images, favicon, theme-color) are the OKLCH tokens, in hex.
const css = readFileSync(new URL('../../src/styles/tokens.css', import.meta.url), 'utf8');
const { light, dark } = parseTokens(css);
const hex = (rgb: number[]) =>
  `#${rgb
    .map((c) =>
      Math.round(c * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
const over = (fg: string, bg: string, alpha: number) =>
  hex(toRgb(fg).map((c, i) => c * alpha + toRgb(bg)[i]! * (1 - alpha)));
const alphaOf = (colour: string) => Number(/\/\s*([\d.]+)\)$/.exec(colour)![1]);

describe('brand colours', () => {
  it('are the tokens, converted from OKLCH', () => {
    expect(BRAND).toEqual({
      night: hex(toRgb(dark.bg!)),
      day: hex(toRgb(light.bg!)),
      ink: hex(toRgb(dark.text!)),
      muted: hex(toRgb(dark['text-muted']!)),
      // The rule is the ink at 16%, laid over the night.
      line: over(dark.text!, dark.bg!, alphaOf(dark.border!)),
    });
  });

  it('are the only colours the share images use', () => {
    const og = readFileSync(new URL('../../src/lib/og.tsx', import.meta.url), 'utf8');
    expect(og.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).toEqual([]);
  });

  // One screen in the dark room, and its reflection on the floor.
  it('paint the favicon in night, ink and line', () => {
    const icon = readFileSync(new URL('../../src/app/icon.svg', import.meta.url), 'utf8');
    const used = new Set((icon.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).map((c) => c.toLowerCase()));
    expect([...used].sort()).toEqual([BRAND.night, BRAND.ink, BRAND.line].sort());
  });
});

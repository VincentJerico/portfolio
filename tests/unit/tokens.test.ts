import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrastRatio, relativeLuminance, toRgb } from '@/lib/contrast';
import { parseTokens, TOKEN_NAMES, TOKEN_PAIRS } from '@/lib/tokens';

const css = readFileSync(new URL('../../src/styles/tokens.css', import.meta.url), 'utf8');
const themes = parseTokens(css);

describe('tokens.css', () => {
  it.each(['dark', 'light'] as const)('%s theme defines every token', (theme) => {
    expect(Object.keys(themes[theme]).sort()).toEqual([...TOKEN_NAMES].sort());
  });

  // C65: the room starts with its lights off for everyone, also without JavaScript.
  it('makes dark the default, and light the class the switch adds', () => {
    expect(css).toMatch(/(?:^|\n):root,\n\.dark\s*\{[^}]*color-scheme:\s*dark;/);
    expect(css).toMatch(/(?:^|\n)\.light\s*\{[^}]*color-scheme:\s*light;/);
    expect(relativeLuminance(themes.dark.bg!)).toBeLessThan(relativeLuminance(themes.dark.text!));
    expect(relativeLuminance(themes.light.bg!)).toBeGreaterThan(
      relativeLuminance(themes.light.text!),
    );
  });

  it('has two token blocks and no other theme', () => {
    const selectors = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{/g)].map((m) =>
      m[1]!.trim(),
    );
    expect(selectors).toEqual([':root,\n.dark', '.light']);
  });

  // C54: every colour token is written in OKLCH.
  it.each(['dark', 'light'] as const)('%s theme is written in OKLCH', (theme) => {
    const notOklch = Object.entries(themes[theme]).filter(
      ([, value]) => !value.startsWith('oklch('),
    );
    expect(notOklch).toEqual([]);
  });

  // C54: the page and its two surfaces step evenly in lightness.
  it.each(['dark', 'light'] as const)('%s surfaces step evenly in lightness', (theme) => {
    const lightness = (name: 'bg' | 'surface' | 'surface-2') =>
      Number(/oklch\(\s*([\d.]+)/.exec(themes[theme][name]!)![1]);
    const first = lightness('surface') - lightness('bg');
    const second = lightness('surface-2') - lightness('surface');
    expect(Math.abs(first - second)).toBeLessThanOrEqual(0.002);
  });

  // C54: lines are the text colour at low alpha, so they read the same on any surface.
  it.each(['dark', 'light'] as const)('%s border is the text colour at low alpha', (theme) => {
    const [, lch, alpha] = /oklch\(([^/)]+)\/\s*([\d.]+)\)/.exec(themes[theme].border!) ?? [];
    expect(lch?.trim()).toBe(/oklch\(([^/)]+)\)/.exec(themes[theme].text!)![1]!.trim());
    expect(Number(alpha)).toBeLessThanOrEqual(0.25);
  });

  // C65: the only colour in the room comes from the pictures, so links are ink.
  it.each(['dark', 'light'] as const)('%s theme has no accent colour', (theme) => {
    expect(themes[theme].accent).toBe(themes[theme].text);
    expect(themes[theme]['focus-ring']).toBe(themes[theme].text);
  });

  // Vincent (C48): no surface or text should read as white or black, not just avoid #fff and #000.
  it.each(['dark', 'light'] as const)(
    '%s theme has nothing that reads as white or black',
    (theme) => {
      const extremes = Object.entries(themes[theme])
        .map(([name, value]) => [name, relativeLuminance(value)] as const)
        .filter(([, luminance]) => luminance < 0.01 || luminance > 0.91);
      expect(extremes).toEqual([]);
    },
  );

  it.each(['dark', 'light'] as const)('%s theme uses no pure black or pure white', (theme) => {
    const pure = Object.entries(themes[theme]).filter(([, value]) => {
      const rgb = toRgb(value);
      return rgb.every((c) => c === 0) || rgb.every((c) => c === 1);
    });
    expect(pure).toEqual([]);
  });
});

describe.each(['dark', 'light'] as const)('%s theme contrast', (theme) => {
  it.each(TOKEN_PAIRS)('$fg on $bg >= $min ($use)', ({ fg, bg, min }) => {
    const ratio = contrastRatio(themes[theme][fg]!, themes[theme][bg]!);
    expect(ratio, `${theme}: ${fg} on ${bg} is ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(min);
  });
});

// C54: every gradient and colour mix in the stylesheet interpolates in OKLCH. A fade to transparent goes
// through OKLab instead, the same space without a hue: Chrome 159 turned the page's colour towards red on
// the way, a brown band behind the top bar.
describe('globals.css', () => {
  const globals = readFileSync(new URL('../../src/app/globals.css', import.meta.url), 'utf8');
  it('mixes and blends colours in OKLCH', () => {
    const calls = [...globals.matchAll(/(color-mix|linear-gradient|radial-gradient)\(([^;]*)/g)];
    expect(calls.length).toBeGreaterThan(0);
    const notOklch = calls.map((m) => m[0]).filter((call) => !/\bin oklch\b/.test(call));
    expect(notOklch.filter((call) => !/\bin oklab\b/.test(call))).toEqual([]);
  });
  it('fades to transparent without a hue', () => {
    const gradients = [...globals.matchAll(/linear-gradient\(([^;]*)/g)].map((m) => m[0]);
    const fades = gradients.filter((call) => /\btransparent\b/.test(call));
    expect(fades.length).toBeGreaterThan(0);
    expect(fades.filter((call) => !/-gradient\(\s*in oklab\b/.test(call))).toEqual([]);
  });
});

// C54 T9: full-height sizes use the dynamic or small viewport units, never plain vh.
describe('viewport units', () => {
  it('uses no plain vh in globals.css', () => {
    const globals = readFileSync(new URL('../../src/app/globals.css', import.meta.url), 'utf8');
    const code = globals.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(code.match(/\b\d+(\.\d+)?vh\b/g) ?? []).toEqual([]);
  });
});

// The drawn room fades in over the page, so its walls are the page's two backgrounds. The shader works
// on squared colours; the numbers may be two steps off (of 255), which nobody can see.
describe('the room', () => {
  const engine = readFileSync(
    new URL('../../src/components/room/engine.ts', import.meta.url),
    'utf8',
  );
  it.each([
    ['NIGHT', 'dark'],
    ['DAY', 'light'],
  ] as const)('%s is the background of the %s theme', (name, theme) => {
    const numbers = new RegExp(`const ${name}: Vec3 = \\[([^\\]]+)\\]`).exec(engine)?.[1];
    const wall = numbers?.split(',').map((n) => Math.sqrt(Number(n))) ?? [];
    expect(wall).toHaveLength(3);
    toRgb(themes[theme].bg!).forEach((channel, i) =>
      expect(Math.abs(channel - wall[i]!)).toBeLessThanOrEqual(2 / 255),
    );
  });
});

/**
 * The site's colours in hex, for the places CSS can't reach: the share images (Satori reads hex), the
 * favicon and the browser's theme-color. They are the OKLCH tokens in src/styles/tokens.css, converted;
 * tests/unit/brand-colours.test.ts keeps them equal (C55 D11).
 */
export const BRAND = {
  /** The page with the lights off, and on. */
  night: '#1b1922',
  day: '#d9d7dd',
  /** The text on night, and its quieter shade. */
  ink: '#ece7e4',
  muted: '#b3acb4',
  /** The rule: the ink at 16% over night. */
  line: '#3c3a41',
} as const;

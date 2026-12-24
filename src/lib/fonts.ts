import { Mona_Sans } from 'next/font/google';

// Decision C65: one family for everything. Mona Sans is variable in weight and width, so titles are set
// wide and calm, and text at its normal width. Code, IDs and hashes use the reader's own monospace face
// (globals.css), which costs no download.
export const monaSans = Mona_Sans({
  subsets: ['latin'],
  display: 'swap',
  axes: ['wdth'],
  variable: '--font-mona',
});

export const fontVariables = monaSans.variable;

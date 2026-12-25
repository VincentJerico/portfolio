import { Fragment, type CSSProperties } from 'react';
import { qaAreas } from '@/content';

const texts = qaAreas.map((area, n) => (n < qaAreas.length - 1 ? `${area},` : area));
const lengthOf = (some: string[]) => some.join(' ').length;

/** How far down the sentence the middle of an area stands, 0 to 1. It lights up when that place does. */
const placeOf = (n: number) =>
  (lengthOf(texts.slice(0, n)) + lengthOf(texts.slice(0, n + 1))) / 2 / lengthOf(texts);

/** What every BossLabs build is tested for: one sentence of large words that lights up along the scroll. */
export function Areas() {
  return (
    // Safari takes an unmarked list for plain text, and these run on as one.
    <ul role="list" className="areas" aria-label="What I test">
      {texts.map((text, n) => (
        <Fragment key={text}>
          {/* A real space and a real comma, so a copy of the sentence reads like it. */}
          {n > 0 && ' '}
          {/* One piece of text, so VoiceOver reads an area at a time and not a word. */}
          <li className="area" style={{ '--at': placeOf(n).toFixed(3) } as CSSProperties}>
            {text}
          </li>
        </Fragment>
      ))}
    </ul>
  );
}

import { Fragment, type CSSProperties } from 'react';

/**
 * A page title whose words come up from the floor one after another (globals.css, .title-word). The
 * words are separate boxes with real spaces between them, so it reads, copies and wraps as plain text.
 */
export function Title({ text, className }: { text: string; className?: string }) {
  return (
    <h1 className={className}>
      {text.split(/\s+/).map((word, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <span className="title-word" style={{ '--i': i } as CSSProperties}>
            {word}
          </span>
        </Fragment>
      ))}
    </h1>
  );
}

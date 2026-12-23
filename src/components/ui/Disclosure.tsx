import type { ReactNode } from 'react';

/**
 * Detail that opens on demand (C55 D19): a native disclosure, so it works without JavaScript, find in
 * page opens it, and print shows it open (globals.css). Nothing inside is removed, only folded.
 */
export function Disclosure({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  return (
    <details className="disclosure group/fold">
      <summary className="inline-flex min-h-11 items-center text-[0.9375rem] text-accent">
        <span
          aria-hidden="true"
          className="mr-2 font-mono transition-transform group-open/fold:rotate-90 motion-reduce:transition-none"
        >
          ›
        </span>
        {summary}
      </summary>
      <div className="pt-4">{children}</div>
    </details>
  );
}

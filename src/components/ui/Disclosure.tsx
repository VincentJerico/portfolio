import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * Detail that opens on demand (C55 D19): a native disclosure, so it works without JavaScript, find in
 * page opens it, and print shows it open (globals.css). Nothing inside is removed, only folded.
 */
export function Disclosure({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  return (
    <details className="disclosure group/fold">
      <summary className="inline-flex min-h-11 items-center gap-2 text-lg font-medium">
        <ChevronRight
          aria-hidden="true"
          className="size-4 transition-transform duration-300 group-open/fold:rotate-90"
        />
        {summary}
      </summary>
      <div className="pt-3 pb-4">{children}</div>
    </details>
  );
}

import type { ReactNode } from 'react';

interface SectionProps {
  id: string;
  title: string;
  /** From 1024px up the heading stands on the left and the content beside it. */
  split?: boolean;
  children: ReactNode;
}

/** A labelled region: its h2 names the landmark, so screen-reader users can jump between sections. */
export function Section({ id, title, split, children }: SectionProps) {
  const headingId = `${id}-heading`;
  return (
    <section id={id} aria-labelledby={headingId} className={`scroll-mt-20 ${split ? 'split' : ''}`}>
      <h2 id={headingId} className={split ? undefined : 'mb-6'}>
        {title}
      </h2>
      {children}
    </section>
  );
}

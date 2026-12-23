import type { ReactNode } from 'react';

interface SectionProps {
  id: string;
  title: string;
  /** A small mono line under the heading: a date, a count, a condition. */
  note?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** A labelled region: its h2 names the landmark, so screen-reader users can jump between sections. */
export function Section({ id, title, note, action, children, className = '' }: SectionProps) {
  const headingId = `${id}-heading`;
  return (
    <section id={id} aria-labelledby={headingId} className={`scroll-mt-20 ${className}`}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h2 id={headingId}>{title}</h2>
          {note && <p className="label-mono mt-2 text-ink-muted">{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

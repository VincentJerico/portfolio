import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { ViewTransition } from 'react';

export interface WorkItem {
  href: string;
  name: string;
  /** A few words beside the name: what the work found, or when it ran. */
  line?: string;
  /** The view-transition name the row's name shares with the page title it opens. */
  morph?: string;
}

type HeadingLevel = 'h2' | 'h3';

/** The item's name as its link. The link's overlay covers the nearest positioned ancestor. */
export function WorkLink({ item }: { item: WorkItem }) {
  const name = <span>{item.name}</span>;
  return (
    <Link
      href={item.href}
      className="work-row-link"
      {...(item.morph ? { transitionTypes: ['morph'], 'data-morph': '' } : {})}
    >
      {item.morph ? (
        <ViewTransition name={item.morph} share="morph" default="none">
          {name}
        </ViewTransition>
      ) : (
        name
      )}
    </Link>
  );
}

/**
 * The inside of one row (C64): the name and one short line, nothing else. Hover or focus nudges it and
 * takes the accent (globals.css, .work-row).
 */
export function WorkRowBody({
  item,
  headingLevel = 'h3',
}: {
  item: WorkItem;
  headingLevel?: HeadingLevel;
}) {
  const Heading = headingLevel;
  return (
    <>
      <Heading className="work-row-name">
        <WorkLink item={item} />
      </Heading>
      {item.line && <p className="work-row-line">{item.line}</p>}
      <ArrowRight aria-hidden="true" className="work-row-arrow icon-strong size-5" />
    </>
  );
}

/** Work as a list of big names between thin rules (C51). */
export function WorkList({
  items,
  headingLevel = 'h3',
}: {
  items: readonly WorkItem[];
  headingLevel?: HeadingLevel;
}) {
  return (
    <ul className="work-list">
      {items.map((item) => (
        <li key={item.href} className="work-row">
          <WorkRowBody item={item} headingLevel={headingLevel} />
        </li>
      ))}
    </ul>
  );
}

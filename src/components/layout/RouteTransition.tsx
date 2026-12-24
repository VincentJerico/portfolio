'use client';

import { usePathname } from 'next/navigation';
import { ViewTransition, type ReactNode } from 'react';

/**
 * P5: keyed by pathname, so a page change is an exit/enter, while in-page updates on the same path (the
 * projects filter syncing ?category=) are not animated: an update transition there swallowed keyboard
 * focus and clicks. The lights go down on the page you leave and come up on the next (.page-exit and
 * .page-enter, C65). A link tagged `morph` or `next` also sends the project's picture flying between them.
 * Off under reduced motion.
 */
export function RouteTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <ViewTransition key={pathname} update="none" enter="page-enter" exit="page-exit">
      {children}
    </ViewTransition>
  );
}

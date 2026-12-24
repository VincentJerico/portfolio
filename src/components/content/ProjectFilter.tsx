'use client';

import { Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';

interface FilterCard {
  slug: string;
  /** The project's name, offered in the search's list of matches. */
  name: string;
  category: string;
  /** Everything a visitor might type to find this project: name, words, tools. */
  text: string;
  /** The card's contents (ProjectCard), rendered on the server. */
  card: ReactNode;
}

interface ProjectFilterProps {
  /** The page's title: the search and the filters stand level with it where there is room. */
  title: ReactNode;
  categories: { value: string; label: string }[];
  cards: FilterCard[];
}

const ALL = 'all';
// The search's list of matches stops at six names.
const MAX_MATCHES = 6;
// The site's shared motion (C50): the --ease-snap curve, 400 ms to arrive or move, 180 ms to leave.
const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
const ARRIVE = 400;
const LEAVE = 180;

interface Snapshot {
  /** Position relative to the list, so scrolling between filters never skews a move. */
  x: number;
  y: number;
  width: number;
  height: number;
  node: HTMLElement;
}

/**
 * Animates the result list when it changes, without a view transition (one swallowed clicks and
 * focus on this page, so the input and chips must stay live): cards that stay glide from their old
 * place, new cards rise in with the site's shared rise, and removed cards leave a copy behind that
 * lifts away. Transforms on
 * cards and opacity on the aria-hidden copies only. Off under reduced motion.
 */
function useResultMotion(
  list: React.RefObject<HTMLUListElement | null>,
  ghosts: React.RefObject<HTMLDivElement | null>,
  shownKey: string,
) {
  const last = useRef(new Map<string, Snapshot>());
  useLayoutEffect(() => {
    const ul = list.current;
    const layer = ghosts.current;
    const before = last.current;
    const next = new Map<string, Snapshot>();
    if (!ul || !layer) {
      last.current = next;
      return;
    }
    const origin = ul.getBoundingClientRect();
    const items = [...ul.querySelectorAll<HTMLElement>(':scope > li[data-slug]')];
    for (const li of items) {
      const box = li.getBoundingClientRect();
      next.set(li.dataset.slug!, {
        x: box.left - origin.left,
        y: box.top - origin.top,
        width: box.width,
        height: box.height,
        node: li,
      });
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (before.size > 0 && !reduced) {
      let entered = 0;
      for (const [slug, now] of next) {
        const then = before.get(slug);
        if (then) {
          const dx = then.x - now.x;
          const dy = then.y - now.y;
          if (dx || dy) {
            now.node.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], {
              duration: ARRIVE,
              easing: EASE,
            });
          }
        } else {
          now.node.animate([{ translate: '0 16px' }, { translate: '0 0' }], {
            duration: ARRIVE,
            easing: EASE,
            delay: Math.min(entered++, 6) * 40,
            fill: 'backwards',
          });
        }
      }
      for (const [slug, then] of before) {
        if (next.has(slug)) continue;
        const ghost = then.node.cloneNode(true) as HTMLElement;
        ghost.removeAttribute('data-slug');
        // Outside its list a copied item would show a bullet; a block has none.
        Object.assign(ghost.style, {
          display: 'block',
          position: 'absolute',
          left: `${then.x}px`,
          top: `${then.y}px`,
          width: `${then.width}px`,
          height: `${then.height}px`,
          margin: '0',
        });
        layer.append(ghost);
        ghost
          .animate(
            [
              { translate: '0 0', opacity: 1 },
              { translate: '0 -8px', opacity: 0 },
            ],
            { duration: LEAVE, easing: EASE, fill: 'forwards' },
          )
          .finished.catch(() => {})
          .finally(() => ghost.remove());
      }
    }
    // A removed card's element keeps its contents after React detaches it, so it can be copied then.
    last.current = next;
  }, [list, ghosts, shownKey]);
}
const EVENT = 'project-filter-change';
const noop = () => () => {};

// The list of matches needs room beside the results. On a phone it would cover them, and they already
// change as you type.
const ROOMY = '(min-width: 48rem)';
function subscribeRoomy(onChange: () => void) {
  const query = window.matchMedia(ROOMY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function subscribe(onChange: () => void) {
  window.addEventListener('popstate', onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

/**
 * Type-to-search plus a category filter synced to `?category=`; the two combine, and the result list
 * scrolls with the page. The server renders every card (so visitors without
 * JavaScript see them all); the filter bar appears only once hydrated.
 */
export function ProjectFilter({ title, categories, cards }: ProjectFilterProps) {
  const hydrated = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const requested = useSyncExternalStore(
    subscribe,
    () => new URLSearchParams(window.location.search).get('category') ?? ALL,
    () => ALL,
  );
  const roomy = useSyncExternalStore(
    subscribeRoomy,
    () => window.matchMedia(ROOMY).matches,
    () => false,
  );
  const [query, setQuery] = useState('');
  // The combobox (C55 D17): whether its list is open, and which match the arrow keys are on.
  const [listOpen, setListOpen] = useState(false);
  const [activeMatch, setActiveMatch] = useState(-1);
  const router = useRouter();
  const listRef = useRef<HTMLUListElement>(null);
  const ghostsRef = useRef<HTMLDivElement>(null);
  const active = categories.some((c) => c.value === requested) ? requested : ALL;
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = cards.filter(
    (c) =>
      (active === ALL || c.category === active) &&
      terms.every((term) => c.text.toLowerCase().includes(term)),
  );

  useResultMotion(listRef, ghostsRef, shown.map((c) => c.slug).join(' '));

  // A project whose own name was typed comes before one that only mentions it.
  const named = (card: FilterCard) => terms.every((term) => card.name.toLowerCase().includes(term));
  const matches =
    terms.length > 0
      ? [...shown.filter(named), ...shown.filter((card) => !named(card))].slice(0, MAX_MATCHES)
      : [];
  const expanded = roomy && listOpen && matches.length > 0;
  const narrowed = terms.length > 0 || active !== ALL;

  function onSearchKey(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (matches.length === 0) return;
      event.preventDefault();
      setListOpen(true);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActiveMatch((i) => (i + step + matches.length) % matches.length);
    } else if (event.key === 'Enter' && expanded && activeMatch >= 0) {
      event.preventDefault();
      router.push(`/projects/${matches[activeMatch]!.slug}`);
    } else if (event.key === 'Escape' && expanded) {
      // The first Escape closes the list; the next one clears the search (not every browser's
      // search field does that itself).
      event.preventDefault();
      setListOpen(false);
      setActiveMatch(-1);
    } else if (event.key === 'Escape' && query) {
      event.preventDefault();
      setQuery('');
    }
  }

  function choose(value: string) {
    const url = new URL(window.location.href);
    if (value === ALL) url.searchParams.delete('category');
    else url.searchParams.set('category', value);
    window.history.replaceState(null, '', url);
    window.dispatchEvent(new Event(EVENT));
  }

  const options = [{ value: ALL, label: 'All' }, ...categories];

  return (
    <div>
      <div className="projects-top">
        {title}
        {/* Rendered on the server too, but invisible (and so unfocusable and unannounced) until
            hydrated: it reserves its space, so the grid never jumps (spec 12.5 CLS). */}
        <div
          className={`flex flex-wrap items-end gap-x-10 gap-y-4 lg:justify-end ${hydrated ? '' : 'invisible'}`}
        >
          <div className="relative flex w-full max-w-md flex-col lg:w-72">
            <label htmlFor="project-search" className="label mb-1.5 text-ink-muted">
              Search projects
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute bottom-3 left-0 size-5 text-ink-muted"
            />
            <input
              id="project-search"
              type="search"
              role="combobox"
              aria-expanded={expanded}
              aria-controls="project-matches"
              aria-autocomplete="list"
              aria-activedescendant={
                expanded && activeMatch >= 0
                  ? `project-match-${matches[activeMatch]!.slug}`
                  : undefined
              }
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setListOpen(true);
                setActiveMatch(-1);
              }}
              onKeyDown={onSearchKey}
              onBlur={() => setListOpen(false)}
              aria-describedby="project-search-hint"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
              className="block min-h-11 w-full border-0 border-b border-ink-muted bg-transparent py-2 pr-0 pl-8 text-lg text-ink hover:border-ink"
            />
            {/* Not live: the count below already says how many match, once. */}
            <ul
              id="project-matches"
              role="listbox"
              aria-label="Matching projects"
              hidden={!expanded}
              // Over the page, not in its flow: typing never pushes the chips and results down.
              className="absolute inset-x-0 top-full mt-1 z-20 rounded-inner border border-ink-muted bg-surface px-3"
            >
              {matches.map((match, i) => (
                <li
                  key={match.slug}
                  id={`project-match-${match.slug}`}
                  role="option"
                  data-match={match.slug}
                  aria-selected={i === activeMatch}
                  // Keeps focus in the field, so the list doesn't close before the click lands.
                  onMouseDown={(event) => event.preventDefault()}
                  // A click from any source: a pointer, voice control or switch access.
                  onClick={() => router.push(`/projects/${match.slug}`)}
                  className="flex min-h-11 cursor-pointer items-center text-[0.9375rem] text-ink underline-offset-4 aria-selected:underline"
                >
                  {match.name}
                </li>
              ))}
            </ul>
            <p id="project-search-hint" className="sr-only">
              By name, tool or result, like Playwright or OWASP.
            </p>
          </div>
          <div role="group" aria-label="Filter by category" className="-mx-2.5 flex flex-wrap">
            {options.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={active === value}
                onClick={() => choose(value)}
                className="min-h-11 min-w-11 px-2.5 text-lg text-ink-muted underline-offset-[0.3em] hover:text-ink aria-pressed:text-ink aria-pressed:underline"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
      <p role="status" aria-live="polite" className="label my-5 min-h-6 leading-6 text-ink-muted">
        {hydrated && narrowed && (
          <>
            Showing {/* The count rolls up to its new value whenever the results change. */}
            <span key={shown.length} className="count-roll inline-block">
              {shown.length}
            </span>{' '}
            of {cards.length} projects
          </>
        )}
      </p>
      <section aria-labelledby="all-projects-heading" className="relative">
        <h2 id="all-projects-heading" className="sr-only">
          All projects
        </h2>
        {/* Copies of removed cards shrink away here; React never renders into it. */}
        <div
          ref={ghostsRef}
          aria-hidden="true"
          inert
          className="pointer-events-none absolute inset-0 z-10"
        />
        {/* Always mounted, even when empty, so the last cards can still leave. */}
        <ul ref={listRef} className="cards">
          {shown.map(({ slug, card }) => (
            <li key={slug} data-slug={slug} className="card">
              {card}
            </li>
          ))}
        </ul>
      </section>
      {shown.length === 0 && (
        <div className="reveal-in border-y border-line py-6">
          <p className="text-ink">
            {terms.length > 0
              ? `No projects match "${query.trim()}"${active === ALL ? '' : ' in this category'}.`
              : 'No projects in this category.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              choose(ALL);
            }}
            className="mt-2 inline-flex min-h-11 items-center underline underline-offset-4"
          >
            Show all projects
          </button>
        </div>
      )}
    </div>
  );
}

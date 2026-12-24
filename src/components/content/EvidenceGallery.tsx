'use client';

import { Maximize2, X } from 'lucide-react';
import Image from 'next/image';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { morph } from '@/lib/morph';
import type { Image as EvidenceImage } from '@/content/schema';

function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('button, a[href], [tabindex="0"]')].filter(
    (el) => el.getClientRects().length > 0,
  );
}

/** How tall a thumbnail may be, in rem. */
const TALLEST = 24;

/** Evidence thumbnails; each opens full size in a native modal dialog (spec 7.3.10). */
export function EvidenceGallery({ images }: { images: readonly EvidenceImage[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  // Thumbnails load lazily; each shows a pending placeholder until it has painted.
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(new Set());
  const dialogRef = useRef<HTMLDialogElement>(null);
  const spaceRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (openIndex !== null && !dialog.open) dialog.showModal();

    const onClose = () => {
      setOpenIndex(null);
      openerRef.current?.focus();
    };
    // Closing shrinks the full view back into its thumbnail. Esc is caught so it can do the same.
    const onCancel = (event: Event) => {
      event.preventDefault();
      shrink();
    };
    // A click beside the picture closes it: on the backdrop (the dialog element itself), or on the empty
    // space around it, which is all there is on a phone.
    const onClick = (event: MouseEvent) => {
      if (event.target === dialog || event.target === spaceRef.current) shrink();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const items = focusables(dialog);
      const first = items[0];
      const last = items.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    dialog.addEventListener('close', onClose);
    dialog.addEventListener('cancel', onCancel);
    dialog.addEventListener('click', onClick);
    dialog.addEventListener('keydown', onKeyDown);
    return () => {
      dialog.removeEventListener('close', onClose);
      dialog.removeEventListener('cancel', onCancel);
      dialog.removeEventListener('click', onClick);
      dialog.removeEventListener('keydown', onKeyDown);
    };
  }, [openIndex]);

  const current = openIndex === null ? undefined : images[openIndex];

  // The thumbnail grows into the full view, and the full view shrinks back into it.
  function grow(opener: HTMLButtonElement, index: number) {
    openerRef.current = opener;
    morph(opener, () => {
      flushSync(() => setOpenIndex(index));
      const dialog = dialogRef.current;
      if (dialog && !dialog.open) dialog.showModal();
      return dialog;
    });
  }
  function shrink() {
    const dialog = dialogRef.current;
    if (!dialog?.open) return;
    morph(dialog, () => {
      flushSync(() => dialog.close());
      return openerRef.current;
    });
  }

  return (
    <>
      <ul className="grid gap-6 md:grid-cols-2">
        {images.map((image, i) => (
          <li
            key={image.src}
            id={`evidence-${i}`}
            // Of three, the first stands beside the other two, so no cell is left empty.
            className={`scroll-mt-20 ${images.length === 3 && i === 0 ? 'md:row-span-2' : ''}`}
          >
            <figure className="flex h-full flex-col">
              <button
                type="button"
                onClick={(event) => grow(event.currentTarget, i)}
                className={`group relative flex min-h-24 flex-1 items-center justify-center overflow-hidden rounded-outer bg-surface-2 p-(--inset) ${
                  loaded.has(image.src) ? '' : 'skeleton'
                }`}
              >
                <span className="sr-only">Enlarge image: {image.caption ?? image.alt}</span>
                <Image
                  src={image.src}
                  alt=""
                  width={image.width}
                  height={image.height}
                  sizes="(min-width: 768px) 45vw, 100vw"
                  onLoad={() => setLoaded((previous) => new Set(previous).add(image.src))}
                  // Its own size at most. Left to itself (`auto`), a dense screen shows it smaller: the
                  // browser takes the size from the file it asked for, not from the one it got.
                  style={{
                    width: `min(100%, ${image.width}px, ${((TALLEST * image.width) / image.height).toFixed(2)}rem)`,
                  }}
                  className="h-auto rounded-inner transition-[scale] duration-500 ease-glide group-hover:scale-[1.02]"
                />
                <Maximize2
                  aria-hidden="true"
                  className="absolute top-[calc(2*var(--inset))] right-[calc(2*var(--inset))] size-7 rounded-inner bg-bg p-1.5 text-ink"
                />
              </button>
              <figcaption className="pt-2 text-sm text-ink-muted">
                {image.caption ?? image.alt}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        aria-label={current ? `Evidence: ${current.caption ?? current.alt}` : 'Evidence'}
        className="m-auto max-h-[92dvh] w-[min(96vw,80rem)] max-w-none rounded-[calc(var(--radius-outer)+1px)] border border-line bg-surface p-0 text-ink backdrop:bg-(--backdrop) max-md:h-dvh max-md:max-h-none max-md:w-screen max-md:rounded-none max-md:border-0"
      >
        {current && (
          // On a phone the picture has the whole window, the words and Close under the thumb.
          <figure className="flex flex-col max-md:h-full max-md:flex-col-reverse">
            <div className="flex items-start justify-between gap-4 border-line py-(--inset) max-md:border-t max-md:pb-[max(var(--inset),env(safe-area-inset-bottom))] md:border-b pr-(--inset) pl-4">
              <figcaption className="py-2.5 text-sm text-ink-muted">
                {current.caption ?? current.alt}
              </figcaption>
              <button
                type="button"
                onClick={shrink}
                aria-label="Close image"
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-inner hover:bg-surface-2"
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </div>
            <div
              ref={spaceRef}
              role="region"
              aria-label="The image, full size"
              tabIndex={0}
              className="overflow-auto overscroll-contain p-4 max-md:grid max-md:min-h-0 max-md:flex-1 max-md:[align-content:safe_center]"
            >
              <Image
                src={current.src}
                alt={current.alt}
                width={current.width}
                height={current.height}
                sizes="96vw"
                style={{ '--own': `${current.width}px` } as CSSProperties}
                // A wide screenshot is unreadable at a phone's width: there it is larger, and pans.
                className={`mx-auto h-auto w-[min(100%,var(--own))] max-w-none ${
                  current.width > 800 && current.width > current.height ? 'max-md:w-[52rem]' : ''
                }`}
              />
            </div>
          </figure>
        )}
      </dialog>
    </>
  );
}

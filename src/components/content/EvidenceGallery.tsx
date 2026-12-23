'use client';

import { Maximize2, X } from 'lucide-react';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { morph } from '@/lib/morph';
import type { Image as EvidenceImage } from '@/content/schema';

function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('button, a[href]')].filter(
    (el) => el.getClientRects().length > 0,
  );
}

/** Evidence thumbnails; each opens full size in a native modal dialog (spec 7.3.10). */
export function EvidenceGallery({ images }: { images: readonly EvidenceImage[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  // Thumbnails load lazily after the first, which opens the report; each shows a pending placeholder until it has painted.
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(new Set());
  const dialogRef = useRef<HTMLDialogElement>(null);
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
    // A click on the dialog element itself (not its content) is a click on the backdrop.
    const onClick = (event: MouseEvent) => {
      if (event.target === dialog) shrink();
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
      <ul className="stagger grid gap-4 md:grid-cols-2">
        {images.map((image, i) => (
          <li
            key={image.src}
            id={`evidence-${i}`}
            // Of three, the first stands beside the other two, so no cell is left empty.
            className={`scroll-mt-20 ${images.length === 3 && i === 0 ? 'md:row-span-2' : ''}`}
          >
            <figure className="flex h-full flex-col border-t border-line pt-3">
              <button
                type="button"
                onClick={(event) => grow(event.currentTarget, i)}
                className={`group relative flex min-h-24 flex-1 items-center justify-center overflow-hidden rounded-outer bg-surface-2 ${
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
                  {...(i === 0 ? { loading: 'eager', fetchPriority: 'high' } : {})}
                  onLoad={() => setLoaded((previous) => new Set(previous).add(image.src))}
                  className="evidence-thumb h-auto max-h-96 w-auto max-w-full object-contain"
                />
                <Maximize2
                  aria-hidden="true"
                  className="icon-strong absolute top-(--inset) right-(--inset) size-7 rounded-inner bg-bg/80 p-1.5 text-ink opacity-80 group-hover:opacity-100"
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
        className="m-auto max-h-[92dvh] w-[min(96vw,80rem)] max-w-none rounded-[calc(var(--radius-outer)+1px)] border border-line bg-(--layer-2) p-0 text-ink shadow-(--layer-highlight) backdrop:bg-[var(--backdrop)]"
      >
        {current && (
          <figure className="flex flex-col">
            <div className="flex items-start justify-between gap-4 border-b border-line py-(--inset) pr-(--inset) pl-4">
              <figcaption className="py-2.5 text-sm text-ink-muted">
                {current.caption ?? current.alt}
              </figcaption>
              <button
                type="button"
                onClick={shrink}
                aria-label="Close image"
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-inner hover:bg-surface-2"
              >
                <X aria-hidden="true" className="icon-strong size-5" />
              </button>
            </div>
            <div className="overflow-auto p-4">
              <Image
                src={current.src}
                alt={current.alt}
                width={current.width}
                height={current.height}
                sizes="96vw"
                className="mx-auto h-auto max-w-full"
              />
            </div>
          </figure>
        )}
      </dialog>
    </>
  );
}

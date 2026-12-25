import { getImageProps } from 'next/image';
import { ViewTransition, type CSSProperties } from 'react';
import type { Image } from '@/content/schema';

/**
 * A picture as plain HTML from next/image's own props: the same optimised files, without the image
 * component's 8 KB of script, which put home over its script budget. A picture loads when it comes near;
 * `eager` ones never wait, and `first` is the one a page opens on: it goes before the others too.
 */
export function Picture({
  image,
  sizes,
  first = false,
  eager = first,
  decorative = false,
}: {
  image: Image;
  sizes: string;
  first?: boolean;
  eager?: boolean;
  decorative?: boolean;
}) {
  const { props } = getImageProps({
    src: image.src,
    alt: decorative ? '' : image.alt,
    width: image.width,
    height: image.height,
    sizes,
    ...(eager ? { loading: 'eager' } : {}),
    ...(first ? { fetchPriority: 'high' } : {}),
  });
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- optimised by getImageProps, which sets the alt
  return <img {...props} />;
}

/** A project's own picture as a lit screen, and nothing else: it stays where it is. */
function Screen({
  cover,
  ...picture
}: {
  cover: Image;
  sizes: string;
  first?: boolean;
  decorative?: boolean;
}) {
  const { zoom = 1, x = 50, y = 50 } = cover.thumb ?? {};
  return (
    <span
      className="screen"
      style={{ '--zoom': zoom, '--zoom-at': `${x}% ${y}%` } as CSSProperties}
    >
      <Picture image={cover} {...picture} />
    </span>
  );
}

interface ScreenProps {
  slug: string;
  cover: Image;
  sizes: string;
  first?: boolean;
  /** Its project is named right beside it, so it has nothing to add for a screen reader. */
  decorative?: boolean;
}

/** From a list (links of type `morph`), the picture flies into the project's page. */
export function ProjectScreen({ slug, ...screen }: ScreenProps) {
  return (
    <ViewTransition
      name={`project-shot-${slug}`}
      share={{ morph: 'morph', default: 'none' }}
      default="none"
    >
      <Screen {...screen} />
    </ViewTransition>
  );
}

/**
 * From the foot of another project's page (links of type `next`). It has a name of its own, or it would
 * also fly when its card stands beside the one that was opened.
 */
export function NextScreen({ slug, ...screen }: ScreenProps) {
  return (
    <ViewTransition name={`next-shot-${slug}`} share="morph" default="none">
      <Screen {...screen} />
    </ViewTransition>
  );
}

/** On the project's own page, where both of them land. */
export function OpenScreen({ slug, ...screen }: ScreenProps) {
  return (
    <ViewTransition
      name={`project-shot-${slug}`}
      share={{ morph: 'morph', default: 'none' }}
      default="none"
    >
      <span className="block">
        <NextScreen slug={slug} {...screen} />
      </span>
    </ViewTransition>
  );
}

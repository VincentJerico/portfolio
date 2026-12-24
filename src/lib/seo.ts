import type { Metadata, MetadataRoute } from 'next';
import { profile } from '@/content';
import { visibleNotes } from '@/content/notes';
import type { Note } from '@/content/schema';
import { projectsInOrder } from './content';
import { navItems } from './nav-items';

/** Per-page metadata: canonical (resolved against metadataBase), description and social cards. */
export function pageMetadata({
  title,
  description,
  path,
}: {
  title?: string;
  description: string;
  path: string;
}): Metadata {
  return {
    ...(title ? { title } : {}),
    description,
    alternates: { canonical: path },
    // Next merges metadata shallowly: this replaces the layout's openGraph, so repeat the site fields.
    openGraph: {
      type: 'website',
      siteName: profile.fullName,
      locale: 'en',
      url: path,
      ...(title ? { title } : {}),
      description,
    },
    twitter: { card: 'summary_large_image', ...(title ? { title } : {}), description },
  };
}

/** Every public route; Notes and its pages are left out until a note is published. */
export function sitemapEntries(
  base: string,
  notes: readonly Note[] = visibleNotes(),
): MetadataRoute.Sitemap {
  const paths = [
    ...navItems(notes).map((item) => item.href),
    ...projectsInOrder().map((p) => `/projects/${p.slug}`),
    ...notes.map((n) => `/notes/${n.slug}`),
  ];
  return paths.map((path) => ({ url: path === '/' ? base : `${base}${path}` }));
}

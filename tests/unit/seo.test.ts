import { describe, expect, it } from 'vitest';
import { projects } from '@/content';
import { pageMetadata, sitemapEntries } from '@/lib/seo';

const BASE = 'https://example.dev';

describe('sitemapEntries', () => {
  const urls = sitemapEntries(BASE, []).map((e) => e.url);

  it('lists every public route as an absolute URL', () => {
    expect(urls.toSorted()).toEqual(
      [
        BASE,
        ...['projects', 'work', 'about', 'resume', 'contact', 'skills', 'quality'].map(
          (page) => `${BASE}/${page}`,
        ),
        ...projects.map((p) => `${BASE}/projects/${p.slug}`),
      ].toSorted(),
    );
    expect(new Set(urls).size).toBe(urls.length);
  });

  // C65: the case studies became one page; their old addresses only redirect.
  it('lists nothing under /work', () => {
    expect(urls.filter((url) => url.startsWith(`${BASE}/work/`))).toEqual([]);
  });
});

describe('pageMetadata', () => {
  it('sets the canonical, description and social cards', () => {
    const meta = pageMetadata({ title: 'Skills', description: 'd', path: '/skills' });
    expect(meta.alternates?.canonical).toBe('/skills');
    expect(meta.description).toBe('d');
    expect(meta.openGraph).toMatchObject({
      url: '/skills',
      title: 'Skills',
      description: 'd',
      // Next merges metadata shallowly: a page's openGraph replaces the layout's, so it must carry these.
      type: 'website',
      siteName: 'Vincent Jerico Alcuran',
      locale: 'en',
    });
    expect(meta.twitter).toMatchObject({ card: 'summary_large_image' });
  });
});

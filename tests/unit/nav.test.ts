import { describe, expect, it } from 'vitest';
import { isActive, NAV_ITEMS } from '@/lib/nav';
import { footerNavItems, navItems, primaryNavItems } from '@/lib/nav-items';

describe('isActive', () => {
  it('matches the root path exactly', () => {
    expect(isActive('/', '/')).toBe(true);
    expect(isActive('/projects/x', '/')).toBe(false);
  });

  it('matches nested paths of a section', () => {
    expect(isActive('/projects/x', '/projects')).toBe(true);
    expect(isActive('/projects', '/projects')).toBe(true);
  });

  it('does not match a path that merely shares a prefix', () => {
    expect(isActive('/projectsx', '/projects')).toBe(false);
  });
});

describe('NAV_ITEMS', () => {
  it('lists home, the top bar pages, then the footer pages (C51)', () => {
    expect(NAV_ITEMS.map((item) => item.label)).toEqual([
      'Home',
      'Projects',
      'Work',
      'About',
      'Resume',
      'Contact',
      'Skills',
      'Notes',
      'Quality',
    ]);
  });
});

describe('this build', () => {
  it('always has Work in the top bar and among its pages', () => {
    expect(primaryNavItems([]).map((item) => item.href)).toEqual([
      '/projects',
      '/work',
      '/about',
      '/resume',
      '/contact',
    ]);
    expect(navItems([]).map((item) => item.href)).toContain('/work');
  });

  it('has Skills and Quality in the footer, and Notes once one is published', () => {
    expect(footerNavItems([]).map((item) => item.label)).toEqual(['Skills', 'Quality']);
    const note = {
      slug: 'first',
      title: 'First',
      summary: 'A summary.',
      date: '2026-11-05',
      status: 'published' as const,
    };
    expect(footerNavItems([note]).map((item) => item.label)).toEqual([
      'Skills',
      'Notes',
      'Quality',
    ]);
  });
});

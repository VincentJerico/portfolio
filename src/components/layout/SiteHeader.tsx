import Link from 'next/link';
import { profile } from '@/content';
import { footerNavItems, primaryNavItems } from '@/lib/nav-items';
import { PullCord } from './PullCord';
import { SiteMenu } from './SiteMenu';
import { SiteNav } from './SiteNav';
import { ThemeSwitch } from './ThemeSwitch';

/**
 * The top bar: the name on the left; the main pages, the light switch and (on phones) Menu on the
 * right. From 1024 px up the switch is the pull cord hanging from its right end (C53).
 */
export function SiteHeader() {
  const items = primaryNavItems();
  return (
    <header data-site-header data-print-hide className="sticky top-0 z-30">
      <div className="shell flex h-(--bar) items-center justify-between gap-4">
        <Link href="/" className="sweep inline-flex min-h-11 items-center font-medium text-ink">
          <span className="sm:hidden">{profile.displayName}</span>
          <span className="hidden sm:inline">{profile.fullName}</span>
        </Link>
        <div className="flex items-center gap-1 md:gap-4">
          <SiteNav
            items={items}
            label="Site"
            className="hidden md:block"
            listClassName="-mr-3 flex items-center"
            linkClassName="nav-link sweep"
          />
          <ThemeSwitch />
          <SiteMenu items={items} more={footerNavItems()} />
        </div>
      </div>
      <PullCord />
    </header>
  );
}

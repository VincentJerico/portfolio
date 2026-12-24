import Link from 'next/link';
import { profile } from '@/content';
import { footerNavItems } from '@/lib/nav-items';

const LINK = 'sweep inline-flex min-h-6 items-center text-ink pointer-coarse:min-h-11';

/** The footer on every page: the pages that left the top bar, and GitHub. */
export function SiteFooter() {
  return (
    <footer data-site-footer data-print-hide className="site-footer">
      <div className="shell label flex flex-wrap justify-between gap-x-10 gap-y-2 pt-8 pb-[max(2rem,env(safe-area-inset-bottom))]">
        <p className="text-ink-muted">{profile.fullName}</p>
        <nav aria-label="More pages">
          <ul className="flex flex-wrap gap-x-6 gap-y-1">
            {footerNavItems().map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={LINK}>
                  <span>{item.label}</span>
                </Link>
              </li>
            ))}
            <li>
              <a href={profile.github} className={LINK}>
                <span>GitHub</span>
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}

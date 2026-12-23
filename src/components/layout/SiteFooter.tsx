import Link from 'next/link';
import { profile } from '@/content';
import { footerNavItems } from '@/lib/nav-items';

const LINK =
  'inline-flex min-h-6 items-center text-ink no-underline hover:text-accent pointer-coarse:min-h-11';

/** The footer on every page (C51, one line since C64): the pages that left the top bar, and the links. */
export function SiteFooter() {
  return (
    <footer data-site-footer data-print-hide className="site-footer border-t border-line">
      <div className="shell label flex flex-wrap justify-between gap-x-10 gap-y-4 pt-8 pb-[max(2rem,env(safe-area-inset-bottom))]">
        <p className="text-ink-muted">{profile.fullName}</p>
        <nav aria-label="More pages">
          <ul className="flex flex-wrap gap-x-6 gap-y-1">
            {footerNavItems().map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={LINK}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <ul className="flex flex-wrap gap-x-6 gap-y-1">
          <li>
            <a href={`mailto:${profile.email}`} className={LINK}>
              Email
            </a>
          </li>
          <li>
            <a href={profile.github} className={LINK}>
              GitHub
            </a>
          </li>
          <li>
            <a href={profile.cvPdf} download className={LINK}>
              Download CV
            </a>
          </li>
        </ul>
      </div>
    </footer>
  );
}

import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import type { Metadata, Viewport } from 'next';
import { RouteTransition } from '@/components/layout/RouteTransition';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SmoothScroll } from '@/components/motion/SmoothScroll';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SkipLink } from '@/components/layout/SkipLink';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { profile } from '@/content';
import { getEnv } from '@/lib/env';
import { fontVariables } from '@/lib/fonts';
import './globals.css';

// C55 D13: the page reaches the screen's edges; the gutters, top bar and menu pad by the safe area.
export const viewport: Viewport = { viewportFit: 'cover' };

export const metadata: Metadata = {
  metadataBase: new URL(getEnv().NEXT_PUBLIC_SITE_URL),
  title: {
    default: 'Vincent Jerico Alcuran · Software QA/QC Engineer on the path to SDET',
    template: '%s · Vincent Jerico Alcuran',
  },
  description: profile.oneLiner,
  openGraph: { type: 'website', siteName: profile.fullName, locale: 'en' },
  twitter: { card: 'summary_large_image' },
};

// The shell: a top bar, the page, and a footer. Nothing else.
export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <SkipLink />
          <SiteHeader />
          <RouteTransition>
            {/* At least a screen tall under the top bar, so the footer never floats up. */}
            <div className="flex min-h-[calc(100dvh-var(--bar))] flex-col print:min-h-0">
              <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
                {children}
              </main>
              <SiteFooter />
            </div>
          </RouteTransition>
          <SmoothScroll />
          {/* Cookieless analytics, only on Vercel builds: elsewhere their first-party scripts 404. */}
          {process.env.VERCEL === '1' && (
            <>
              <Analytics />
              <SpeedInsights />
            </>
          )}
        </ThemeProvider>
      </body>
    </html>
  );
}

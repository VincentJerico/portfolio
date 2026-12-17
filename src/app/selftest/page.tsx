import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

// Spec 12.3: a page with planted defects that the gate self-tests run against, to prove the gates can
// fail. It exists only in builds with E2E_SELFTEST=1 (CI's test build); production builds 404 it.
export const metadata: Metadata = {
  title: 'Gate self-test',
  robots: { index: false, follow: false },
};

export default function SelfTestPage() {
  if (process.env.E2E_SELFTEST !== '1') notFound();
  return (
    <div>
      <h1>Gate self-test</h1>
      {/* Planted defect: text far below 4.5:1 contrast. It sits in normal flow: axe reports text inside
          a full-viewport fixed overlay as incomplete (background unknown), not as a violation. */}
      <p className="mt-6" style={{ color: '#d0d0d0', background: '#ffffff' }}>
        Planted low-contrast text
      </p>
      {/* Planted defect: an overlay that covers these links without trapping focus, so Tab moves onto
          controls nobody can see (SC 2.4.11). */}
      <div className="relative mt-6">
        <ul className="flex flex-col gap-2">
          {['First', 'Second', 'Third', 'Fourth'].map((label) => (
            <li key={label}>
              <a href="#planted">{label} link under the overlay</a>
            </li>
          ))}
        </ul>
        <div
          id="planted"
          style={{ position: 'absolute', inset: 0, zIndex: 20, background: '#ffffff' }}
        />
      </div>
      {/* Planted defect: a link moved off screen by a transform, which the browser can't scroll to, so
          keyboard focus lands somewhere nobody can see (C54). */}
      <a
        href="#planted"
        data-planted-offscreen
        style={{ display: 'inline-block', transform: 'translateX(-200vw)' }}
      >
        Off-screen link
      </a>
    </div>
  );
}

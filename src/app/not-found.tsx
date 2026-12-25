import type { Metadata } from 'next';
import { Title } from '@/components/motion/Title';
import { ButtonLink } from '@/components/ui/Button';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <div className="page">
      {/* A header, so the page arrives like every other page (globals.css header rise). */}
      <header className="page-top">
        <Title text="Page not found" />
        <div className="flex flex-col gap-6">
          <p className="lead">Error 404: there is nothing at this address.</p>
          <ul className="flex flex-wrap gap-3">
            <li>
              <ButtonLink href="/" variant="primary">
                Home
              </ButtonLink>
            </li>
            <li>
              <ButtonLink href="/projects">Projects</ButtonLink>
            </li>
          </ul>
        </div>
      </header>
    </div>
  );
}

import type { Metadata } from 'next';
import { ContactForm } from '@/components/contact/ContactForm';
import { Email } from '@/components/content/Email';
import { Title } from '@/components/motion/Title';
import { ButtonLink } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';
import { profile } from '@/content';
import { isContactConfigured } from '@/lib/contact/config';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Contact',
  description: profile.oneLiner,
  path: '/contact',
});

export default function ContactPage() {
  return (
    <div className="page">
      <header className="flex flex-col gap-6">
        <Title text="Contact" />
        <p className="lead">{profile.location}</p>
      </header>

      <section aria-labelledby="email-heading">
        <h2 id="email-heading" className="sr-only">
          Email
        </h2>
        <Email />
        <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-3">
          <CopyButton value={profile.email} label="Copy email" />
          <ButtonLink href={profile.github} variant="ghost">
            GitHub
          </ButtonLink>
          {profile.linkedin && (
            <ButtonLink href={profile.linkedin} variant="ghost">
              LinkedIn
            </ButtonLink>
          )}
        </div>
      </section>

      {isContactConfigured() && (
        <section aria-labelledby="message-heading">
          <h2 id="message-heading">Send a message</h2>
          <p className="mt-3 mb-8 text-ink-muted">
            It goes straight to my inbox. Nothing is stored on this site.
          </p>
          <ContactForm email={profile.email} />
        </section>
      )}
    </div>
  );
}

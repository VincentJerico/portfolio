import { profile } from '@/content';

/** The email address, set as large as its line allows. When it must wrap it breaks at the @. */
export function Email() {
  const [name, host] = profile.email.split('@');
  return (
    <p className="email-line">
      <a href={`mailto:${profile.email}`} className="email">
        {name}@<wbr />
        {host}
      </a>
    </p>
  );
}

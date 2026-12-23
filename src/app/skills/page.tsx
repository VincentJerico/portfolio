import type { Metadata } from 'next';
import Link from 'next/link';
import type { SkillGroup } from '@/content/schema';
import { skills } from '@/content';
import { pageMetadata } from '@/lib/seo';
import { LetterTitle } from '@/components/motion/Letters';

export const metadata: Metadata = pageMetadata({
  title: 'Skills',
  description: 'Testing skills, each linked to the repo or work that proves it.',
  path: '/skills',
});

const LINK = 'hit-area text-sm';

/**
 * One skill group as a ruled row (C51): the group, its tools, then the work that proves them. A group
 * named like the section it stands in does not repeat the name.
 */
function GroupRow({ group, section }: { group: SkillGroup; section?: string }) {
  const named = group.group !== section;
  return (
    <li
      className={`skill-group grid gap-x-8 gap-y-2 border-b border-line py-5 ${named ? 'md:grid-cols-[14rem_minmax(0,1fr)_16rem]' : 'md:grid-cols-[minmax(0,1fr)_16rem]'}`}
    >
      {named && <h3>{group.group}</h3>}
      <ul
        className={`flex flex-wrap gap-x-4 gap-y-1 ${group.learning ? 'text-ink-muted' : 'text-ink'}`}
      >
        {group.skills.map((skill) => (
          <li key={skill}>{skill}</li>
        ))}
      </ul>
      <ul aria-label="Evidence" className="flex flex-wrap content-start gap-x-4 gap-y-2">
        {group.evidence.map((item) => (
          <li key={item.label}>
            {item.href.startsWith('/') ? (
              <Link href={item.href} className={LINK}>
                {item.label}
              </Link>
            ) : (
              <a href={item.href} className={LINK}>
                {item.label}
              </a>
            )}
          </li>
        ))}
      </ul>
    </li>
  );
}

export default function SkillsPage() {
  const proven = skills.filter((group) => !group.learning);
  const learning = skills.filter((group) => group.learning);

  return (
    <div className="flex flex-col gap-rhythm">
      <header>
        <LetterTitle text="Skills" />
      </header>
      <section aria-labelledby="proven-heading">
        <h2 id="proven-heading" className="sr-only">
          Skills with evidence
        </h2>
        <ul className="border-t border-line">
          {proven.map((group) => (
            <GroupRow key={group.group} group={group} />
          ))}
        </ul>
      </section>
      {learning.length > 0 && (
        <section aria-labelledby="learning-heading">
          <h2 id="learning-heading" className="mb-6">
            Learning
          </h2>
          <ul className="border-t border-line">
            {learning.map((group) => (
              <GroupRow key={group.group} group={group} section="Learning" />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

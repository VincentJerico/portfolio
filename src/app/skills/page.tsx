import type { Metadata } from 'next';
import Link from 'next/link';
import { Title } from '@/components/motion/Title';
import { skills } from '@/content';
import type { SkillGroup } from '@/content/schema';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Skills',
  description: 'Testing skills by group, each linked to its evidence.',
  path: '/skills',
});

/** One skill group: its name, its tools, then the work that proves them. */
function GroupRow({ group }: { group: SkillGroup }) {
  return (
    <li className="skill-group grid gap-x-10 gap-y-3 border-b border-line py-6 lg:grid-cols-[17rem_minmax(0,1fr)_17rem]">
      <h2 className="text-[length:clamp(1.375rem,1.2rem+0.7vw,1.75rem)]">{group.group}</h2>
      <ul className={`terms measure text-lg ${group.learning ? 'text-ink-muted' : 'text-ink'}`}>
        {group.skills.map((skill) => (
          <li key={skill}>{skill}</li>
        ))}
      </ul>
      <ul aria-label="Evidence" className="flex flex-wrap content-start gap-x-5 gap-y-2">
        {group.evidence.map((item) => (
          <li key={item.label}>
            {item.href.startsWith('/') ? (
              <Link href={item.href} className="hit-area">
                {item.label}
              </Link>
            ) : (
              <a href={item.href} className="hit-area">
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
  return (
    <div className="page">
      <header className="page-top">
        <Title text="Skills" />
        <p className="lead">Each group links to its evidence.</p>
      </header>
      <ul className="border-t border-line">
        {skills.map((group) => (
          <GroupRow key={group.group} group={group} />
        ))}
      </ul>
    </div>
  );
}

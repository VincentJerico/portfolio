import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Areas } from '@/components/content/Areas';
import { Title } from '@/components/motion/Title';
import { currentJob } from '@/lib/content';
import { formatPeriod } from '@/lib/format';
import { pageMetadata } from '@/lib/seo';

const job = currentJob();

export const metadata: Metadata = pageMetadata({
  title: 'Work',
  description: job ? `${job.title} at ${job.company}. ${job.lead}` : '',
  path: '/work',
});

/** The job, in general terms: no project, client or outcome is named or described (C65). */
export default function WorkPage() {
  if (!job) notFound();
  return (
    <div className="page">
      <header className="page-top">
        <Title text={job.company} />
        <p className="lead">
          {job.title}, {formatPeriod(job.start, job.end)}. {job.lead}
        </p>
      </header>

      <section aria-labelledby="areas-heading">
        <h2 id="areas-heading" className="lead mb-8 font-normal text-ink-muted">
          Every build is tested for
        </h2>
        <Areas />
      </section>

      <section aria-labelledby="duties-heading" className="split border-t border-line pt-8">
        <h2 id="duties-heading">What I do</h2>
        <div>
          {job.bullets.map((bullet) => (
            <p key={bullet} className="lead">
              {bullet}.
            </p>
          ))}
          <p className="mt-6 text-ink-muted">
            The platforms belong to clients, so none of them is named or shown here.
          </p>
        </div>
      </section>
    </div>
  );
}

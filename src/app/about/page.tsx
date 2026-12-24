import type { Metadata } from 'next';
import { PortraitCard } from '@/components/content/PortraitCard';
import { Section } from '@/components/content/Section';
import { Title } from '@/components/motion/Title';
import { Disclosure } from '@/components/ui/Disclosure';
import { certifications, education, experience, profile } from '@/content';
import { visible } from '@/lib/content';
import { formatCertDate, formatMonth, formatPeriod } from '@/lib/format';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'About',
  description: profile.oneLiner,
  path: '/about',
});

/** Who Vincent is and where he has been. The detail is on the resume. */
export default function AboutPage() {
  const background = [
    ...visible(experience).map((item) => ({
      what: item.title,
      where: item.company,
      when: formatPeriod(item.start, item.end),
    })),
    ...visible(education).map((item) => ({
      what: item.degree,
      where: [item.school, ...item.honors].join(', '),
      when: formatMonth(item.graduated),
    })),
  ];

  return (
    <div className="page">
      <header>
        <Title text="About" />
      </header>

      <div className="grid items-start gap-x-16 gap-y-10 md:grid-cols-[16rem_minmax(0,1fr)] lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-x-24">
        {profile.photo && (
          <PortraitCard
            photo={profile.photo}
            name={profile.fullName}
            role={profile.role}
            company={profile.company}
            place={profile.location}
          />
        )}
        <div className="flex flex-col gap-rhythm">
          <p className="lead text-ink">{profile.intro}</p>

          <Section id="background" title="Background">
            <ul className="border-t border-line">
              {background.map(({ what, where, when }) => (
                <li
                  key={what}
                  className="grid gap-x-8 gap-y-1 border-b border-line py-5 md:grid-cols-[minmax(0,1fr)_auto]"
                >
                  <h3>{what}</h3>
                  <p className="label text-ink-muted md:text-right">{when}</p>
                  <p className="text-ink-muted">{where}</p>
                </li>
              ))}
            </ul>
            <div id="certifications" className="mt-4 scroll-mt-20">
              <Disclosure summary={`${certifications.length} certifications`}>
                <ul className="border-t border-line">
                  {certifications.map((cert) => (
                    <li
                      key={cert.name}
                      className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-line py-3"
                    >
                      <span className="text-ink">
                        {cert.credentialUrl ? (
                          <a href={cert.credentialUrl}>{cert.name}</a>
                        ) : (
                          cert.name
                        )}
                        <span className="text-ink-muted">, {cert.issuer}</span>
                      </span>
                      <span className="label text-ink-muted">{formatCertDate(cert.date)}</span>
                    </li>
                  ))}
                </ul>
              </Disclosure>
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}

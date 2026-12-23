import type { Metadata } from 'next';
import { PortraitCard } from '@/components/content/PortraitCard';
import { Section } from '@/components/content/Section';
import { Disclosure } from '@/components/ui/Disclosure';
import { certifications, education, experience, profile, qaAreas } from '@/content';
import { visible } from '@/lib/content';
import { formatCertDate, formatMonth, formatPeriod } from '@/lib/format';
import { pageMetadata } from '@/lib/seo';
import { InkText } from '@/components/motion/InkText';
import { LetterTitle } from '@/components/motion/Letters';

export const metadata: Metadata = pageMetadata({
  title: 'About',
  description: profile.oneLiner,
  path: '/about',
});

/** Who Vincent is, where he has been and what he checks (C64). The detail is on the resume. */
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
    <div className="flex flex-col gap-rhythm">
      <header>
        <LetterTitle text="About" />
      </header>

      <div className="grid items-start gap-x-16 gap-y-8 md:grid-cols-[minmax(0,1fr)_14rem] lg:grid-cols-[minmax(0,1fr)_18rem]">
        {profile.photo && (
          <div className="md:order-last">
            <PortraitCard />
          </div>
        )}
        <div className="flex flex-col gap-rhythm">
          <InkText text={profile.intro} className="measure text-xl text-ink lg:text-3xl" />

          <Section id="background" title="Background">
            <ul className="border-t border-line">
              {background.map(({ what, where, when }) => (
                <li
                  key={what}
                  className="grid gap-x-8 gap-y-1 border-b border-line py-4 md:grid-cols-[minmax(0,1fr)_auto]"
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

          <Section id="method" title="How I test">
            <ul className="grid gap-x-8 gap-y-2 text-lg text-ink sm:grid-cols-2">
              {qaAreas.map((area) => (
                <li key={area}>{area}</li>
              ))}
            </ul>
          </Section>
        </div>
      </div>
    </div>
  );
}

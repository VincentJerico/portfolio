import type { WorkItem } from '@/components/content/WorkList';
import type { CaseStudy, Project } from '@/content/schema';

/** A project as a row of the work list; its name morphs into the report title. */
export function projectItem(project: Project): WorkItem {
  return {
    href: `/projects/${project.slug}`,
    name: project.name,
    line: project.line,
    morph: `project-title-${project.slug}`,
  };
}

/** An approved case study as a row of the work list; its title morphs into the case study title. */
export function caseStudyItem(study: CaseStudy): WorkItem {
  return {
    href: `/work/${study.slug}`,
    name: study.title,
    line: study.period,
    morph: `case-title-${study.slug}`,
  };
}

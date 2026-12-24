import type { Metadata } from 'next';
import { ProjectCard } from '@/components/content/ProjectCard';
import { ProjectFilter } from '@/components/content/ProjectFilter';
import { Lean } from '@/components/motion/Lean';
import { Title } from '@/components/motion/Title';
import { profile } from '@/content';
import { projectCategories, projectsInOrder } from '@/lib/content';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Projects',
  description: `Projects by ${profile.fullName}: what each one is, what was built and how it was tested.`,
  path: '/projects',
});

export default function ProjectsPage() {
  return (
    <div className="page">
      <ProjectFilter
        title={
          <header>
            <Title text="Projects" />
          </header>
        }
        categories={projectCategories()}
        cards={projectsInOrder().map((project, i) => ({
          slug: project.slug,
          name: project.name,
          category: project.category,
          text: [
            project.name,
            project.line,
            project.summary,
            ...project.built,
            ...project.tested,
            ...project.stack,
          ].join(' '),
          card: <ProjectCard project={project} first={i === 0} />,
        }))}
      />
      <Lean />
    </div>
  );
}

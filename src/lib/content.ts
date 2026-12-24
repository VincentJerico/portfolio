import { experience, projects } from '@/content';
import type { Experience, Image, Project, Status } from '@/content/schema';
import { categoryLabel } from '@/lib/labels';

export function visible<T extends { status: Status }>(items: readonly T[]): T[] {
  return items.filter((item) => item.status === 'verified');
}

export type PicturedProject = Project & { cover: Image };

/** A project with a screen in the room on home: one that is featured, and has a picture to put on it. */
export const onStage = (project: Project): project is PicturedProject =>
  project.featured && project.cover !== undefined;

/** The job he has now, for home and /work. */
export function currentJob(): Experience | undefined {
  return visible(experience).find((item) => item.kind === 'job' && !item.end);
}

export function projectsInOrder(): Project[] {
  return visible(projects).sort((a, b) => a.order - b.order);
}

export function projectBySlug(slug: string): Project | undefined {
  return projectsInOrder().find((project) => project.slug === slug);
}

/** The categories in use, in project order, for the /projects filter. */
export function projectCategories(): { value: Project['category']; label: string }[] {
  return [...new Set(projectsInOrder().map((project) => project.category))].map((value) => ({
    value,
    label: categoryLabel(value),
  }));
}

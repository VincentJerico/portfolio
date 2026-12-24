import { projectBySlug, projectsInOrder } from '@/lib/content';
import { OG_SIZE, renderOgImage } from '@/lib/og';

export const size = OG_SIZE;
export const contentType = 'image/png';
// Unknown slugs are a 404, not a render error.
export const dynamicParams = false;
export const alt = 'Project page by Vincent Jerico Alcuran';

export function generateStaticParams() {
  return projectsInOrder().map(({ slug }) => ({ slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const project = projectBySlug((await params).slug)!;
  return renderOgImage({ title: project.name, line: project.line, picture: project.cover });
}

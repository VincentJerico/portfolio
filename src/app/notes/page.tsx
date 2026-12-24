import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Rows } from '@/components/content/Rows';
import { visibleNotes } from '@/content/notes';
import { formatDay } from '@/lib/format';
import { pageMetadata } from '@/lib/seo';
import { Title } from '@/components/motion/Title';

export const metadata: Metadata = pageMetadata({
  title: 'Notes',
  description: 'Short notes on software testing and QA from Vincent Jerico Alcuran.',
  path: '/notes',
});

export default function NotesPage() {
  const notes = visibleNotes();
  // The section does not exist until the first note is published (decision C30).
  if (notes.length === 0) notFound();

  return (
    <div className="page">
      <header>
        <Title text="Notes" />
      </header>
      <Rows
        headingLevel="h2"
        items={notes.map((note) => ({
          href: `/notes/${note.slug}`,
          name: note.title,
          line: formatDay(note.date),
        }))}
      />
    </div>
  );
}

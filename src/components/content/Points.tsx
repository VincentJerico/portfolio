import { InlineCode } from '@/components/ui/InlineCode';

/** Short facts as a ruled list, one line each. */
export function Points({ items }: { items: readonly string[] }) {
  return (
    <ul className="points">
      {items.map((item) => (
        <li key={item}>
          <InlineCode text={item} />
        </li>
      ))}
    </ul>
  );
}

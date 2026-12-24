import type { ReactNode } from 'react';
import { InlineCode } from '@/components/ui/InlineCode';

interface DataTableProps {
  caption: string;
  columns: readonly string[];
  rows: readonly (readonly (string | ReactNode)[])[];
}

/**
 * A table that never makes the page scroll sideways. Two columns simply wrap; with more, a phone shows each
 * row as a block (globals.css, .table-wide), and in between the table scrolls inside its own focusable
 * region. The roles are written out because a block layout can take them away from the elements.
 */
export function DataTable({ caption, columns, rows }: DataTableProps) {
  const wide = columns.length > 2;
  return (
    <div role="region" aria-label={caption} tabIndex={0} className="overflow-x-auto">
      <table
        role="table"
        className={`w-full border-collapse text-left text-sm ${wide ? 'table-wide sm:min-w-[36rem]' : ''}`}
      >
        {/* The fold or heading above it already shows this name. */}
        <caption className="sr-only">{caption}</caption>
        <thead role="rowgroup" className="border-b border-line">
          <tr role="row">
            {columns.map((column) => (
              <th
                key={column}
                role="columnheader"
                scope="col"
                className="py-2.5 pr-4 text-sm font-medium text-ink-muted"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="divide-y divide-line">
          {rows.map((row, r) => (
            <tr key={r} role="row">
              {row.map((cell, c) => (
                <td
                  key={c}
                  role="cell"
                  data-column={columns[c]}
                  className="py-3 pr-4 align-top text-ink"
                >
                  {typeof cell === 'string' ? <InlineCode text={cell} /> : cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

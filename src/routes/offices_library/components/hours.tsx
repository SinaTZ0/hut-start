import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "#/components/primitive/table/table";
import { Editable } from "#/components/shared/editable/editable";
import { at, type LibraryContent } from "../content";

/*===== Opening Hours =====*/

/**
 * The library's opening hours, a table per half of the year, side by side when wide. Every cell is typed in place; a
 * table keeps its shape, a cell under each column.
 */
export function HoursTables({ tables }: { tables: LibraryContent["hours"]["tables"] }) {
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      {tables.map((table) => {
        const path = `hours.tables[id=${table.id}]` as const;
        return (
          <Table key={table.id}>
            <TableCaption>
              <Editable target={at(`${path}.title`)} value={table.title} />
            </TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">
                  <Editable target={at(`${path}.corner`)} value={table.corner} />
                </TableHead>
                {table.columns.map((column, index) => (
                  // By place: that's how an edit names it, and two columns could read the same.
                  // oxlint-disable-next-line react/no-array-index-key
                  <TableHead key={index} scope="col">
                    <Editable target={at(`${path}.columns[${index}]`)} value={column} />
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {table.rows.map((row) => (
                <TableRow key={row.id}>
                  <TableHead scope="row">
                    <Editable target={at(`${path}.rows[id=${row.id}].label`)} value={row.label} />
                  </TableHead>
                  {/* Cells repeat («تعطیل»), so each is keyed by its column. */}
                  {row.cells.map((cell, index) => (
                    // oxlint-disable-next-line react/no-array-index-key
                    <TableCell key={index}>
                      <Editable target={at(`${path}.rows[id=${row.id}].cells[${index}]`)} value={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        );
      })}
    </div>
  );
}

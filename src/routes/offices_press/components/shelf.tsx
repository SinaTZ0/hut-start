import { BookIcon, LinkIcon } from "lucide-react";

import { useEditing } from "#/components/shared/editable/edit-mode";
import { Editable, EditableInPopup, EditablePhoto } from "#/components/shared/editable/editable";
import { MediaImage } from "#/components/shared/media-image/media-image";
import { SiteLink } from "#/components/shared/site-link/site-link";
import { at, type Shelf as ShelfContent } from "../content";

type Book = ShelfContent["books"][number];
type BookPath = `shelves[id=${string}].books[id=${string}]`;

/*===== Shelf =====*/

/**
 * Books standing on shelves: covers without a frame, each row of them on one shelf line (the cells have no gap, so
 * their bottom edges join), with the title and credit line under it. Credits may be Persian on `/en`. While editing, where
 * a book leads is a control under the credit line, as on a link row.
 */
export function Shelf({ shelf }: { shelf: ShelfContent }) {
  return (
    <ul className="grid grid-cols-2 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
      {shelf.books.map((book) => {
        const path = `shelves[id=${shelf.id}].books[id=${book.id}]` as const;
        return (
          <li key={book.id}>
            {book.href ? (
              <SiteLink href={book.href} className="group/book block focus-visible:outline-offset-4">
                <BookCard book={book} path={path} />
              </SiteLink>
            ) : (
              <BookCard book={book} path={path} />
            )}
          </li>
        );
      })}
    </ul>
  );
}

function BookCard({ book, path }: { book: Book; path: BookPath }) {
  const editing = useEditing();

  return (
    <>
      <div className="border-b-2 border-border-strong px-3 sm:px-5">
        <div className="relative aspect-portrait overflow-hidden rounded-xs bg-muted shadow-md transition-transform duration-200 ease-out group-hover/book:-translate-y-1.5 motion-reduce:transition-none">
          {book.cover ? (
            <MediaImage media={book.cover} variant="md" alt="" className="size-full" />
          ) : (
            <span className="grid size-full place-items-center text-muted-foreground">
              <BookIcon aria-hidden className="size-8" />
            </span>
          )}
          <EditablePhoto target={at(`${path}.cover`)} hasPhoto={!!book.cover} />
        </div>
      </div>
      <div className="mt-3 grid gap-1 px-3 sm:px-5">
        <h3 className="text-body-sm font-bold text-heading transition-colors duration-200 group-hover/book:text-brand-text motion-reduce:transition-none">
          <Editable target={at(`${path}.title`)} value={book.title} />
        </h3>
        {(book.text || editing) && (
          <p dir="auto" className="line-clamp-2 text-caption text-muted-foreground">
            <Editable target={at(`${path}.text`)} value={book.text} />
          </p>
        )}
        {editing && <EditableInPopup target={at(`${path}.href`)} value={book.href} icon={LinkIcon} />}
      </div>
    </>
  );
}

# Editable Pages

How an admin changes a page's content by clicking on the real page, and how to give a page that ability. The plan and
its reasons are in [future-plan/cms/phase-one/part-two.md](../future-plan/cms/phase-one/part-two.md).

A page's content is in the page store ([page-content.md](page-content.md)): it declares its values in its schema and
passes each control an address from `contentAt`.

## The Rules

- **Never metadata.** Anything the route's `head` reads (title, description, JSON-LD) stays locked, because SEO isn't
  left to in-place edits. `head` reads only the registry, so everything the page shows can be edited.
- **Edit mode keeps the page's shape.** The only additions are controls for something not on the page yet.
- **What the page shows decides the control.** Text on screen is typed in place. Everything else opens a small popup.
- **A field is declared once.** A value missing from the declarations can't be changed from a page.
- **Work bigger than changing a value gets its own tool.** Rich text, the library, the phone book and the calendar stay
  out.

## Making a Page Editable

1. **Declare its values** in its schema (`src/content/<page-id>.ts`) with the helpers in `src/lib/content/field.ts`.
   The schema is what the server checks every write against; a value it doesn't declare can't be changed.
2. **Add `edit: editSearchParam`** to the route's search schema.
3. **Wrap the page in `<EditablePage reloads={[...]}>`**, naming every query an edit here can change, including other
   pages' that show the same document. The Edit button comes with it.
4. **Wrap each value in its control**, in `src/components/shared/editable/`, with its address: `at("contact.phone")`.
   Outside edit mode a control is only the value, so visitors get the same page as ever. A part that hides when empty
   stays while editing (`contact.place || editing`), or it could never be filled.

The browser only ever names a page and a path in its document, never a table or a column.

## Fields and Controls

| What's being changed    | Declare with                         | Control                                                                         |
| ----------------------- | ------------------------------------ | ------------------------------------------------------------------------------- |
| Text, per language      | `text`                               | `Editable`                                                                      |
| Phone, email            | `phone`, `email`                     | `EditablePhone`, `EditableEmail`, or `EditableInPopup` where only an icon shows |
| Number                  | `count`                              | `Editable`                                                                      |
| Another format          | `value` with `parse`                 | `Editable`                                                                      |
| Link                    | `link`                               | `EditableInPopup`                                                               |
| Fixed choice            | `choice`                             | `EditableChoice`                                                                |
| Person's name and title | `text` and `choice`                  | `EditablePersonName`                                                            |
| Another row on the page | `reference`                          | `EditableReference`                                                             |
| Photo                   | `photo`                              | `EditablePhoto`                                                                 |
| List of texts           | `textList`                           | `EditableListItem`, `AddListItem`                                               |
| A row's only file       | `file`                               | `EditableFile`; a row's add and remove are `AddFile`, `RemoveFile`              |
| A row's list of files   | `fileList` (each file has its title) | `EditableFileItem`, `AddFile`                                                   |
| Rows                    | `rows`, with `add` and `remove`      | the page's own buttons, calling `page.add` and `page.remove`                    |

Keep a list's rendered order the same as its stored order: an item is reached by its place in the list.

Everything that edits a page is cyan, and nothing else on the site is, so the admin can tell the tools from the page. Use
the `edit` tokens, and the Button variants `edit` (solid, for any ground), `edit-outline` (dashed, on paper) and `editable`
(a value on the page that opens a popup). A popup that edits something takes the `edit-popup` class.

## What the Write Does

`page.set` (`src/orpc/page/`) is admin only. In one transaction it locks the page's document, applies the change to a
copy, skips a change that leaves it as it was, checks the whole document against the page's schema, and saves it with
a new «last updated». Text changes the language the admin is viewing and leaves the other alone. Each write logs the
user, the page and the path, which is how a mistake gets traced until there's an undo.

Adding or removing a row is `page.add` and `page.remove`, which can also take the new row's file
([page-content.md](page-content.md)), as the departments' curriculum rows and lab files do.

A file can't travel in that write, so `page.file` takes it, with the same lock, check and «last updated». Storing it is
in [media.md](../backend/media.md#files). In a list of files, `page.set` with an empty value takes one off by its place.
Photos and files the document lets go of are deleted once the write is committed.

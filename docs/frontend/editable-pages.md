# Editable Pages

How an admin changes a page's content by clicking on the real page, and how to give a page that ability. The plan and
its reasons are in [future-plan/cms/phase-one/part-two.md](../future-plan/cms/phase-one/part-two.md).

A page whose content is in the page store ([page-content.md](page-content.md)) declares its values in its schema and
passes each control an address from `contentAt` instead of a target and an id. Everything below about targets,
`edit-fields.ts` and `edit.field` is for the department and office pages until they move to the store too.

## The Rules

- **Never metadata.** Anything the route's `head` reads (title, description, JSON-LD) stays locked, because SEO isn't
  left to in-place edits. On a stored page `head` reads only the registry, so everything the page shows can be edited.
  On the per-table pages, check `head` by hand: the code can't enforce this.
- **Edit mode keeps the page's shape.** The only additions are controls for something not on the page yet.
- **What the page shows decides the control.** Text on screen is typed in place. Everything else opens a small popup.
- **A field is declared once.** A value missing from the declarations can't be changed from a page.
- **Work bigger than changing a value gets its own tool.** Rich text, the library, the phone book and the calendar stay
  out.

## Making a Page Editable

1. **Check the route's `head`** and note every field it reads. Those stay locked.
2. **Declare the other fields** in the feature's `edit-fields.ts` (`src/orpc/department/edit-fields.ts` is the example),
   and add that object to `EDIT_FIELDS` in `src/orpc/edit/fields.ts`. A table the system doesn't know yet also needs a
   line in `EditRows` (`field.ts`) and `EDIT_ROWS` (`repository.ts`), which names the page whose «last updated» it moves.
3. **Add `edit: editSearchParam`** to the route's search schema.
4. **Wrap the page in `<EditablePage reloads={[...]}>`**, naming every query an edit here can change, including other
   pages' that show the same rows. The Edit button comes with it.
5. **Wrap each value in its control**, in `src/components/shared/editable/`. Outside edit mode a control is only the
   value, so visitors get the same page as ever. A part that hides when empty stays while editing
   (`office.place || editing`), or it could never be filled.

The browser only ever names a target, such as `lab.name`, never a table or a column.

## Fields and Controls

| What's being changed    | Declare with                                                      | Control                                                                         |
| ----------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Text, per language      | `textField`                                                       | `Editable`                                                                      |
| Phone, email            | `phoneField`, `emailField`                                        | `EditablePhone`, `EditableEmail`, or `EditableInPopup` where only an icon shows |
| Number                  | `countField`                                                      | `Editable`                                                                      |
| Another format          | `valueField` with `parse`                                         | `Editable`                                                                      |
| Link                    | `linkField`                                                       | `EditableInPopup`                                                               |
| Fixed choice            | `choiceField`                                                     | `EditableChoice`                                                                |
| Person's name and title | `textField` and `choiceField`                                     | `EditablePersonName`                                                            |
| Another row on the page | `referenceField`                                                  | `EditableReference`                                                             |
| Photo                   | `photoField`                                                      | `EditablePhoto`                                                                 |
| List of texts           | `textListField`, or `textListPartField` for one part of each item | `EditableListItem`, `AddListItem`                                               |
| A row's only file       | `fileField`                                                       | `EditableFile`; a row's add and remove are `AddFile`, `RemoveFile`              |
| A row's list of files   | `fileListField`, with `textListPartField` for their titles        | `EditableFileItem`, `AddFile`                                                   |

Keep a list's rendered order the same as its stored order: an item is reached by its place in the list.

Everything that edits a page is cyan, and nothing else on the site is, so the admin can tell the tools from the page. Use
the `edit` tokens, and the Button variants `edit` (solid, for any ground), `edit-outline` (dashed, on paper) and `editable`
(a value on the page that opens a popup). A popup that edits something takes the `edit-popup` class.

## What the Write Does

`edit.field` (`src/orpc/edit/`) is admin only. In one transaction it locks the row, skips a value that didn't change,
writes, and moves the page's «last updated». Text changes the language the admin is viewing and leaves the other alone.
Each write logs the user, the target and the old and new values, which is how a mistake gets restored until there's an
undo.

Adding or removing a row isn't part of this write. On the pages not moved yet it stays with its feature, as
`department.addLab` does; on a moved page it's `page.add` and `page.remove`, which can also take the new row's file
([page-content.md](page-content.md)), as the departments' curriculum rows and lab files do.

A file can't travel in that write, so `edit.file` takes it, with the same lock, «last updated» and log. Storing it is in
[media.md](../backend/media.md#files). In a list of files, `edit.field` with an empty value takes one off by its place.

# CMS Phase One: Edit on the Page

Status: built and committed. The code has since moved into a shared system, so the paths and procedure names below are
history: see [phase-one-part-two.md](./phase-one-part-two.md) and [editable-pages.md](../../frontend/editable-pages.md).
Last updated 2026-11-04.

This is a test of the simplest possible Update. For now it replaces the side panel and the content types in
[cms-overview.md](./cms-overview.md). That doc stays as it is until the test gives us a result.

## The Question

Does editing a page by clicking on it feel right? If yes, we extend it to other pages. If no, we've spent little.

## What the Admin Does

1. Signs in and opens a department page. An **Edit** button appears; visitors never see it.
2. Presses Edit. Everything editable gets a dashed outline.
3. Clicks a text, types, and clicks away. It saves, and a small tick confirms it.
4. Presses a lab's remove button, or presses **+ Add lab** at the end of the list.
5. Presses Edit again to leave.

Enter saves a single-line text and Esc cancels. Counts follow by themselves: remove a lab and the 9 at the top becomes 8.

The admin edits the language they are viewing, so `/en/departments/ee` changes the English text only.

## The Rule

A text can be updated from the page only if it's stored in the database and doesn't feed the page's metadata, for SEO's sake.

## Scope

The test covers the main department page, tried on `/departments/ee` only. All eight departments use the same components, so the others have it too, untested.

| Element                       | Fields                                | Add or remove |
| ----------------------------- | ------------------------------------- | ------------- |
| Department                    | Quote, intro, student count           | No            |
| Member (head, faculty, staff) | Name, job title, office, phone, email | No            |
| Field of study                | Name, summary                         | No            |
| Lab                           | Name                                  | **Yes**       |
| Curriculum document           | Title                                 | No            |

Labs are the only list with add and remove because a new lab needs nothing but a name. Each text is editable where the page shows it: job title on staff, office on the head and faculty, phone on the head, faculty, staff and lab contact, email on the head and faculty.

### Left Out of the Test

| Left out                                     | Why                                                                                                                                                                                                        |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The department's name and lede               | They are the page's title and search description, and SEO isn't left to in-place edits. The name also has a compiled copy for the menu, the departments list and the home page. Both stay with a developer |
| Hide                                         | Brings rules for counts, empty sections and the head card. Delete covers most of the need                                                                                                                  |
| Headings and other labels                    | They are compiled messages shared by all departments, so they'd need a new storage layer                                                                                                                   |
| Reordering                                   | Nothing in the test needs it. Faculty sort by rank anyway                                                                                                                                                  |
| Adding or removing faculty, staff and fields | Faculty need a photo and rank. Staff order sets the lab booking contact. Fields need a drawing                                                                                                             |
| Choosing the head                            | Needs a picker                                                                                                                                                                                             |
| Photos, links, milestones                    | Each needs its own control or validation                                                                                                                                                                   |
| The side panel and content types             | The clickable page does this job                                                                                                                                                                           |
| Phones and small screens                     | The admin works on a computer, so Edit only appears from `md` up                                                                                                                                           |
| The labs page, offices, other pages          | Added after the test if it passes                                                                                                                                                                          |

Anything left out still goes through a developer, as it does today.

## What Already Exists

Most of the foundation is already here, which is why this test is cheap.

| Need                  | Already there                                                                   |
| --------------------- | ------------------------------------------------------------------------------- |
| Sign-in               | `/auth` with Better-Auth                                                        |
| Admin role            | `user.role`, promoted with `deploy/deploy.sh admin <email>`                     |
| Server check          | `requireRoleMiddleware("admin")`                                                |
| Knowing who's viewing | `session.viewer` includes the role and loads on every page                      |
| Editable storage      | Text is `{ fa, en? }` jsonb, built for a later editor                           |
| «Last updated»        | `department.updatedAt`, which any write to its children must also set           |
| Seed safety           | `seed departments` skips existing departments. Only `--replace` overwrites them |
| Primitives            | `dialog` and `toast`                                                            |

**No migration is needed**, because the schema and seed data don't change.

## How It Works

### Server

Three admin-only procedures in `src/orpc/department/`, all using `requireRoleMiddleware("admin")`:

| Procedure              | Input                   | Does                              |
| ---------------------- | ----------------------- | --------------------------------- |
| `department.editField` | `target`, `id`, `value` | Changes one field                 |
| `department.addLab`    | `departmentId`, `name`  | Adds a lab at the end of the list |
| `department.removeLab` | `id`                    | Deletes a lab                     |

- **Allow-list:** `target` is a fixed name such as `lab.name`. The server maps it to its table, column and rules, so the
  browser never names a table or column.
- **Language:** writes to the request's locale, the same one `localize` reads, and keeps the other language untouched.
- **Clean-up:** trims the text and runs `normalizePersianText`, as the seed does, with a length limit per target.
- **Empty values:**

| Field                                                        | Empty in Persian | Empty in English                          |
| ------------------------------------------------------------ | ---------------- | ----------------------------------------- |
| Required (member, field and lab name, intro, summary, title) | Refused          | Removes the translation, so Persian shows |
| Optional (quote, job title, office)                          | Clears the field | Removes the translation, so Persian shows |
| Student count                                                | Refused          | Same field in both languages              |
| Phone, email                                                 | Clears the field | Same field in both languages              |

- **Transaction:** each write also sets `department.updatedAt` in the same transaction.
- **History:** there's no audit table in the test. Each write logs the user, target, id, old value and new value, which is
  also how we'd restore a mistake.

### Page

- **`<Editable>`:** a small wrapper around existing text in `src/routes/departments_departmentSlug/components/`. Outside
  edit mode it renders only the text, so the page visitors get doesn't change.
- **In place:** uses `contentEditable="plaintext-only"`, so text keeps its real font, size, direction and wrapping, and
  pasted formatting is dropped.
- **Edit mode:** a typed search param (`?edit=1`), so it survives a refresh. It's ignored unless the viewer is an admin.
- **After saving:** invalidates `orpc.department.get.key()` and `orpc.department.list.key()`.
- **Failed save:** the old text comes back and a toast explains. All UI text is Paraglide messages in both languages.

### Details to Get Right

| Case                                | Rule                                                                                                                                                                                                                                |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clicking in and out without changes | Saves nothing, so Persian fallback text never gets copied into `en`                                                                                                                                                                 |
| Text refreshing mid-edit            | `<Editable>` owns its text while focused and ignores new values until blur                                                                                                                                                          |
| Text inside a link                  | In edit mode the click edits instead of navigating                                                                                                                                                                                  |
| Member names                        | Only the name is editable. «دکتر» comes from `honorific` and isn't typed text                                                                                                                                                       |
| Intro                               | Edited as one block with blank lines between paragraphs, because paragraphs have no ids                                                                                                                                             |
| Student count                       | Edited as a plain number, Persian digits accepted, shown as «۵۰۰+» again after saving                                                                                                                                               |
| Phone and email                     | One value for both languages. A phone is 11 digits, typed in any digits, with or without a dash, so an internal extension can't go here. Other formats are refused                                                                  |
| Faculty cards                       | Phone and email are round buttons with no text, so in edit mode each opens a small popup, and the card keeps its shape. Enter or clicking away saves, Esc cancels. A missing one still shows its button, or it could never be added |
| Copies in the phone book            | It has its own table, holding member names and internal extensions, so an edit here doesn't reach it                                                                                                                                |
| Empty optional text                 | Shows a placeholder in edit mode, or a cleared quote could never be filled again                                                                                                                                                    |
| Removing the last lab               | The section stays in edit mode, or **+ Add lab** would vanish with it                                                                                                                                                               |
| Removing a lab                      | The dialog names it and warns that its description and equipment on the labs page go too                                                                                                                                            |
| English with no Persian yet         | A translation can't be saved on an empty optional field; the toast asks for Persian first                                                                                                                                           |
| Adding a lab                        | From the Persian page only, because a new row needs Persian. Removing works in both languages                                                                                                                                       |
| Section numbers                     | Hardcoded, so a department with no labs jumps from 03 to 05. This already happens; leave it                                                                                                                                         |

## Build Rules

From the user, 2026-11-04:

- Make it as simple as possible.
- If a part doesn't work out or isn't sensible, leave it out and report it at the end.
- No hacky or patchy code.

## Build Steps

1. **Try the feel:** make one text editable in the browser with a fake save. Check Persian typing, paste, Enter and Esc. If
   `contentEditable` misbehaves, swap in a textarea styled like the text, then continue.
2. **Server:** add the procedures and the allow-list, plus a small integration test for the rules that matter:
   - A visitor and a plain user are refused.
   - An edit changes one language only and sets `updatedAt`.
   - A required field can't be emptied in Persian, and an unknown target is refused.
3. **Text editing:** build `<Editable>` and the Edit button, then wire every text in the Scope table.
4. **Labs:** add **+ Add lab**, the remove button and the confirmation dialog.
5. **Check:** run `pnpm lint` and `pnpm typecheck`, then go through the Details table by hand in Persian and English.

## The Test

Everything runs on the local dev server, signed in as an admin from `pnpm db:seed`, and nothing goes to production. You
try it locally, and your OK is the result.

## After Your OK

The next steps, and what has to happen before production, are in [phase-one-part-two.md](./phase-one-part-two.md).

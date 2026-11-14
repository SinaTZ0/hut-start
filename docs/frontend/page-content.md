# Page Content

A content page keeps everything it shows in one document in the database, which an admin edits in place. The document
belongs to the page: the page declares its shape, and no other page shares it. Why it works this way is in
[future-plan/flat-pages/plan.md](../future-plan/flat-pages/plan.md). `/privacy` is the worked example
(`src/content/privacy.ts`, `src/routes/privacy/privacy.tsx`); `/new-students` adds rows of links, each link edited in a
popup beside its row (`LinkRow`'s `linkControl`).

## What Goes Where

| What                                                                                       | Where                                                                         |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Everything the page shows: its heading, ledes, sections, lists                             | The page's document (`src/content/<page-id>.ts`)                              |
| Its `<title>`, search description, JSON-LD                                                 | The page registry and its messages ([pages.md](pages.md))                     |
| How other pages name it: menu, breadcrumbs, lists, `/sitemap`                              | The page registry                                                             |
| Text that isn't the page's: buttons, empty states, `aria-label`s                           | Paraglide messages                                                            |
| What another place shows too: the services, the university's address and numbers, the menu | Their own module (`src/lib/university/`), read by every place that shows them |
| What an app lists: the feed, the directory, the semester, a form's fields                  | The app's own data and code                                                   |

Metadata and what the page shows are kept apart on purpose. The visible heading can say anything an admin wants without
touching search results, and `head` never reads the document. They start out the same and may drift apart; that's
allowed.

## Declaring a Page's Document

`src/content/<page-id>.ts` exports two things:

- `schema`: a zod object built from the helpers in `src/lib/content/field.ts`. Each helper declares a value an admin can
  change, and carries its label and limits for the edit controls. Anything declared with plain zod (an anchor id, an
  icon name) is stored and shown, but only a developer changes it.
- `initial`: the document the page shows until its first edit. The first edit stores it, and from then on the database
  holds the page. **Changing `initial` after that changes nothing on the site.**

Then add the file to `STORED_PAGES` in `src/content/pages.ts`, which is how the server finds the schema to check a write
against.

| Helper                            | Stores                                  | Control                           |
| --------------------------------- | --------------------------------------- | --------------------------------- |
| `text({ label, max, multiline })` | `{ fa, en? }`                           | `Editable`                        |
| `phone`, `email`                  | the digits, the address                 | `EditablePhone`, `EditableEmail`  |
| `link({ required })`              | a url, a path on this site or `mailto:` | `EditableInPopup`                 |
| `count({ max, message })`         | a whole number from 1                   | `Editable`                        |
| `value({ format, parse })`        | a string in its own format              | `Editable`                        |
| `choice({ options, noneLabel })`  | one of the options                      | `EditableChoice`                  |
| `reference`                       | another row's id in the same document   | `EditableReference`               |
| `photo`                           | a `media` id                            | `EditablePhoto`                   |
| `file({ formats })`               | `{ url, format }`                       | `EditableFile`                    |
| `fileList({ formats })`           | `[{ title, url, format }]`              | `EditableFileItem`, `AddFile`     |
| `textList({ addLabel })`          | `[{ fa, en? }]`                         | `EditableListItem`, `AddListItem` |
| `rows({ row, add, remove })`      | `[{ id, … }]`                           | the controls of each part         |

Every helper declares a value that can't be empty. Chain `.nullable()` where it can: emptying it then stores `null`. A
rule that spans the document goes on the schema with `.refine()` (a reference pointing at a row that exists, say); the
whole document is checked on every write, so it holds whoever writes.

Text that reads as paragraphs is one `multiline` text with a blank line between them. The page splits it with
`paragraphs()` (`src/lib/content/text.ts`) and edits it as one block.

A list whose length is fixed, such as a table's column headings or one row's cells, is plain `z.array(text(…))`: each
item is typed in place by its place (`cells[1]`), and none can be added or taken off. `/offices/library`'s hours tables
are the example, with a `.refine()` keeping a cell under each column.

## Reading It in the Page

```tsx
const at = contentAt({ page: "privacy", schema });

export const Route = createFileRoute("/_site-layout/privacy")({
  validateSearch: z.object({ edit: editSearchParam }),
  loader: ({ context }) => context.queryClient.ensureQueryData(pageContentQuery("privacy")),
  head: (args) => pageMeta({ args, ...pageText("privacy") }),
  component: PrivacyPage,
});

function PrivacyPage() {
  const { content } = usePageContent<typeof schema>("privacy");
  return (
    <EditablePage reloads={[pageContentQuery("privacy").queryKey]}>
      <h1>
        <Editable target={at("title")} value={content.title} />
      </h1>
    </EditablePage>
  );
}
```

`content` arrives in the visitor's language: each text is a string, each photo its variants, each file a url a browser
can fetch. `updatedAt` is the last edit, `null` before the first.

## Paths

A control names the place it edits with a path into the document: `title`, `sections[id=legal-basis].body`,
`duties[2]`, `members[id=…].phone`. A row is named by its `id`, so an edit lands on the right row whatever was added
before it. A plain list's item is named by its place. `at()` only takes paths the document has, so a typo is a type
error, and it throws if the path names nothing declared with a helper.

New rows get a uuid. Rows a page starts with may use readable ids, which double as anchors (`/privacy#legal-basis`).

## What a Write Does

The procedures are in `src/orpc/page/`, all admin only except the three reads: `page.get`, `page.dates`, and
`page.list`, which gives every stored page of a registry group to a page that lists them (`/contact` reads the moved
offices' numbers). A page reading another's document checks the part it reads with its own small zod schema, since that
page may differ from its siblings.

| Procedure     | Does                                                                                                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `page.set`    | Changes one value: a text in the admin's language, a value, a choice, a photo, a list's text                                                                                                |
| `page.add`    | Adds a row to a `rows` list declared with `add`, from typed texts, values and choices, and its file when the row has one file or one list of files (a list starts with it, titled «دریافت») |
| `page.remove` | Takes a row off a `rows` list declared with `remove`, or a text or file off its list                                                                                                        |
| `page.file`   | Puts a file in a `file`'s place or a `fileList`, replacing or adding one                                                                                                                    |

Each one locks the page's row, changes a copy of the document, checks the whole copy against the schema, and saves it.
Anything that fails rolls the whole write back. It then compares the old document with the new one: photos newly used
are attached to the page, and photos and files no longer used are deleted. Text follows the rules it always has:
Persian first, and emptying a translation brings the Persian back. Each write logs the user and the path.

There's no undo and no history. The database is where page content lives, so its backups matter.

## Every Page Is Stored

Every page in the registry keeps its own text in the store, apart from sign-in, the notes example, a built form, an
article and the not-found pages. A page that lists another app's data (`/news`, `/phonebook`, `/calendar`, the forms)
stores only the text around it. A page that lists links (the section pages, `/contact`, `/payments`) stores the links
too, their icons by name, not editable. `/services` stores its heading and its groups' titles while the systems stay
the catalogue the header, footer and home page read. The home page's blocks read the document through
`src/routes/home/content.ts`. A new page starts the same way: a document, then the page reads it.

`LinkHub` (`/services`, `/payments`) and `FormPage` (`/feedback`, `/consultation`, `/form/<slug>`) take what to show
while editing beside the texts they search or name in the breadcrumb, so searching still works in edit mode.

## Adding an Office

Every office is a copy of another, shaped to what it has (they all moved here from the old site's tables on
2026-11-14, which are gone since).

1. Copy the content file of the office closest to it to `src/content/office-<slug>.ts`, keep the parts it has, and
   write its `initial`, photos `null` (an admin adds them on the page). Add it to `STORED_PAGES`.
2. Give it a registry entry with a `description` message, and copy that office's slice to one of its own, declared in
   `src/routes.ts`.
3. Files it shows are sections of the forms library: add them to `src/db/pages/office-files.ts` with `page` set to its
   id, and name their keys in its document's `files`. The commit adds a deploy step loading them (`seed pages library`).

The parts an office can have: contacts, tools, about, head, notices, hours, questions, files, people, former heads,
duties, card lists, notes, and shelves (the card lists whose entries have pictures). `/offices/library` is the example
to copy; `/offices/president` adds notices (the archive's newest posts of the category its route names, through
`homeFeed.latest`) and former presidents, each placed by years an admin edits;
`/offices/vp-education` adds numbered duties and a card list; `/offices/graduate` adds notes, beside its notices or
under their own title when there are none; `/offices/press` adds a shelf of books, each cover a photo edited in place;
`/offices/recruitment` puts duties, notes and files together, with no part of its own.

## Adding a Department

A department is two pages with a document each: `src/content/department-<slug>.ts` (its heading, intro, timeline,
figures, head, people, fields with their tracks, curriculum rows) and `department-<slug>-labs.ts` (the labs page's
headings, its labs and its files). People live in the department's document, each with an optional `lab: { role, note }`
for their part on the labs page; the labs page reads them from there, and the department page reads the labs' names
from the labs page's document. An edit names the document it writes, wherever it's made: renaming a lab on the
department page writes the labs page's document. The head is a `reference` to a member, and the department's schema
checks it's one of the faculty, as it checks only faculty hold a rank.

1. Copy `src/content/department-ee.ts` and `department-ee-labs.ts`, and write their `initial`s, photos `null`. Add
   both to `STORED_PAGES`.
2. Give the registry a `departmentPages` call with a `description` and a `labsDescription` (the labs introduction's
   first paragraph), and copy `src/routes/departments_ee/` and `departments_ee_labs/` to slices of their own, declared
   in `src/routes.ts`.

`/departments` reads each department's fields, faculty count and lab count from its documents through `page.list`.

# CMS Phase One, Part Two: One Edit System

Status: steps 2 to 7 built and committed on `main`, not pushed. It went ahead on your word to start, so your own try of
`/departments/ee` is still the real test. How to use it for a new page is in
[editable-pages.md](../../../frontend/editable-pages.md). Last updated 2026-11-04.

## Why

The department page proved a simple idea: the admin changes content by clicking on the real page. If each new page gets
its own editing code, that idea gets more expensive with every page.

So we want one system. A new page should only say which of its values can change, and it should work the same way for the
admin on every page.

## General Rules

These decide anything the details below don't cover. If a detail conflicts with a rule, the rule wins.

### 1. Only database content that doesn't feed metadata can be updated

A value must be stored in the database and must not feed the page's title, search description or JSON-LD.

**Why:** SEO isn't left to in-place edits, so metadata stays with a developer.

### 2. Edit mode keeps the page's shape

The page in edit mode should look like the page the admin already knows. The only exception is a control for something
that isn't on the page yet, such as the button for a missing phone or **+ Add lab**.

**Why:** a page that changes shape when editing starts would confuse the admin.

### 3. Text on screen is edited in place, and everything else opens a small popup

What the page shows decides the control, not the data type. A faculty phone is a string, but its card only shows an icon,
so it gets a popup.

**Why:** the admin changes what they can see, right where they see it. The popup is what lets rule 2 hold for values with
no text to click on.

### 4. Page content goes in the database, and the design's words stay in code

A value belonging to one person or page, or one that changes in normal university life, goes in the database. A word that
appears everywhere and only changes when the design changes stays in Paraglide.

**Why:** moving fixed words costs a table and a screen to manage them, for something an admin would almost never touch.

### 5. A kind of value has one control, and a field is declared once

Controls aren't tied to a page, and a field's table, column, type and rules live in one place.

**Why:** this is what makes a new page cheap, and what makes the admin's experience the same everywhere.

### 6. Work that's bigger than changing a value gets its own tool

This system changes values on structured pages. Rich text and small applications don't get forced into it.

**Why:** stretching it to fit them would make it complicated for every page.

### 7. Build from real pages, not from guesses

A control gets built when a page first needs it. The shared design gets tested on a page that's truly different.

**Why:** a general system designed from one page would be guessing at what the others need.

### 8. Keep it simple

If a part doesn't work out or isn't sensible, leave it out and report it. No hacky or patchy code.

**Why:** the point is an editor the admin understands and we can maintain, not the most complete one.

---

# The Details

These apply the rules as we understand them today, and they can change.

## Which Pages

| Pages                                 | In this system? | Why                                               |
| ------------------------------------- | --------------- | ------------------------------------------------- |
| Departments, department labs, offices | **Yes**         | Structured pages whose content is in the database |
| Articles, news, blogs and similar     | No              | They get their own rich-text editor               |
| Homepage                              | No              | Not editable, by your decision                    |
| Library, phone book, calendar         | No              | Each needs its own small app                      |

Other things stay out wherever they appear:

- **User accounts and submitted forms:** they aren't content.
- **Library sections on an office page:** they belong to the library.
- **Notices on an office page:** they come from the home feed.

## Which Control

| What's being changed       | Control                                                    | Examples                                     |
| -------------------------- | ---------------------------------------------------------- | -------------------------------------------- |
| Visible text               | In place                                                   | Names, intro, lab descriptions               |
| Value with no visible text | Popup with a text box                                      | Faculty phone and email                      |
| Fixed choice               | Popup with a list                                          | Rank, honorific                              |
| Link                       | Popup with a text box                                      | Homepage, Scholar, résumé, an office's links |
| Photo                      | Popup with an upload                                       | People's photos, book covers                 |
| Choosing a row             | Popup with a list from the database                        | Department head                              |
| Add or remove a row        | Button                                                     | Labs                                         |
| File                       | Popup with an upload                                       | Curriculum files, track plans, lab files     |
| List of texts              | Each item in place, emptying removes it, a button adds one | Duties, notes, lab equipment                 |
| List of files              | Popup on each, with its title, and a button adds one       | Curriculum rows                              |

## Rank Names Stay in Paraglide

This is rule 4 applied. The four rank names are standard academic titles, so moving them isn't worth the cost:

- **What it would take:** a new table and migration, a screen to manage ranks, rules for deleting a rank people still hold,
  `?rank=` links that break on a rename, and changes to the office pages, which share the rank list.
- **The tabs are already data-driven:** a tab shows only for a rank someone in the department holds.
- **Adding a rank is small:** one line in the list, one in the labels and a message in each language, with no migration.

What the admin does need is to change a member's rank, because promotions happen. That's step 2 of the build order.

## How It Works

- **Page:** the controls, edit mode and the Edit button are in `src/components/shared/editable/`. Each page says what to
  reload after a save through `<EditablePage reloads>`. An office's reload includes the list `/contact` reads.
- **Server:** each field is declared once, in a feature's `edit-fields.ts`, and `edit.field` in `src/orpc/edit/` handles
  the lock, the unchanged check, «last updated» and the log for all of them. The browser names only a fixed target, and
  leaving a field out of the declarations is what keeps it locked.
- **Links while editing:** a link on the page doesn't navigate, because a click just beside a text would leave the page.
  Press **Done editing** to follow one.

### What a New Page Costs

1. Check the page's `head` for what feeds its metadata.
2. Declare the fields that are left.
3. Wrap the page in `EditablePage` and its values in their controls.

New controls and page-specific rules are extra work. The metadata check stays manual, because the code can't enforce it.

## What Each Page Can Offer

From reading each page's `head`:

| Page            | Stays locked (feeds metadata)                                            | Worth noting                                                                 |
| --------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Department      | Name, lede                                                               | Done in phase one                                                            |
| Department labs | Lab intro (`labsIntro`), whose first paragraph is the search description | Lab names share a row with the department page. Equipment is a list of texts |
| Office          | Name, lede                                                               | Duties, notes and FAQ are lists of texts. Schedules are tables               |

## Build Order

| Step                                                                                                       | State               |
| ---------------------------------------------------------------------------------------------------------- | ------------------- |
| 1. You try `/departments/ee` and give your OK                                                              | **Waiting for you** |
| 2. Rank popup                                                                                              | Built               |
| 3. Shared system                                                                                           | Built               |
| 4. Offices, tried on `vp-education` and `president`, then `welfare`, `recruitment` and `academic-services` | Built               |
| 5. Department labs page                                                                                    | Built               |
| 6. Missing controls: list of texts, links, photos, head picker, honorific                                  | Built               |
| 7. Department files in our own storage, changed from the page                                              | Built               |
| 8. Office files, the same way                                                                              | After step 7        |

Adding and removing faculty and tracks comes after that, once the lab booking contact is an explicit choice instead of
following staff order.

## Files

The department files are only linked from the old sites, so they break when those sites go away, and an admin can't change
them. Step 7 moves them into SeaweedFS and lets the admin replace, add and delete them from the page.

- **Admins decide:** there's no special handling for a new edition. They replace, add or delete as they see fit, and a
  mistake is fixed by adding the file again. Files already under older editions stay there.
- **Storage:** a row's `url` holds either the file's place in our bucket or a link to another site. There's no new table,
  because upload and save are one request, so nothing can be left waiting for a form.
- **Moving the existing files:** `seed departments` copies what's still a link and leaves everything else alone. A file that
  can't be copied stays a link and gets listed, for you to re-upload or delete.
- **Backups:** once the old sites are gone, the bucket holds the only copy, so media backups run weekly and copies go off
  the server.
- **One kind of row:** every row in the curriculum section, bachelor's or master's, track or not, is a title, a note and any
  number of files, and any of them can be deleted. A row with no files shows only while editing. Bachelor's tracks start
  with no files, because all 9 they held are already that column's own rows, and showing them would list each twice.
- **Adding a track:** left out, because it needs a field and a degree too. **+ Add row** adds a row of its own, which isn't
  a track and doesn't change the page's counts.
- **Out of scope:** the library stays out.

## Settled While Building

| Question                                       | Answer                                                                                           |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| One shared save procedure, or one per feature? | One, `edit.field`, with the fields declared per feature                                          |
| Do office phones fit the 11-digit rule?        | Yes. Every phone and fax stored for the 27 offices and their members fits                        |
| How does the list of texts control behave?     | Each item is reached by its place, so a translation stays with its item. Emptying one removes it |

## Still Your Call

A refused value closes the popup and loses what was typed. Keeping the popup open until the save succeeds is a small
change, if you want it after trying.

## Left Out

Each of these needs more than the rules above allow for now:

| Left out                                                                           | Why                                                                                                                |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Office schedules                                                                   | Tables of cells, and only the library office has them                                                              |
| Adding or removing FAQ entries                                                     | One text can't make a question and its answer. Existing ones can be changed                                        |
| Timeline milestones                                                                | They're shown sorted by date, so their place on the page isn't their stored place, and each has a date to edit too |
| The first note on an office with none                                              | Its section would appear and squeeze the notices, against rule 2. Existing notes can be changed and added to       |
| A description on a link or list item with none, or a link on a list item with none | Having one moves the row to another list, against rule 2                                                           |
| A link's icon                                                                      | A choice among 12 icons needs a picker that shows them                                                             |
| Who counts as lab supervisor or expert                                             | An expert with no labs introduction on the page would vanish, with no place left to fix it                         |
| The head when a department has none                                                | The picker is on the head's card. All eight departments have a head today                                          |

## After the Next Deploy

Drop the old `url` and `format` columns of `department_document`, and `plan_url` and `chart_url` of `department_track`. Their
contents moved to `files`, but the running version still reads them during an update, so they go in a later deploy.

## Before Production

- **History and undo:** add them, which is easier once every write goes through one place.
- **Seeds:** stop running `--replace` on edited content, because it wipes the edits. Without `--replace`, the seeds skip or
  only add what's missing.

## Not Part of This

- **`it.hut.ac.ir`:** we have no page for it, and nothing on the new site links to it. It could become an office later, so
  look at it once the edit feature is done.
- **Agent page creation:** the Create/Edit part of [cms-overview.md](../cms-overview.md) comes later.

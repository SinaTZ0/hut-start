# CMS Phase One, Part Two: One Edit System

Status: plan, nothing built. It starts after your OK on `/departments/ee` ([phase-one.md](./phase-one.md)). Last updated
2026-11-04.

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

| What's being changed       | Control                             | Examples                   | Today     |
| -------------------------- | ----------------------------------- | -------------------------- | --------- |
| Visible text               | In place                            | Names, intro               | Built     |
| Value with no visible text | Popup with a text box               | Faculty phone and email    | Built     |
| Fixed choice               | Popup with a list                   | Rank, honorific            | Not built |
| Link                       | Popup with a text box               | Homepage, Scholar          | Not built |
| Photo                      | Popup with an upload                | Member photos              | Not built |
| Choosing a row             | Popup with a list from the database | Department head            | Not built |
| Add or remove a row        | Button                              | Labs                       | Built     |
| List of texts              | Needs its own control               | FAQ, duties, lab equipment | Not built |

## Rank Names Stay in Paraglide

This is rule 4 applied. The four rank names are standard academic titles, so moving them isn't worth the cost:

- **What it would take:** a new table and migration, a screen to manage ranks, rules for deleting a rank people still hold,
  `?rank=` links that break on a rename, and changes to the office pages, which share the rank list.
- **The tabs are already data-driven:** a tab shows only for a rank someone in the department holds.
- **Adding a rank is small:** one line in the list, one in the labels and a message in each language, with no migration.

What the admin does need is to change a member's rank, because promotions happen. That's step 2 of the build order.

## How It Works

### Page

These move out of `src/routes/departments_departmentSlug/` into a shared folder, with no department code left in them:

- `EditableText`, `Editable`, the popup and the saved tick
- Edit mode (`?edit=1`) and the Edit button, which today are tied to the department route
- Saving, which today calls `orpc.department.editField` directly
- The refresh after a save, where each page says what to reload. For example, `/contact` also reads the offices, so an
  office's phone has to refresh that list too

### Server

Today a field is spread across several places in `src/orpc/department/`: the target list, the column map, and the rules.
Instead, each field is declared once, and one shared write handles the lock, the unchanged check, «last updated» and the
log for all of them.

The browser still names only a fixed target, never a table or a column. Leaving a field out of the declaration is what
keeps it locked.

### What a New Page Costs

1. Check the page's `head` for what feeds its metadata.
2. Declare the fields that are left.
3. Wrap its text in `Editable`.

New controls and page-specific rules are extra work. The metadata check stays manual, because the code can't enforce it.

## What Each Page Can Offer

From reading each page's `head`:

| Page            | Stays locked (feeds metadata)                                            | Worth noting                                                                 |
| --------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Department      | Name, lede                                                               | Done in phase one                                                            |
| Department labs | Lab intro (`labsIntro`), whose first paragraph is the search description | Lab names share a row with the department page. Equipment is a list of texts |
| Office          | Name, lede                                                               | Duties, notes and FAQ are lists of texts. Schedules are tables               |

## Build Order

1. **OK:** you try `/departments/ee` and give your OK.
2. **Rank popup:** a member's rank becomes editable from a popup with a list, which also creates the list control. It
   needs no migration. The tabs, counts and order follow by themselves, so the card moves to its new place after saving.
3. **Shared system:** move the code as described above, with the department page working the same afterwards.
4. **Offices:** apply it to the office pages using only the controls that exist, on one office first. They use different
   tables and harder content, so they're the real test of rule 7.
5. **Department labs page:** apply it there too.
6. **Missing controls:** add the list of texts, links, photos and the head picker, in the order they're needed.

Adding and removing faculty, documents and tracks comes after that, once the lab booking contact is an explicit choice
instead of following staff order.

## To Settle While Building

| Question                                                  | Leaning                                                                                                |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| One shared save procedure, or one per feature?            | One, with the fields declared per feature, because it needs the least wiring on each page              |
| Do office phones fit the 11-digit rule?                   | Check the stored values first. Fax and extensions may not fit, and the rule shouldn't reject real data |
| A refused value closes the popup and loses what was typed | You decide after trying it. Keeping the popup open until the save succeeds is a small change           |
| How the list of texts control looks and behaves           | Design it when offices need it. These items have no ids, which makes editing one item harder           |

## Before Production

- **History and undo:** add them, which is easier once every write goes through one place.
- **Seeds:** stop running `--replace` on edited content, because it wipes the edits. Without `--replace`, the seeds skip or
  only add what's missing.

## Not Part of This

- **`it.hut.ac.ir`:** we have no page for it, and nothing on the new site links to it. It could become an office later, so
  look at it once the edit feature is done.
- **Agent page creation:** the Create/Edit part of [cms-overview.md](./cms-overview.md) comes later.

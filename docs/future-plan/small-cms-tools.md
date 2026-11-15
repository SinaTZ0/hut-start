# Small CMS Tools

The last three tools of the Small CMS ([cms-plan.md](cms/cms-plan.md) → Part 1): the submissions inbox, the phone book
manager and the calendar manager. Built in that order, one part and one commit each (the user, 2026-11-15).

## Why

The site is for the university to run without us ([../cms.md](../cms.md)). Three things still need a developer or
reach no one:

- What visitors send through `/feedback` and `/consultation` is stored, but nobody can read it, and the visitor never
  hears back.
- A number in the phone book is seeded from code (`src/db/pages/directory.ts`).
- Each new semester's dates and rules are code (`src/lib/university/semester.ts`).

## Rules

1. **Each tool is an admin page behind the admin's procedures**, like the articles and the forms: one admin, no
   per-unit accounts (cms-plan → Decisions).
2. **A visitor sees only their own message, by its tracking code, and only its state and the answer.** The code is
   the only key: 40 random bits, and the lookup has a rate limit. Contact details and the message itself are never
   shown back, so a code that leaks shows nothing the visitor didn't get from the university.
3. **An answer is rich text from a small, checked set** (paragraphs, bold, links, lists), stored as Tiptap JSON and
   drawn by the article renderer, never stored or drawn as HTML. The same reason as the articles: what's stored is
   checked against a schema the page knows how to draw.
4. **Answering or closing is final.** The visitor may already have read it. A message that needs more gets a new one.
5. **The phone book stays apart from department members** (cms-plan, Dropped Ideas).
6. **The site shows one current semester. A new one starts as a copy of the current term** and only replaces it when
   the admin makes it current (the user, 2026-11-15), so a half-entered term is never shown.

## Part 1: The Inbox

Built (2026-11-15); the guide is [inbox.md](../frontend/inbox.md).

- `feedback_message` and `consultation_request` each get `answer` (jsonb, the answer's Tiptap JSON) and
  `handled_at` (when it was answered or closed). Open: `handled_at` is null. Answered: it has an answer. Closed:
  handled without one.
- `/admin/inbox`: feedback and consultation in tabs, open ones first, filtered by state (and by unit for feedback). The
  sidebar shows how many are open.
- `/admin/inbox/$code` (the tracking code): the message with every field, a small editor (bold, link, two lists),
  **Send the answer** and **Close without an answer**.
- `/track`: a visitor types their code and sees the message's kind, when it was sent, its state, and the answer. The
  receipt after sending, and the two forms, point at it.

## Part 2: The Phone Book

Built (2026-11-15); the guide is [phonebook.md](../frontend/phonebook.md).

- `/admin/phonebook`: the units by division, to add, move within their division, or open.
- `/admin/phonebook/$unitId`: a unit's name in both languages, its division, and its people (name, role, extensions,
  order), saved together; a save from a page that read an older version is refused. Remove takes the people with it.
- The seed stays for a new server only; on this one the admin's edits win (no `--replace phonebook` after this).

## Part 3: The Calendar

- Tables for a semester (name, portal code, entry years, current or not), its dates (label, kind, entry years, rule,
  start, end, milestone) and the rules; the texts move from messages to the tables, in both languages.
- `/calendar`, the home page, `/education` and `/calendar.ics` read the current semester through a procedure.
- `/admin/calendar`: edit a term's dates and rules, **New semester** (a copy of the current one) and **Make current**.

# CMS Phase Two: The Form Builder

Status: all steps built (the PDF page at `/documents`; the catalogue, compiler, tables and procedures in
`src/orpc/form/`; the form page at `/form/<slug>`, its questions drawn by `src/components/shared/form-questions/`; the
builder at `/admin/forms`; the results at `/admin/forms/<id>/results`), and the guide in
`docs/frontend/form-builder.md`. Last updated 2026-11-06.

## Why

The university asks its students things from time to time, mostly short surveys, and today each one needs a developer or
an outside tool. The admin should be able to make a form, open it for a set time, and read its results as charts, without
a developer. Every form on the site so far is code (`/feedback` and `/consultation`, each with its own table, procedure and
page).

The hard part is that each form has its own questions and its own rules for each answer. That stops being hard once the
admin's form is treated as **data**, not code: code defines a fixed list of question types and the rules each type
allows, and a form is a list of choices from it, checked on save. One function turns that list into the zod schema that
checks the answers.

## General Rules

These decide anything the details below don't cover. If a detail conflicts with a rule, the rule wins.

### 1. The admin chooses from a list; code defines the list

Question types and their rules are a closed list in code (the catalogue). The admin picks a type, writes its question, and
sets only the rules that type offers. Every saved form is checked against the catalogue, so the builder can't save one
that makes no sense, like a minimum above the maximum.

**Why:** a closed list is something we can test, translate, style and chart once. An open one ("write your own rule") is
something each form could break in its own way.

### 2. Formats are presets, never written patterns

A text answer's format is chosen from a list (`email`, `mobile`, `studentId`, …). The admin never writes a regular
expression.

**Why:**

- Persian input: a pattern like `\d` fails on Persian digits. A preset can turn them into Latin digits first
  (`toLatinDigits`, `normalizeMobile`) and can check what a pattern can't, like the national ID's check digit.
- Errors in both languages: each preset has its own Paraglide message. A written pattern needs a written error, in two
  languages, by the admin.
- Safety: some patterns take forever on certain inputs (ReDoS), and the server would run whatever the admin wrote.

A new need is a new preset, added by a developer.

### 3. One check, used on both sides

`compileForm(fields)` builds one zod schema. The browser uses it to show errors on the question, and the submit procedure
uses it to decide what's saved. The server's check is the one that counts.

**Why:** this is how `/feedback` and `/consultation` already work. Two separate checks would sooner or later disagree.

### 4. Every form has an end

A form can't be published without a close date. The admin picks it, from presets or a date of their own (see
[The Builder](#the-builder)). After that moment the server refuses answers and the page says when the form closed. The
date can be moved at any time, and **Reopen** on a closed form asks for a new close date the same way. A form is never
open without one. Running the same form again next term is **Duplicate**: a copy with a new address and no answers.

**Why:** your word: no student should fill in last year's form, so a forgotten form must close by itself. Reopening is
allowed, also by your word, because it's a choice the admin makes on purpose, with a new end. For a new term, Duplicate is
the better choice: it keeps each term's answers and charts apart.

### 5. An address is never reused

A form's address (`/form/<slug>`) belongs to that form for good, even after it's closed or deleted. The one exception is a
form never published: deleting it removes it for good and frees its address, which is how a mistyped address is fixed.

**Why:** links to forms travel in channels and groups and stay there. An old link must lead to "this form has closed",
never to a newer form. A form never published had no link to share.

### 6. Answers stay readable forever

A form's questions are saved as a version. Once a version has an answer, it never changes. Editing a form that has
answers publishes a new version, and each answer is shown with the version it was given to. Answers are stored by each
question's own id, never by its text.

**Why:** if the admin rewords a question or removes a choice after 50 answers, the old answers would otherwise lose their
meaning, and the charts would count them under the wrong option.

### 7. The catalogue only grows

A type or option can be added. An existing one never changes meaning, and is never removed while a saved form uses it.

**Why:** old versions are kept for good (rule 6), so they have to keep passing the catalogue's check.

### 8. Start simple

Version one has no conditional questions, no file uploads, no rules across questions and no steps. Anyone can answer,
without signing in. These are listed in [Left for Later](#left-for-later), in the order they'd come.

**Why:** your word: start simple. Each of these adds much more than its share: conditional questions make the check
depend on what's visible, file uploads let anyone write to storage, and student sign-in is a project of its own.

### 9. Built forms collect; code forms act

`/feedback` and `/consultation` stay code, and their submissions are read elsewhere, not on the results page. A form whose
data the app acts on is code. A form that only collects answers for a person to read can be built.

**Why:** your word: they are different. They have their own tables, tracking-code letters and tuned pages; moving them
gains nothing and puts working forms at risk.

### 10. Results are the admin's, and they're part of version one

Only the admin sees answers and charts. Nothing from an answer reaches a public page or page metadata.

**Why:** answers can hold student numbers, phone numbers and personal opinions. And a form whose results can't be read is
useless, so the results page isn't a later extra.

## What the Admin Can Build

Every question has an id (random, never shown), its text (Persian, optional English), an optional help text, and
**required**.

| Type          | What the admin sets                                                                              | Drawn with                         | Charted as                      |
| ------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------- | ------------------------------- |
| **Choice**    | the options; one or many; for many, min and max chosen; list or drop-down                        | `RadioGroup`, checkboxes, `Select` | bars: count and share           |
| **Scale**     | 1 to 5 or 1 to 10, and a label for each end («خیلی بد» … «عالی»)                                 | a row of `ToggleGroup` items       | bars per point, and the average |
| **Number**    | min, max, whole numbers only                                                                     | `Input` (Persian digits accepted)  | lowest, average, highest        |
| **Text**      | format: plain, email, mobile, national ID, student number, digits only, link; min and max length | `Input`                            | a list of answers               |
| **Long text** | max length (up to 5000)                                                                          | `Textarea` + `TextCount`           | a list of answers               |
| **Date**      | any, past only, future only                                                                      | typed year/month/day (Jalali)      | bars per month                  |
| **Consent**   | the text to agree to (always required)                                                           | `Checkbox`                         | not charted                     |
| **Section**   | a heading and a short text; asks nothing                                                         | `FormSection`                      | a heading on the results page   |

**Scale** is there for surveys: "how satisfied are you, 1 to 5" is the question they ask most, and it charts better than a
five-option choice.

Errors come from Paraglide with their numbers passed in (`m.form_error_too_long({ max })`). The admin writes questions,
help texts, choice options and the form's own title and intro; nothing else.

A form also has a title and intro (Persian, optional English), an open date (now, or later), and a close date (rule 4).

## Storage

| Table             | What it holds                                                                                      |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| `form`            | slug, the working copy's `content`, the current version, open and close dates, deleted time        |
| `form_version`    | form id, number (1, 2, 3…), `content` jsonb, published time. Frozen once it has an answer (rule 6) |
| `form_submission` | form id, version id, tracking code (`HUT-F…`), `answers` jsonb keyed by question id, created time  |

A form's **content** is its title, intro and questions together (`src/orpc/form/content.ts`). The working copy is one,
and each version keeps its own copy, so visitors only ever see published text, title included, never what the admin is
still typing. A form is a draft while it has no current version.

Whether a form is open follows from its dates, checked when the page loads and again on submit. Nothing runs on a timer.

The working copy lives on `form`, the same idea as the article editor's drafts: typing is saved, and visitors see only a
published version. A deleted form keeps its row (marked deleted) so its slug stays taken (rule 5).

**Why jsonb:** a table per form would mean creating tables while the app runs, outside migrations. A row per answer makes
every list and export a pile of joins. A form's answers are always read whole, with their version beside them, which is
what jsonb is good at. Charts count in SQL over the jsonb (`answers->>'<id>'`), so they don't load every answer into the
server.

## The Form Page

`/form/<slug>`, Persian and English like every page (`/en/form/<slug>`).

1. The page loads the open version and draws it from the catalogue with the existing primitives inside `FormPage`.
2. Before the open date it says when the form opens; after the close date it says when it closed. Neither shows the
   questions.
3. The browser checks the answers with the compiled schema (react-hook-form + the zod resolver, as on the code forms).
4. `form.submit({ slug, answers, captcha })` takes `answers` as a plain record. The service loads the open version,
   checks the dates, compiles, checks the answers, drops any key that isn't a question, and saves.
5. The captcha middleware, the rate limits and the receipt are the existing ones, unchanged. The receipt offers no «send
   another»: one answer each is the point of a survey.
6. A date is typed as year/month/day, not picked from a calendar: a birth date is decades back. A year from 1700 on is
   read as Western; the line under the input says the date it read.

Form pages are `noindex`: they're temporary and reached by a shared link, not by search.

## The Builder

`/admin/forms` lists the forms with their dates, state (draft, waiting, open, closed) and answer count, and has
**Duplicate** on each row. `/admin/forms/$formId` is the builder: the questions on one side, the chosen question's
settings beside them, and a preview drawn by the same component visitors get. The settings panel shows only what the
question's type allows (rule 1). Questions move with up and down buttons, not dragging. Desktop only, like the rest of the
admin.

**Close date:** presets of one week, two weeks (the default), one month and three months from the open date, each ending
that day at 23:59 in Iran, or any date and time the admin picks. There's no upper limit; the admin decides.

**What's missing:** the publish check runs as the admin types, but its marks stay hidden until the first press of
Publish, which then shows them and jumps to the first; a question just added would otherwise open in red.

**Slug:** Latin letters, digits and dashes. The builder suggests one with the year in it (`food-1405`).

## The Results Page

`/admin/forms/$formId/results`, with two tabs:

- **Summary:** the answer count, answers per day, then one chart per question in the form's order (the "Charted as"
  column above). A choice that a later version removed still shows, with the answers it got.
- **Answers:** a table, newest first, one column per question of the version each was given to. Opening one shows it
  whole. **Export** downloads a CSV, with a UTF-8 mark so Excel shows Persian.

The charts are bars and numbers only, drawn with plain HTML and SVG and the theme's tokens, following the `dataviz` skill.
No chart library: bars don't need one, and a library would bring its own direction (RTL) and dark-mode problems.

## Left for Later

In the order they'd come:

1. **Student sign-in**, and with it **one answer per student**. Until then anyone with the link can answer, more than once;
   the captcha and the rate limit only slow that down. Your call: that's fine for now.
2. **Conditional questions**, one shape only: show this question if one choice question has one of these options. No AND
   or OR. A hidden question is skipped by the check and dropped on the server.
3. **Public results**: a page of the charts students can see, chosen per form.
4. **Comparing rounds**: one form's results beside its duplicate from an earlier term.
5. **File uploads**, with size and type limits, tied to the captcha, and cleaned up when a form is never sent.
6. **An email to the office on each answer.** The app sends no email today, so this needs a mail setup first.

Rules across questions (an end date after a start date, "repeat your email") and forms in steps are left out for good.

## Considered and Not Used

### Ajv and JSON Schema

Ajv is the standard JSON Schema validator. Storing forms as JSON Schema and checking answers with Ajv would replace the
catalogue and `compileForm`. Not used, because:

- **Persian input.** JSON Schema checks values; it doesn't change them. Turning Persian digits into Latin, or `+98912…`
  into `0912…`, needs custom keywords, which is our own code again inside Ajv's rules.
- **Errors.** Ajv's messages are English and technical. Persian messages per rule need `ajv-errors` or our own mapping
  of every keyword.
- **Two checkers.** The rest of the app (contracts, forms, `contact-schema.ts`) checks with zod. Ajv means two libraries
  with different behaviour, and the presets that already exist in zod written again.
- **Code at run time.** Ajv turns each schema into a JavaScript function with `new Function`. Its own docs warn against
  compiling schemas you don't control, and the admin's forms would be exactly that. A strict page policy (CSP) would also
  have to allow `unsafe-eval` in the browser.
- **What it doesn't save.** The catalogue's check is still needed: JSON Schema can describe anything, so the builder
  would still have to limit what the admin may write.

If a form ever has to be shared with another system, zod's `z.toJSONSchema()` gives the JSON Schema of a compiled form
without changing how we check it.

### Ready-made form builders

- **react-jsonschema-form** uses JSON Schema and Ajv, so it has the same problems. Its drawing would also fight the
  primitives.
- **SurveyJS:** its form library is free, but its builder (Survey Creator) needs a paid licence, and its charts are a
  separate paid product.

The catalogue is eight types, and the drawing is a small mapping to primitives we already have.

### Other addresses

`/apply` means applying to the university, `/survey` is too narrow for a general tool, and `/formbuilder` names the
admin's tool rather than what the student sees. `/form/<slug>` is chosen, and the PDF page of forms, regulations and
guides moves from `/forms` to `/documents` (step 0) so the two can't be confused. Its Persian title and text stay as they
are; only the address changes.

## Steps

0. **Move the PDF page.** `/forms` → `/documents`: the route slice, `src/routes.ts`, the links (services list, alumni
   page, sitemap) and the office seed link (`/forms#forms-research`, with its deploy step). `/forms` answers with a
   permanent redirect to `/documents`, so shared links and search results keep working; the anchor carries over.
1. **Catalogue and compiler.** The question catalogue, its check on save, and `compileForm`, shared by the browser and the
   server. Tests for what matters: each preset's normalizing, the national ID check digit, a dropped extra key, and that
   a closed form refuses answers.
2. **Tables and migration.** `form`, `form_version`, `form_submission`.
3. **Procedures.** Admin: list, create, save the working copy, publish, move the close date (which also reopens), close
   now, duplicate, delete, results, answers, export. Public: read a form, submit (dates, captcha, rate limit). Built in
   `src/orpc/form/`, with an integration test.
4. **The form page.** The renderer inside `FormPage`, the not-yet-open and closed notices, and the receipt.
5. **The builder.** `/admin/forms` and `/admin/forms/$formId`, with the live preview and the close-date presets.
6. **The results page.** Summary charts, the answers table and the CSV export.
7. **The guide.** `docs/frontend/form-builder.md`: how to add a type or preset without breaking rule 7.

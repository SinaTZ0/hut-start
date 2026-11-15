# Form Builder

How an admin builds a form on this site, and how to add a question type, a setting or a text format without breaking the
forms already out there. The university asks its students things from time to time, mostly short surveys; the admin
makes a form, opens it for a set time and reads its results as charts, with no developer.

## The Rules

- **Code defines the list; the admin chooses from it**. `src/orpc/form/catalogue.ts` is the list of question
  types and the settings each one has. A form is data checked against it, on every save and again on publish.
- **Formats are presets**. A text answer's format is a key in `text-formats.ts`, never a pattern the admin
  writes. A new need is a new preset.
- **One check on both sides**. `compileForm` builds the zod schema that the form page shows errors with and that
  `form.submit` saves by. Never add a check to only one side.
- **Answers are stored by id**. A question's and an option's ids are random, never shown and never reused:
  `copyQuestion` gives a copy new ones, and the builder gives a question a new id when its type changes. `publishForm`
  refuses an id that an answered version gave another type.
- **A version with an answer is frozen**. Publishing rewrites the current version until it has an answer, then
  adds one. Every answer is read beside the version it was given to.
- **The catalogue only grows**. Every version ever published stays in `form_version` and has to keep working.
  [What Never Changes](#what-never-changes) says what that means in code.
- **Every form has an end.** It can't be published without a close date, and after it the server refuses answers.
  Reopening asks for a new close date; running it again next term is **Duplicate** (a new address, no answers), which
  keeps each term's answers apart. The user's rule: no student should fill in last year's form.
- **An address is never reused.** `/form/<slug>` belongs to its form for good, closed or deleted, because links travel
  in channels and must lead to "this form has closed", never to a newer form. Only a form never published frees its
  address when deleted.
- **Built forms collect; code forms act.** `/feedback` and `/consultation` stay code, with their own tables and pages,
  and are answered in the inbox ([inbox.md](inbox.md)).
  A form whose data the app acts on is code; one that only collects answers for a person to read can be built.
- **Admins, on a computer**. Every admin procedure has `requireRoleMiddleware("admin")`; the builder and results
  are under `admin_layout`, desktop only, `index: false`, in the cyan `edit` tokens. Nothing from an answer reaches a
  public page.

## Where It Lives

| Path                                         | Holds                                                                                         |
| -------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `src/orpc/form/catalogue.ts`                 | The types, their settings, `FORM_LIMITS`, the ids, and what publishing asks for. Browser-safe |
| `src/orpc/form/text-formats.ts`              | The text presets: each one's normalizing, check, message and input                            |
| `src/orpc/form/compile.ts`                   | `compileForm`: a version's questions → the schema of its answers, and `FormAnswer`            |
| `src/orpc/form/content.ts`                   | A form's content (title, intro, questions), saved and published                               |
| `src/orpc/form/service.ts`                   | Create, save, publish, dates, duplicate, delete, read, submit                                 |
| `src/orpc/form/results.ts`, `repository.ts`  | The summary's counts (SQL over `answers` jsonb), the answers pages, the CSV                   |
| `src/components/shared/form-questions/`      | Draws a version's questions: the form page and the builder's preview both use it              |
| `src/routes/form_slug/`                      | The form page, `/form/<slug>`                                                                 |
| `src/routes/admin_forms/`                    | The list, with **New form** and **Duplicate**                                                 |
| `src/routes/admin_forms_formId/`             | The builder: the outline, each type's settings (`question-settings.tsx`), autosave, publish   |
| `src/routes/admin_forms_formId/questions.ts` | Each type's name and icon, each format's name, what a new question starts as                  |
| `src/routes/admin_forms_formId_results/`     | The results: the summary's charts and the answers                                             |

The admin gets there from the account menu (Forms), and moves between it and the other admin tools by the admin
sidebar (`src/routes/admin_layout/components/admin-sidebar.tsx`). `/forms` is the PDF page's old address and redirects to
`/documents`.

## What Never Changes

A published version is stored as it was published, in `form_version.content`, and its answers in
`form_submission.answers`. Nothing migrates them. Three things read them back as they are:

- `compileForm` runs on the stored questions on every submit, so an open form uses whatever the catalogue now says.
- The contract checks what it sends back (`formContentSchema`, `formQuestionSchema` in `contract.ts`), so a stored
  question the catalogue no longer accepts makes the builder, the form page and the answers tab fail.
- The summary counts the stored answers in SQL by their shape: `countValues` reads an option id, a point or a date as
  text, `numberStats` only a jsonb number.

So none of these change once they're in a published form:

| What                                                                                        | May                                           | Never                                                 |
| ------------------------------------------------------------------------------------------- | --------------------------------------------- | ----------------------------------------------------- |
| A key in `QUESTION_TYPES`, `TEXT_FORMATS`, `CHOICE_DISPLAYS`, `SCALE_POINTS`, `DATE_RANGES` | be added at the end                           | be renamed or removed                                 |
| A question's setting (a field of its schema)                                                | be added, as `.optional()`                    | be renamed, removed, or required where it wasn't      |
| What a setting's value means (`integer: true`, `range: "past"`)                             | —                                             | change                                                |
| `FORM_LIMITS`, `idSchema`, a setting's range                                                | be raised                                     | be lowered: a stored version over the new limit fails |
| A preset's `normalize` and `check`                                                          | be fixed to accept what it always should have | accept something else, or refuse what it took         |
| An answer's stored shape (`FormAnswer`) for a type                                          | —                                             | change                                                |
| What `publishedQuestionsSchema` asks for                                                    | ask less                                      | ask more of a type that already exists                |

The message a check shows may be reworded at any time: it isn't stored.

To stop offering a type or a format, take it out of what the builder offers (the add menu lists `QUESTION_TYPES`, the
format picker `TEXT_FORMATS`; give each a list of its own), never out of the catalogue. Old forms still draw, check and
chart it, and a duplicate of one still saves.

## Adding a Text Format

A postal code, say. A format is one preset; nothing else in the app switches on its key but the input's `type` and
`autoComplete` (`form-questions.tsx`).

1. **The preset:** its key at the end of `TEXT_FORMATS`, and its entry in `TEXT_FORMAT` (`text-formats.ts`):
   - `normalize` brings it to the one way it's stored: Persian digits to Latin (`digitsOnly`), separators out. It must
     give the same result run again on its own output, since the server checks what the browser already checked.
   - `check` takes a normalized, non-empty answer. Something a pattern can't say, like a check digit, goes here too.
   - `error` is its own message, with any number passed in.
   - `hasLength` only when the admin may set a length; a format with its own length says false.
   - `inputMode` and `ltr` set the phone's keyboard and the direction.
2. **Its name in the builder:** `TEXT_FORMAT_LABELS` (`admin_forms_formId/questions.ts`).
3. **Messages:** `form_format_<what>` and `form_error_<what>_invalid`, in `fa.json` and `en.json`.
4. **A test** in `text-formats.test.ts` when `normalize` or `check` does more than a pattern: what Persian input it stores
   and what it refuses.

The form page, the compiler, the summary (a list of answers) and the CSV take it as it is.

## Adding a Setting to a Type

A placeholder for text questions, say.

1. **The schema:** the field on its type in `catalogue.ts`, `.optional()`, with its absence meaning what forms did
   before it. Stored versions don't have it, and `compileForm` reads them without parsing.
2. **What publishing asks** of it, if anything, in `publishedQuestionsSchema`, with the issue's path on the setting so
   the builder shows it there.
3. **The check**, if it limits the answer: in `compileForm`'s function for the type.
4. **The builder:** its control in `TypeSettings` (`question-settings.tsx`), and its value in `newQuestion` when a new
   question should start with it set.
5. **The form page:** draw it in `questionInput` (`form-questions.tsx`).
6. **Messages** for its label in the builder and any error, in both languages.

## Adding a Question Type

A ranking, say. TypeScript stops at the lists with a type or return type of their own (`QUESTION_TYPE_INFO`,
`questionAnswer`, `newQuestion`, `formResults`), but the ones that draw (`questionInput`, `TypeSettings`,
`QuestionChart`) just draw nothing for a type they miss, so go through every step.

1. **The catalogue** (`catalogue.ts`): the key at the end of `QUESTION_TYPES`, its schema (`asking` for one that takes an
   answer), the schema in `formQuestionSchema`, and what publishing asks for in `publishedQuestionsSchema`.
2. **The answer** (`compile.ts`): its stored shape in `FormAnswer`, its case in `questionAnswer`, which goes through
   `answer()` for required and blank. What it stores must pass the check again unchanged, so accept both what the input
   gives and what the check made of it, as numbers do with `readNumber`.
3. **The form page** (`form-questions.tsx`): its case in `questionInput`, and in `emptyAnswers` what the input sends left
   alone.
4. **The builder** (`admin_forms_formId/`): its name and icon in `QUESTION_TYPE_INFO`, what a new one starts as in
   `newQuestion`, `copyQuestion` if it has ids of its own (as options do), and its settings in `TypeSettings`.
5. **The results:** its result in the contract's `questionResultSchema`, its case in `formResults` (`results.ts`), with a
   repository query if the counts it needs aren't one of `countValues`, `numberStats` or `latestTexts`, and its chart in
   `QuestionChart` (`summary.tsx`, following the `dataviz` skill: one hue, no legend, the value at the bar's tip). Its
   answer as text in both `answerText`s: `results.ts` for the CSV, `answer-text.ts` for the Answers tab.
6. **Messages:** `form_type_<what>`, its settings and its errors, in both languages.
7. **A test** in `compile.test.ts`: what it stores from what the input gives, that it passes again unchanged, and what it
   refuses.

A type that holds ids of its own (options, rows) also needs them in `checkChoice`'s spirit: unique, and the answer only
ever one of them. The results then list a removed one beside the others, as `mergedOptions` does for choices.

## Tests

- `compile.test.ts`: what each input is stored as and that it passes again unchanged, a dropped extra key, required and
  blank, answers outside the rules, and a minimum above the maximum.
- `text-formats.test.ts`: each preset's normalizing, the national ID's check digit.
- `status.test.ts`: when a form takes answers.
- `integration.test.ts`, against the real database: only an admin reaches the admin procedures, nothing of a draft is
  public, addresses stay taken, publishing's checks, an older tab can't save, a version freezes once answered
  , a type change is refused, answers only while open, the summary's counts and the CSV.
- `date-answer.test.ts`: reading a typed date.

## Left for Later

In the order they'd come. Rules across questions ("repeat your email") and forms in steps are left out for good.

1. **Student sign-in**, and with it one answer per student. Until then anyone with the link can answer, more than once;
   the captcha and the rate limit only slow that down. The user's call: fine for now.
2. **Conditional questions**, one shape only: show this question if one choice question has one of these options.
3. **Public results**: the charts students can see, chosen per form.
4. **Comparing rounds**: one form's results beside its duplicate from an earlier term.
5. **File uploads**, with size and type limits, tied to the captcha, and cleaned up when a form is never sent.
6. **An email to the office on each answer**, once the app can send email.

## Considered and Not Used

- **Ajv and JSON Schema** instead of the catalogue and `compileForm`: they check values but don't change them (Persian
  digits, `+98` phones), their errors are English, the app would have two checkers, and Ajv compiles each schema with
  `new Function`, unsafe for schemas the admin writes and blocked by a strict CSP. `z.toJSONSchema()` gives a compiled
  form's JSON Schema if another system ever needs one.
- **react-jsonschema-form** (the same problems) and **SurveyJS** (its builder and charts are paid).
- **Other addresses:** `/apply` means applying to the university, `/survey` is too narrow. The PDF page of forms and
  regulations moved from `/forms` to `/documents` so the two can't be confused.

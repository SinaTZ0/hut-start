# Inbox

How the admin reads and answers what visitors send through the complaints and feedback form (`/feedback`) and the
online consultation form (`/consultation`), and how the visitor reads the answer (`/track`). Each message gets a
tracking code when it's sent (`src/lib/tracking-code.ts`); the code is how both the admin's page and the visitor find
it.

## The Rules

- **A visitor sees only their own message's state and the answer.** `/track` takes the code and shows the kind, the
  dates, the state and the answer, never the message or the contact details (`toTrackedMessage`). **Why:** the code is
  the only key, so one that leaks shows nothing the visitor didn't get from the university. The lookup has its own rate
  limit (`TRACK_RATE_LIMIT`), far too low to guess a code's 40 random bits.
- **The code is typed, never put in the address.** `/track` has no `?code=`. **Why:** an address is kept in the
  browser's history and the server's logs.
- **An answer is rich text from a small set:** paragraphs, bold, links and two kinds of list, as Tiptap JSON checked by
  `inboxAnswerSchema`, a part of what an article holds, and drawn by the article's renderer (`ArticleBlocks`). Links
  follow the articles' rule (`isAllowedArticleLink`). **Why:** what's stored is checked against a schema the page knows
  how to draw; nothing is stored or drawn as HTML.
- **Answering or closing is final.** The update only touches an open message (`handled_at is null`), so a second tab
  gets `CONFLICT` and the page shows what the first did. **Why:** the visitor may already have read it.
- **Admin only.** Every procedure but `inbox.track` has `requireRoleMiddleware("admin")`; the pages are under
  `admin_layout`, `index: false`. The messages hold names, phone numbers, student numbers and what people would only
  tell the university.

## Where It Lives

| Path                                        | Holds                                                                           |
| ------------------------------------------- | ------------------------------------------------------------------------------- |
| `src/db/schema.ts`                          | `answer` and `handled_at` on `feedback_message` and `consultation_request`      |
| `src/orpc/inbox/answer.ts`                  | The answer's schema and its length and link checks. Browser-safe                |
| `src/orpc/inbox/service.ts`                 | Counts, the list, one message, answer, close, and the visitor's lookup          |
| `src/routes/admin_inbox/`                   | The list: a tab per form, filtered by state (and by unit for feedback)          |
| `src/routes/admin_inbox_code/`              | One message whole, the answer's editor (`answer-extensions.ts`), Send and Close |
| `src/routes/track/`, `src/content/track.ts` | The visitor's page; its text is the page's stored document                      |
| `src/lib/public-forms/`                     | The forms' option names, shared by the forms and the inbox                      |

A message's state isn't stored as such: open while `handled_at` is null, answered when it has an `answer`, closed when
it was handled without one. The admin sidebar shows how many are open (`inbox.counts`, prefetched by the admin
layout). The receipt after sending (`SubmissionReceipt` with `trackable`) points at `/track`; a built form's receipt
doesn't, since nobody answers a survey.

## Left for Later

- **Telling the visitor by email or SMS** that an answer is there: the site sends no mail of its own yet
  ([future-plan/README.md](../future-plan/README.md) → Later).
- **Sending a feedback message on to its unit:** one admin reads everything for now (cms-plan → Decisions).

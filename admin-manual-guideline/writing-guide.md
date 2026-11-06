# Writing guide for the admin manual

This guide is for whoever writes the manual's Persian text (Codex, from a chapter's `brief.md`). Every chapter follows it.

## The reader

One person runs the university website's admin tools. He works at the university as the technician who supports the
internet cafe: he knows computers, browsers, passwords, uploading files and keyboard layouts well, but he is not a
programmer. Never explain basic computer use ("click means press the mouse button"). Do explain everything about this
site: what each button does, what happens after it, what can go wrong, and how to recover.

## How to write

- Write in plain, everyday, standard Persian (فارسی معیار و روان), the way a colleague would explain it. Not formal
  administrative Persian, not literary, not a word-for-word translation of English.
- **Short and direct.** He reads this to get a task done, not to learn. Easy to read, but no padding:
  - One sentence per step where it can be. A step is an action, not a paragraph.
  - Don't describe what the picture already shows. The picture and its numbers carry the "where"; the text says
    "what to do".
  - Say what happens after an action only when it isn't obvious or when it matters ("the page goes back to …").
  - Say each fact once, in one place. Don't announce what a section will cover, don't sum up at the end, don't repeat
    a warning in the steps and again in a box.
  - Skip what a technical person knows: bookmarks, widening a window, Caps Lock.
  - Problems are a short list: what he sees, then what to do, one or two sentences each.
- Address him politely with «شما» and polite imperatives: «روی … بزنید»، «… را بنویسید».
- Use correct half-spaces (نیم‌فاصله): می‌شود، صفحه‌ها، نمی‌توانید. Use «» for quotes.
- Keep English out unless the reader will see or type it: web addresses, an email address, a key name like `Ctrl`.
  Don't add English equivalents in brackets after Persian words.
- Write numbers however reads naturally; the build turns them into Persian digits.

## Use the screen's exact words

The brief lists the exact Persian labels of every button, tab, field and message, copied from the site. Always use
them exactly, character for character, inside `[[…]]`, so the manual matches what he sees: `[[ورود]]`, `[[رمز عبور]]`.
Never paraphrase a label or invent one. If you need a label that isn't in the brief, describe the thing instead.

## The text format

Each chapter is one file, `content.md`, in this small format. Use nothing else (no HTML, no links).

```
# عنوان بخش                      ← exactly one, the chapter's title
## زیرعنوان                      ← a section
### زیرعنوانِ کوچک‌تر              ← a smaller section, rarely needed

یک پاراگراف معمولی. لازم نیست همه‌اش در یک خط باشد؛
خط‌های پشت سر هم یک پاراگراف می‌شوند و خط خالی پاراگراف را تمام می‌کند.

1. یک گام. گام‌ها به ترتیبی که کاربر انجام می‌دهد.
2. گام بعدی.

- یک مورد در فهرست بی‌شماره

> [!note] نکته‌ای که دانستنش کار را راحت‌تر می‌کند.

> [!warn] هشداری دربارهٔ کاری که اگر اشتباه انجام شود دردسر می‌سازد.

> [!features]
> - کاری که با این فصل می‌توانید انجام دهید.
> - کاری دیگر.

![shot-id] توضیح یک‌خطی شکل

[!table] عنوان کوتاه جدول
| ستون اول | ستون دوم |
| --- | --- |
| یک ردیف | توضیح آن |

[!key] چند کلمه که این نکتهٔ کلیدی را نام می‌برد
بندی، فهرستی، گام‌هایی، شکلی، جدولی یا هشداری که درست زیر این خط می‌آید.
```

Inside any line:

- `[[برچسب]]`: a label exactly as it is on the screen (button, tab, field, menu item, message).
- `{2}`: the orange number 2 drawn on the figure just above or below. Refer to the numbers in the text, e.g.
  «در کادر {2} ایمیل خود را بنویسید.» Every number on a figure is used in the text near it, briefly.
- `` `new.hut.ac.ir/admin/articles` ``: anything he types or reads in Latin letters (addresses, emails, keys).
- `**کلمه**`: bold, for the one thing in a paragraph he must not miss. Use it rarely.
- `{{list}}`: another chapter, by the name its brief gives (`sign-in`, `articles`, `list`, `writing`,
  `publishing`, `hero`, `pages`, `forms`, `form-building`, `form-publishing`, `form-results`). The page shows
  «فصل ۳», as a link. Never write a chapter's number yourself: «… در {{writing}} توضیح داده می‌شود».

Tables: `[!table]` and a short caption on its own line, then the rows, each between `|`; the first row is the
header. Use a table where each item has a name and a meaning side by side: the problems at the end (always), the
states something can be in, what each column of a list shows. Two columns, rarely three; one short sentence per cell.
Everything else stays a list or steps. The page numbers tables and figures by chapter («جدول ۸-۱»، «شکل ۸-۳»).

Key topics: `[!key]` and a few words naming it, on its own line right before a block (a paragraph, a list, steps, a
figure, a table or a warning). The page puts a «نکتهٔ کلیدی» badge beside that block and lists every key topic, with
those words, in a review at the chapter's end, so he can find them again at a glance. Mark the three to six things in
the chapter he must remember or that can't be undone, never a whole section, never a heading. The words are a name,
not a sentence: «ثابت ماندن نشانی فرم»، «وضعیت‌های فرم».

Figures: put `![shot-id] …` on its own line, where the picture helps most, usually right before the steps that use
it. The brief says which pictures exist (`shot-id`), what each shows and what each number on it points at. Use every
picture once, and only the ones listed. The caption is one short line saying what the picture shows.

## Shape of a chapter

1. `# Title`, then the `> [!features]` box (shown as «در این فصل»): what he can do with what the chapter explains,
   as a `-` list, one short line each, what and not how. The brief lists them. Nothing else between the title and
   the box.
2. The sections (`##`), in the order he does things. Steps as numbered lists, with the figures among them. Each `##`
   section can be folded away on the page, so give each one a heading that names the task («ورود»، «خروج»).
3. Problems last, in one `##` section, as a table: «آنچه می‌بینید» and «چه باید کرد», one row per problem.
4. Don't write the review of key topics: the page adds it from the `[!key]` lines.

## What not to do

- Don't invent features, buttons, behaviour or numbers that aren't in the brief. If the brief doesn't say, leave it out.
- Don't mention programming, code, databases or how the site is built.
- Don't edit anything outside the files the brief asks you to write.

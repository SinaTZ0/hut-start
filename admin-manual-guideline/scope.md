# Scope of the manual

What each chapter covers, in English, for whoever writes the briefs. Each chapter opens with a «در این فصل» box
(`> [!features]`) listing its **features**: what he can do with what the chapter explains, one short line each, what
and not how. The **not done here** items go in the chapter they belong to, briefly, so he isn't left looking for them.
A chapter's brief copies its part of this list; a feature added to the site is added here first.

The chapters, in order, are `CHAPTERS` in `tools/build.mjs`; a chapter's folder is `<nn>-<name>`, and the text names
another chapter as `{{name}}`, which the page shows as «فصل N»: `sign-in`, `articles`, `list`, `writing`,
`publishing`, `hero`, `pages`.

## 01-sign-in: signing in and reaching the admin tools

Features:

- sign in to the admin account, and sign out
- reach the admin tools from the site's account menu
- the admin tools work on a computer only, not on a phone

## 02-articles: what an article is

Features (each line ends with the chapter that explains it, as `{{name}}`):

- see every article he has written and where it stands `{{list}}`
- write an article: its text, photos, tables, files and an optional English version `{{writing}}`
- see it as visitors will, then publish it now or at a set time; take it off the site later `{{publishing}}`
- put an article in the large slides at the top of the home page `{{hero}}`

## 03-list: the articles list

Features:

- see every article he has written and where each one stands: draft, scheduled, on the site, edited since
- start a new article
- open an article from the list, or from its own page on the site

Not done here:

- the news and notices copied from the university's old site (`hut.ac.ir`): they are changed on the old site

## 04-writing: writing an article

Features:

- an article's title, summary, kind (and a section for a notice), source and cover photo
- its text can have headings, bullet and numbered lists, bold text, links, photos, sets of photos shown as a strip,
  tables and files to download
- an optional English version, for the site's English pages; it has to be complete to be published
- nothing needs saving: what he writes is saved by itself as he types; visitors see nothing until he publishes

## 05-publishing: publishing an article

Features:

- see the article exactly as visitors will see it, before it goes out (preview)
- publish now, or set a date and time for it to go out by itself
- take a published article off the site, throw away edits not published yet, delete a draft

## 06-hero: the home page slides

Features:

- choose which articles are the large slides at the top of the home page, up to five, and their order

Not done here:

- the rest of the home page, apart from its slides and the articles he writes

## 07-pages: department, lab and office pages

Features:

- change their content on the page itself: text is typed in place
- other things (photos, links, files, phone numbers, emails) are changed in a small window that opens over the page

Not done here:

- a page's name and description as search engines and shared links show them: they stay as they are
- the library, the phone book and the calendar

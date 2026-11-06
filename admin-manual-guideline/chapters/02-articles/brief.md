# Brief: chapter `{{articles}}`, what an article is

Write `chapters/02-articles/content.md`, following `writing-guide.md`. Chapter `{{sign-in}}` (signing in) is
written; this chapter comes before the articles list (`{{list}}`) and explains what he is about to manage there.
**Keep it brief**: it is an overview, every detail is in a later chapter. Name other chapters only as `{{name}}`.

## What the chapter is for

What a «مطلب» is on this site, where visitors see one, and what he can do with them, at a glance.

## The «در این فصل» box

Right under the `#` title, a `> [!features]` box with these lines, from `scope.md`. Here each line ends with the
chapter that explains it, written as given:

- see every article he has written and where it stands `{{list}}`
- write an article: its text, photos, tables, files and an optional English version `{{writing}}`
- see it as visitors will, then publish it now or at a set time; take it off the site later `{{publishing}}`
- put an article in the large slides at the top of the home page `{{hero}}`

## Facts

- **An article** («مطلب») is one thing written for the site's visitors: a piece of news, a notice, an achievement and
  so on. Each one has its own page on the site, and a short entry (title, date, the start of its summary) in its
  place on the home page; the entry opens the page.
- **Its kind decides where it appears.** He picks the kind when he writes it (`{{writing}}`):
  - [[خبر]] (news): the home page's [[تازه‌های دانشگاه]].
  - [[اطلاعیه]] (notice): the [[اطلاعیه‌ها]] panel beside the news, under [[آخرین]] and under the tab of its section,
    which he picks: [[آموزش]], [[تحصیلات تکمیلی]], [[دانشجویی]], [[ارتباط با صنعت]] or [[آموزش آزاد]].
  - [[دستاورد]] (achievement): [[دستاوردها و افتخارات]].
  - [[مرکز رشد]] (incubator story): [[مرکز رشد، فناوری و کارآفرینی]].
  - [[رویداد]] (event, such as a course or a workshop): [[مرکز آموزش‌های آزاد و مجازی]].
  - [[مناسبت]] (occasion): a poster for a day or an occasion. It isn't listed on the home page by itself; it shows
    there only when he puts it in the slides at the top (`{{hero}}`).
- All kinds but [[مناسبت]] are also listed on the site's news page, [[اخبار و اطلاعیه‌ها]], with the older ones.
- **His articles sit among the ones copied from the old site** (`hut.ac.ir`), newest first: a new one goes to the top
  of its place. Each place on the home page shows only its newest few; the rest stay on the news page.
- **From writing to the site**, very briefly (details in `{{list}}` and `{{publishing}}`): a new article is a draft
  that only he can see. It reaches the site when he publishes it, now or at a time he sets. Later changes reach the
  site only when he publishes again. He can take it off the site at any time; it goes back to being a draft.

## Pictures

- `home-news`: the home page at its news section, with the site's header above it and the notices panel beside it.
  {1} the section's title [[تازه‌های دانشگاه]], {2} an article's entry there (clicking it opens its page).
- `article-page`: that article's own page on the site, the whole window.
  {1} its title.

No problems section: nothing can go wrong in this chapter.

## Also

Add to `labels.json` the key `chapter`: the word before a chapter's number when the text names another chapter,
«فصل». Keep every other key as it is.

## Tables and key topics

`labels.json` is done: don't change it.

- The kinds and where each one appears read best as a table: the kind ([[خبر]] and so on), its place on the home page.
  [[مناسبت]] is a row too (only through the slides). Nothing else in this short chapter needs a table.
- Key topics (`[!key]`), two: the kind decides where an article appears (the table); a new article is a draft only he
  sees until he publishes it, and later edits reach the site only when he publishes again.

# Brief: chapter `{{list}}`, the articles list

Write `chapters/03-list/content.md`, following `writing-guide.md`. Chapter `{{sign-in}}` (signing in) and chapter `{{articles}}`
(what an article is) are already written; this chapter is the page titled [[مطالب]].

## What the chapter is for

The articles page is his starting point for everything he writes for the site: news, notices, achievements, events.
This chapter covers only the list: reading it, starting a new article, opening one, and the second way in from the
site. Writing, publishing, scheduling, taking an article off the site and deleting it are all done on the writing page:
writing is `{{writing}}`, and publishing, scheduling, taking off and deleting are `{{publishing}}`. Here, only say that they are
there.

## The «در این فصل» box

Right under the `#` title, a `> [!features]` box (see the guide) with these lines, from `scope.md`:

- see every article he has written and where each one stands: draft, scheduled, on the site, edited since
- start a new article
- open an article from the list, or from its own page on the site

## Facts

- **What's in the list:** every article written on this site, the newest one (by when it was started) at the top.
- **What isn't:** the news and notices that come from the university's old website (`hut.ac.ir`). The home page shows
  them too, but they are copied from the old site automatically, so they aren't here and can't be changed here. A
  mistake in one of them is fixed on the old site.
- **When nothing has been written yet**, the list is replaced by the message [[هنوز مطلبی نوشته نشده است]].
- **The columns:** [[عنوان]] (title), [[نوع]] (kind), [[وضعیت]] (state), [[تاریخ]] (date).
  - [[عنوان]]: the Persian title. One with no title yet shows [[بدون عنوان]].
  - [[نوع]]: one of [[خبر]], [[اطلاعیه]], [[دستاورد]], [[مرکز رشد]], [[رویداد]], [[مناسبت]]. Empty until he picks one on
    the writing page. The kind decides where on the home page the article appears.
  - [[وضعیت]], one of four:
    - [[پیش‌نویس]]: not on the site. Only he can see it.
    - [[زمان‌بندی‌شده]]: not on the site yet; it goes on by itself at the time he set.
    - [[منتشرشده]]: on the site, exactly as he last saved it.
    - [[تغییرات منتشرنشده]]: on the site, but he has edited it since, and the edits aren't on the site yet. Visitors still
      see the earlier version until he publishes again.
  - [[تاریخ]] says what matters for that state:
    - a scheduled one: when it goes on the site, like [[انتشار در ۱۸ آبان ۱۴۰۵، ساعت ۰۹:۰۰]];
    - one on the site: since when, like [[روی سایت از ۱۵ آبان ۱۴۰۵]];
    - a draft: when it was last edited, like [[ویرایش در ۱۵ آبان ۱۴۰۵]].
- **A scheduled article that didn't go out.** If at its time an article is missing something publishing needs (a
  title, a summary, a kind, and so on), it stays off the site and its schedule is cancelled: its state goes back to
  [[پیش‌نویس]], and its date shows, in orange, [[منتشر نشد (۱۵ آبان ۱۴۰۵): کامل نبود]]. What to do: open it, complete it, and publish it or set a new time
  (`{{publishing}}`). The writing page lists what is missing.
- **Opening an article:** click its title. That opens its writing page (`{{writing}}`).
- **Starting one:** the button [[مطلب تازه]]. It makes a new, empty article right away and opens its writing page. There
  is no "save" step to start it: even if he writes nothing and leaves, it stays in the list as [[بدون عنوان]], a
  [[پیش‌نویس]]. An unwanted draft is deleted from its writing page (`{{publishing}}`). If the button fails, a message
  [[مطلب تازه ساخته نشد.]] appears; trying again after a moment is usually enough.
- **The other way in, from the site:** when he is signed in and opens one of his own articles on the site, a button
  [[ویرایش صفحه]] appears in the bottom corner of the page (the bottom left). It opens that article's writing page.
  Articles copied from the old site don't have it. It shows only on a computer, like the admin pages.
- The page's other button, [[اسلایدهای صفحه اصلی]], is `{{hero}}`. [[بازگشت به سایت]] was covered in `{{sign-in}}`; don't
  repeat it.

## Pictures

Use each once, in this order or wherever reads best.

- `articles-list`: the articles page with a few articles in different states.
  {1} the button [[مطلب تازه]], {2} an article's title (click to open it), {3} the column header [[وضعیت]], {4} the
  column header [[تاریخ]].
- `articles-missed`: the list, down to the row of an article whose scheduled time came while it wasn't complete.
  {1} the orange message [[منتشر نشد (۱۵ آبان ۱۴۰۵): کامل نبود]].
- `article-edit-button`: one of his articles' page on the site, the whole window, signed in; the button sits in the
  bottom corner.
  {1} the button [[ویرایش صفحه]].

## Problems to cover

- The article he's looking for isn't in the list: it's probably one copied from the old site; it is changed there.
- He pressed [[مطلب تازه]] by mistake: an empty [[بدون عنوان]] draft is left in the list; visitors never see it; it can be
  deleted from its writing page.
- An article shows [[منتشر نشد (…): کامل نبود]]: as in the facts.
- He edited a published article but the site still shows the old text: its state is [[تغییرات منتشرنشده]]; it needs
  publishing again (`{{publishing}}`).

## Tables and key topics

- The four states read best as one table of three columns: [[وضعیت]], what it means, what the [[تاریخ]] column shows
  for it (for [[زمان‌بندی‌شده]] when it goes out, for [[منتشرشده]] and [[تغییرات منتشرنشده]] since when it is on the site,
  for [[پیش‌نویس]] when it was last edited), with the examples from the facts.
- The problems section becomes a table, «آنچه می‌بینید» | «چه باید کرد».
- Key topics (`[!key]`), about four: the states (the table); articles copied from the old site aren't in the list and
  are changed there; [[مطلب تازه]] makes a draft at once, with no save step; a scheduled article that didn't go out
  (back to [[پیش‌نویس]], orange message).

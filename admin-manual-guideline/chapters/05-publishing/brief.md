# Brief: chapter `{{publishing}}`, publishing an article

Write `chapters/05-publishing/content.md`, following `writing-guide.md`. Chapters `{{sign-in}}`, `{{articles}}`,
`{{list}}` and `{{writing}}` are written; this chapter is the buttons of the writing page that move an article
between its states: seeing it as visitors will, publishing it now or at a set time, and taking it back a step. The
states themselves ([[پیش‌نویس]], [[زمان‌بندی‌شده]], [[منتشرشده]], [[تغییرات منتشرنشده]]) were explained in
`{{list}}`; use them, don't explain them again. Name other chapters only as `{{name}}`.

## The «در این فصل» box

Right under the `#` title, a `> [!features]` box with these lines, from `scope.md`:

- see the article exactly as visitors will see it, before it goes out (preview)
- publish now, or set a date and time for it to go out by itself
- take a published article off the site, throw away edits not published yet, delete a draft

## Facts

### Where the buttons are

- Going forward is at the end of the top bar: [[پیش‌نمایش]], [[زمان‌بندی]] and the publish button.
- Going back is at the foot of the settings panel: [[حذف مطلب]], [[لغو زمان‌بندی]], [[دور ریختن تغییرات]] or
  [[برداشتن از سایت]], depending on the state. For an article on the site, the panel also says since when, like
  [[روی سایت از ۱۵ آبان ۱۴۰۵]].
- Which ones show depends on the state:
  - [[پیش‌نویس]]: [[پیش‌نمایش]], [[زمان‌بندی]], [[انتشار]]; in the panel [[حذف مطلب]].
  - [[زمان‌بندی‌شده]]: [[پیش‌نمایش]], [[تغییر زمان]], [[انتشار فوری]]; in the panel [[لغو زمان‌بندی]].
  - [[منتشرشده]]: [[مشاهده در سایت]], [[پیش‌نمایش]]; in the panel [[برداشتن از سایت]]. There is nothing new to
    publish, so no publish button.
  - [[تغییرات منتشرنشده]]: [[مشاهده در سایت]], [[پیش‌نمایش]], [[زمان‌بندی]], [[انتشار تغییرات]]; in the panel
    [[دور ریختن تغییرات]] and [[برداشتن از سایت]].
- [[مشاهده در سایت]] opens the article's page on the site, as visitors see it now, in a new tab.

### Preview

- [[پیش‌نمایش]] saves, then opens the article in a new browser tab exactly as its page on the site will look, with a
  blue band across the top. The band says which version it is:
  - [[پیش‌نمایش: این صفحه هنوز به بازدیدکنندگان نشان داده نمی‌شود.]] (not on the site yet);
  - [[پیش‌نمایش: این نسخه ذخیره‌شده شماست، نه آنچه الان روی سایت است.]] (it has edits not published yet);
  - [[پیش‌نمایش: این همان نسخه‌ای است که الان روی سایت است.]]
- [[بستن پیش‌نمایش]] on the band closes that tab. Pressing [[پیش‌نمایش]] again later refreshes the same tab rather
  than opening another.
- On the English tab of the writing page, it shows the English version.
- It needs the kind (and a notice's section) first, since the page is drawn by them; without, a message says
  [[برای پیش‌نمایش، نوع مطلب را انتخاب کنید و اگر اطلاعیه است، بخش آن را هم.]]
- If the browser blocks the new tab: [[مرورگر زبانه پیش‌نمایش را باز نکرد. اجازه باز شدن پنجره را برای این سایت بدهید.]]
  Allow pop-ups for the site in the browser (the icon at the end of the address bar), then press it again.

### Publishing now

- The publish button is [[انتشار]] for a draft, [[انتشار فوری]] for a scheduled one (publishes now instead of at its
  time), [[انتشار تغییرات]] for one with unpublished edits.
- It first opens a small box: [[انتشار مطلب]] with [[مطلب همین الان روی سایت و در صفحه اصلی دیده می‌شود.]] (for edits:
  [[انتشار تغییرات]] with [[نسخه روی سایت با این متن جایگزین می‌شود.]]), then the list of what publishing needs, then
  the button that publishes.
- **What publishing needs:** [[عنوان]], [[خلاصه]], [[نوع مطلب]]; for a notice also [[بخش اطلاعیه‌ها]]; for an
  occasion poster ([[مناسبت]]) also [[عکس اصلی]]; and if an English version was started, [[عنوان انگلیسی]],
  [[خلاصه انگلیسی]] and [[متن انگلیسی]] (or remove the English version, `{{writing}}`). The text itself, photos and
  the source are optional. Each item has a tick when done; a missing one is orange, and clicking it closes the box and
  takes the cursor to that field. The box's own button works only when nothing is missing.
- **After publishing**, a message says [[منتشر شد]] and the state becomes [[منتشرشده]]. The article is at once on the
  home page (in its place by kind; an occasion poster only if it is a slide, `{{articles}}`), on the news page (all but
  occasion posters) and on its own page. A first publish dates it
  today, which is its place among the others; publishing edits later keeps that date.
- On the way out the site tidies the Persian text a little (for example, numbers become Persian digits and empty lines
  are dropped), so the page may differ slightly from what was typed. Preview shows the saved text, before this.
- **Edits to an article on the site** don't reach visitors until [[انتشار تغییرات]]: its state is
  [[تغییرات منتشرنشده]] and a band under the top bar says
  [[بازدیدکنندگان هنوز نسخه قبلی را می‌بینند. این تغییرات با زدن «انتشار تغییرات» به سایت می‌رود.]]
- If the article is one of the home page's slides (`{{hero}}`) and its edits removed the photo the slide uses, publishing
  takes the slide off and says [[اسلاید این مطلب از صفحه اصلی برداشته شد، چون تصویرش دیگر در مطلب نیست.]]

### Publishing at a set time

- [[زمان‌بندی]] opens the box [[زمان انتشار]]: a calendar (Persian months; [[ماه قبل]] and [[ماه بعد]] change the
  month; today has a frame), and [[ساعت]] with an hour and a minute field, [[به وقت ایران]]. It starts at tomorrow
  09:00. Pick the day, type the time, press [[زمان‌بندی انتشار]]. A message says [[زمان‌بندی شد]].
- A time already past shows [[این زمان گذشته است. زمان دیرتری انتخاب کنید.]] and can't be chosen.
- It needs what publishing needs: if anything is missing, the box shows [[پیش از زمان‌بندی کامل کنید:]] and the same
  list.
- **Once scheduled:** the state is [[زمان‌بندی‌شده]] and a band says when it goes out, like
  [[این مطلب ۱۸ آبان ۱۴۰۵ ساعت ۰۹:۰۰ به وقت ایران منتشر می‌شود. تا آن زمان هر تغییری ذخیره شود، همان منتشر می‌شود.]]
  Editing it until then is fine: what is saved at that moment is what goes out. It goes out by itself within a minute
  of its time; the browser doesn't need to be open.
- [[تغییر زمان]] opens the same box to move it. [[انتشار فوری]] publishes it now. [[لغو زمان‌بندی]] (no question
  asked) makes it a draft again: [[زمان‌بندی لغو شد]].
- Edits to an article already on the site can be scheduled too ([[زمان‌بندی]] on a [[تغییرات منتشرنشده]] one): the
  site keeps the current version until that time.
- **If it was incomplete at its time** (something publishing needs was removed after scheduling), it doesn't go out,
  its schedule ends and it is a draft again. The list shows it in orange (`{{list}}`), and its page has a band:
  [[این مطلب باید ۱۵ آبان ۱۴۰۵ ساعت ۱۵:۵۶ منتشر می‌شد، اما کامل نبود و منتشر نشد. آن را کامل کنید و دوباره منتشر یا زمان‌بندی کنید.]]
  (its own date and time). Complete it, then publish or schedule it again.

### Going back a step

Each of these asks first, in a box with the question, what happens, the button again in red and [[انصراف]].

- [[دور ریختن تغییرات]] (an article with unpublished edits): asks [[تغییرات دور ریخته شود؟]] —
  [[متن به نسخه‌ای که الان روی سایت است برمی‌گردد.]] The edits are gone and the state is [[منتشرشده]] again:
  [[به نسخه روی سایت برگشت]].
- [[برداشتن از سایت]] (an article on the site): asks [[این مطلب از سایت برداشته شود؟]] —
  [[به پیش‌نویس برمی‌گردد و نشانی‌اش برای انتشار دوباره نگه داشته می‌شود.]] It disappears from the site at once and is a
  draft again, nothing deleted: [[از سایت برداشته شد]]. Published again later, it comes back at the same address. If it
  was one of the home page's slides, the slide is removed and has to be chosen again (`{{hero}}`).
- [[حذف مطلب]] (a draft only): asks [[این پیش‌نویس حذف شود؟]] —
  [[متن و همه عکس‌ها و فایل‌های آن پاک می‌شود و برنمی‌گردد.]] Then [[حذف شد]] and the list. There is no undo. An
  article on the site is taken off first, a scheduled one has its schedule cancelled first; then it can be deleted.

## Pictures

Use each once, in this order or wherever reads best.

- `publish-missing`: a half-written notice, its publish box open.
  {1} [[انتشار]], {2} the list of what publishing needs, {3} a missing item ([[خلاصه]], orange), {4} the box's own
  [[انتشار]] button, greyed out.
- `publish-ready`: a complete draft, its publish box open, every item ticked. {1} the box's [[انتشار]] button.
- `preview`: the preview tab. {1} the blue band, {2} [[بستن پیش‌نمایش]].
- `schedule`: the box [[زمان انتشار]] open. {1} the calendar, {2} the hour and minute, {3} [[زمان‌بندی انتشار]].
- `scheduled`: a scheduled article's writing page. {1} the band saying when it goes out, {2} [[تغییر زمان]],
  {3} [[انتشار فوری]], {4} [[لغو زمان‌بندی]].
- `missed`: an article whose scheduled time came while it was incomplete. {1} the orange band.
- `changed`: an article on the site with edits not published yet. {1} the band, {2} [[مشاهده در سایت]],
  {3} [[انتشار تغییرات]], {4} [[دور ریختن تغییرات]], {5} [[برداشتن از سایت]].
- `unpublish-confirm`: the question after [[برداشتن از سایت]]. {1} the question, {2} [[برداشتن از سایت]] to confirm,
  {3} [[انصراف]].

## Problems to cover

- The box's publish button is greyed out: something is missing; click the orange item.
- [[آخرین تغییرات ذخیره نشده‌اند. بعد از ذخیره شدن دوباره امتحان کنید.]]: wait for [[ذخیره شد]] and press again.
- [[انجام نشد. دوباره امتحان کنید.]]: the connection; try again in a moment.
- The preview didn't open: the browser blocked the tab; as in the facts.
- He published, but the site doesn't show it: reload the page; if it still doesn't, check its state in the list
  (maybe it was scheduled, or has unpublished edits).
- A scheduled article didn't go out: as in the facts (incomplete at its time).
- He deleted a draft by mistake: it can't be brought back; it has to be written again.
- [[حذف مطلب]] isn't there: the article is on the site or scheduled; take it off or cancel the schedule first.

## Tables and key topics

- The buttons each state shows read best as a table of three columns: the state, the buttons in the top bar, the
  buttons at the foot of the settings panel.
- What publishing needs reads best as a table of two columns: the item, when it's needed (always, a notice only, an
  occasion poster only, an article with an English version).
- The problems section becomes a table, «آنچه می‌بینید» | «چه باید کرد».
- Key topics (`[!key]`), about five: what publishing needs (its table); edits to an article on the site reach visitors
  only with [[انتشار تغییرات]]; a scheduled article goes out as it is saved at its time, and an incomplete one doesn't go
  out; taking an article off the site keeps it as a draft at the same address; deleting a draft can't be undone.

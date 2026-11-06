# Brief: chapter `{{hero}}`, the home page slides

Write `chapters/06-hero/content.md`, following `writing-guide.md`. Chapters `{{sign-in}}` to `{{publishing}}` are
written; this chapter is the page [[اسلایدهای صفحه اصلی]], which picks the articles shown in the card at the top of the
home page. It is short. Name other chapters only as `{{name}}`.

## The «در این فصل» box

Right under the `#` title, a `> [!features]` box with this line, from `scope.md`:

- choose which articles are the large slides at the top of the home page, up to five, and their order

## Facts

### What the slides are

- At the top of the home page, beside the university's name, a card shows a few articles one at a time: a photo and
  the article's title. Visitors move between them with the arrows and dots under the card, and clicking one opens the
  article. The card turns only when visitors move it.
- **Up to five slides.** Each is an article on the site with one of its photos, which he picks. The photo is shown
  whole, never cropped, so a poster fits as well as a photo.
- **Any article on the site with a photo** can be a slide: his own, or one copied from the old site.
- **A choice, not a setting of the article.** Writing or publishing an article never puts it in the slides; choosing it
  here changes nothing in the article. An occasion poster ([[مناسبت]]) shows on the home page only through a slide
  (`{{articles}}`).
- **The old site's slides fill the rest.** Until the move from the old site is finished, the places he leaves empty
  are filled by itself with the old site's slides, in the old site's order. They are listed at the bottom of the page
  under [[اسلایدهای سایت قدیم]], with
  [[خودکار، به ترتیب سایت قدیم، جاهایی را که انتخاب‌های شما خالی می‌گذارند پر می‌کنند، تا انتقال کامل به این سایت.]]
  They can't be changed here; one that has no place left is marked [[نمایش داده نمی‌شود: جایی نمانده است]]. So five
  slides of his own leave none of the old site's.

### The page

- He reaches it from the account menu ([[اسلایدهای صفحه اصلی]], `{{sign-in}}`) or the button of the same name on the
  articles page. [[مطالب]] at its top goes back to the list.
- Under the title [[اسلایدهای صفحه اصلی]], the chosen slides in order, the first being the one visitors see first.
  Each row: the photo, the article's kind and date, its title (click it to open the article in a new tab), and its
  buttons.
- Beside the title, [[افزودن اسلاید]] and under it how many are chosen, like [[۲ از ۵]]. With five, it says
  [[همه جاهای کارت انتخاب شده‌اند. برای افزودن، یکی از اسلایدها را بردارید.]] and the button can't be pressed.
- With none chosen, the page says [[هنوز اسلایدی انتخاب نشده است]] and
  [[تا وقتی اسلایدی انتخاب نشود، کارت اسلایدهای سایت قدیم را نشان می‌دهد.]]

### Adding a slide

1. [[افزودن اسلاید]] opens a window of the same name:
   [[مطلبی منتشرشده را بیابید، سپس یکی از تصاویرش را برای اسلاید برگزینید.]]
2. The newest articles with photos are listed already; to find another, type in the search field
   ([[عنوان یا واژه‌ای از خلاصه]]): words from its title or summary.
3. Click the article. Its photos open under it with [[تصویر اسلاید را برگزینید]]: its cover photo first, then the
   photos in its text, photo sets included.
4. Click the photo for the slide. It is added at the end of the list at once: [[اسلاید افزوده شد.]]

- An article already a slide is greyed out with [[از پیش اسلاید است]]: an article can be a slide once.
- Nothing found: [[مطلبی با تصویر پیدا نشد.]] (only articles on the site with at least one photo are listed; a draft
  or an article without photos isn't).

### Order and removing

- [[انتقال به بالا]] and [[انتقال به پایین]] (the arrows on each row) move a slide one place. Changes reach the home
  page at once (reload it to see them).
- [[برداشتن]] takes it out of the slides at once, without a question: [[اسلاید برداشته شد.]] The article stays on
  the site; only its slide goes. Adding it again is a few clicks.

### When a slide goes by itself

- He publishes edits to his article that remove the photo its slide uses: the slide is taken off, and the writing page
  says so (`{{publishing}}`).
- He takes the article off the site: its slide goes, and doesn't come back when he publishes it again.
- An article copied from the old site lost that photo there: the row stays, marked
  [[نمایش داده نمی‌شود: این تصویر دیگر در مطلب نیست]], and the home page leaves it out. Remove it and choose the
  article again with another photo, or another article.

### Not done here

The rest of the home page (its sections, links, systems and calendar line) isn't changed from the admin tools; only
its slides and the articles he writes, which appear by themselves in their places.

## Pictures

Use each once, in this order or wherever reads best.

- `hero-page`: the page with two slides chosen, down to the heading of the old site's slides.
  {1} [[افزودن اسلاید]], {2} the count [[۲ از ۵]], {3} the first slide's row, {4} [[انتقال به پایین]] (the up arrow
  beside it is greyed out: it is already first), {5} [[برداشتن]].
- `hero-add`: the window [[افزودن اسلاید]], an article found and opened.
  {1} the search field, {2} the article found, {3} its photos, under [[تصویر اسلاید را برگزینید]].
- `hero-home`: the top of the home page, as visitors see it. {1} the slides card.

## Problems to cover

- [[افزودن اسلاید]] can't be pressed: five are chosen; remove one first.
- The article he wants isn't found: it isn't on the site yet (publish it first, `{{publishing}}`) or has no photo
  (add one, `{{writing}}`).
- A slide is marked [[نمایش داده نمی‌شود: این تصویر دیگر در مطلب نیست]]: as in the facts.
- His slide disappeared: as in the facts, it went with its photo or with the article.
- [[انجام نشد. دوباره تلاش کنید.]]: the connection; try again in a moment.

## Tables and key topics

- When a slide goes by itself reads best as a table of two columns: what happened, what happens to the slide.
- The problems section becomes a table, «آنچه می‌بینید» | «چه باید کرد».
- Key topics (`[!key]`), about three: up to five slides, and the old site's slides fill the places left empty; a
  slide is a choice here, not a setting of the article (publishing never adds one); changes, removing included, reach
  the home page at once, with no question.

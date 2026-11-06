# Brief: chapter `{{writing}}`, writing an article

Write `chapters/04-writing/content.md`, following `writing-guide.md`. Chapters `{{sign-in}}`, `{{articles}}` and
`{{list}}` are written; this chapter is the writing page, which opens from the list (a title, or [[مطلب تازه]]).
It covers only writing: the fields beside the text, the text itself and what can go in it, and the English version.
Previewing, publishing, scheduling, taking an article off the site and deleting it are `{{publishing}}`: the buttons
for them are on this page, but here only say where they are. Name other chapters only as `{{name}}`.

## The «در این فصل» box

Right under the `#` title, a `> [!features]` box with these lines, from `scope.md`:

- an article's title, summary, kind (and a section for a notice), source and cover photo
- its text can have headings, bullet and numbered lists, bold text, links, photos, sets of photos shown as a strip,
  tables and files to download
- an optional English version, for the site's English pages; it has to be complete to be published
- nothing needs saving: what he writes is saved by itself as he types; visitors see nothing until he publishes

## Facts

### The page

- **Layout:** the article in the middle, written as it will look on the site (its fonts and its column); the
  settings panel beside it; a bar across the top. The top bar has [[مطالب]] (back to the list), the article's state
  (as in the list: [[پیش‌نویس]] and so on), the save line, and the buttons [[پیش‌نمایش]], [[زمان‌بندی]] and
  [[انتشار]], which are `{{publishing}}`. The foot of the settings panel has the button that takes it back a step
  ([[حذف مطلب]] for a draft), also `{{publishing}}`.
- **Title and summary** are typed straight onto the page: the large line [[عنوان مطلب]] and the line under it, whose
  placeholder is [[خلاصه: یکی دو جمله که روی کارت‌ها و در نتیجه جستجو دیده می‌شود]]. Each is one line: Enter moves on
  (from the title to the summary, from the summary to the text). The summary is what the home page and the news page
  show under the title, so keep it to a sentence or two.
- **Above the title** the page shows what the article is filed under (for example [[اطلاعیه]] · [[تحصیلات تکمیلی]]),
  once a kind is chosen; it follows the settings, it isn't typed.
- **The text** goes below the line under the summary; an empty article shows [[متن مطلب را اینجا بنویسید…]].

### Saving

- **Nothing needs saving.** Everything is saved by itself about a second after he stops typing. The save line in the
  top bar shows [[در حال ذخیره…]] while it saves, then [[ذخیره شد]]. While a photo or file uploads it shows
  [[در حال بارگذاری…]].
- **Saved isn't published.** Visitors see nothing of what he writes until he publishes (`{{publishing}}`). That is
  true of edits to an article already on the site too.
- **If saving fails** (the connection drops), the line shows [[ذخیره نشد]] and a band under the top bar says
  [[آخرین تغییرات ذخیره نشد. دوباره تلاش می‌کنیم.]]; the page keeps trying by itself. Leaving the page then asks
  [[آخرین تغییرات هنوز ذخیره نشده است و با رفتن از این صفحه از بین می‌رود. می‌روید؟]]: stay until it saves.
- **The same article open in two tabs:** once one tab saves, the other stops saving and shows
  [[این مطلب در زبانه دیگری تغییر کرده است. صفحه را دوباره باز کنید.]] with the button [[باز کردن دوباره]]. Work in one
  tab only. (Its text stays on screen, so anything unsaved can be copied before reopening.)

### The settings panel

- [[نوع مطلب]]: the kind, picked from a list ([[انتخاب کنید]] until then): [[خبر]], [[اطلاعیه]], [[دستاورد]],
  [[مرکز رشد]], [[رویداد]], [[مناسبت]]. It decides where the article appears on the site; `{{articles}}` lists where
  each one goes, don't repeat that here.
- [[بخش اطلاعیه‌ها]]: only for a notice, which of the notices panel's tabs it goes under: [[آموزش]],
  [[تحصیلات تکمیلی]], [[دانشجویی]], [[ارتباط با صنعت]], [[آموزش آزاد]]. Other kinds don't ask.
- [[عکس اصلی]]: the cover photo, shown on the article's card on the home page and the news page, and at the top of
  its own page. Optional, except for an [[مناسبت]] (an occasion poster), which needs one. Empty, it is a box
  [[افزودن عکس]] with [[حداکثر ۱۰ مگابایت]] under it; with a photo, it shows the whole photo with [[تعویض]] and
  [[حذف]] under it.
- [[منبع (اختیاری)]]: who the news comes from, such as an office of the university; shown at the end of the article
  as «منبع: …». Optional.

### Writing the text: the toolbar

The toolbar ([[ابزار نوشتن]]) is above the text and stays in reach as the article scrolls. Its buttons, in order
(the first four have only an icon; hovering shows their name):

- [[پررنگ]]: bold, for the selected words.
- [[پیوند]]: a link on the selected words. It opens a small box: type the address in [[نشانی پیوند]] and press
  [[ثبت پیوند]]; [[حذف پیوند]] takes a link off. Allowed addresses: ones starting `https://` or `http://`, an email
  (`mailto:`), a phone number (`tel:`), or a page of this site starting with `/`. Anything else shows
  [[فقط نشانی‌های http و https، ایمیل (mailto)، تلفن (tel) یا مسیر داخل سایت (با / شروع شود).]]
  With nothing selected, the address itself goes in as the link's text.
- [[تیتر]] and [[زیرتیتر]]: turn the line into a heading or a smaller heading. Pressing again turns it back.
- [[فهرست نقطه‌ای]] and [[فهرست شماره‌دار]]: bullet and numbered lists.
- [[جدول]], [[عکس]], [[مجموعه عکس]], [[فایل]]: add a table, photos, a photo set or files, below the line the caret
  is on. Each is explained below.

Text pasted from Word or a web page keeps its words; whatever the toolbar can't make (fonts, colours, sizes) drops
away by itself, so it looks like the rest of the site. Persian and English lines each read in their own
direction by themselves.

### Photos, photo sets, tables and files

Clicking one of these selects it: a blue frame goes round it and a small blue bar opens above it with its tools
([[ابزارهای این بخش]]). Every bar has [[بالا]] and [[پایین]] (move it past the block above or below) and
[[حذف]] (the trash icon). Undo (`Ctrl+Z`) brings back a removed block.

- **A photo** ([[عکس]]): pick one photo or several; each goes in as its own photo, in the order picked. Two photos
  one after the other are shown side by side on the site. JPG, PNG or WebP, up to 10 MB each. A photo can also be
  dragged onto the text, or pasted. Its bar adds a field for a description,
  [[توضیح عکس برای کسی که آن را نمی‌بیند]] (read aloud to visitors who can't see it; a short sentence), and
  [[تعویض]] to put another photo in its place.
- **A photo set** ([[مجموعه عکس]]): several photos shown on the site as one strip that visitors flip through, for an
  event's photos. Pick the photos; the set shows them in a grid with its count ([[تصاویر · ۳]]). In the set:
  [[افزودن عکس]] adds more; on each photo (when the pointer is on it), [[حذف این عکس]] (the ×) takes it out and
  [[جلوتر بردن این عکس]] (the arrow) moves it one place earlier; and while the set is selected each photo has a
  description field, [[توضیح عکس]].
- **A table** ([[جدول]]): goes in with a header row and two rows of three cells, the caret in the first cell. Type in
  the cells; Tab moves to the next one. A cell holds text, bold and links, no headings or lists. With the caret in the table, its bar has
  [[ردیف]] and [[ستون]] (add a row or a column after the caret's), [[حذف ردیف]] and [[حذف ستون]] (the caret's).
  A table keeps its header row, one row under it and one column, so those can't be removed.
- **A file** ([[فایل]]): a file to download, such as a form or a guide. PDF, DOC, DOCX, ZIP or RAR, up to 20 MB.
  Files dragged onto the text go in too. On the site it shows under [[پیوست‌ها]] with its type and size. Its bar has
  [[نام فایل]], the name visitors see (it starts as the file's own name: give it a clear one), and [[تعویض]] for
  another file in its place.
- **While a photo or file uploads**, it holds its place in the text and the save line says [[در حال بارگذاری…]]. If it
  fails, a message says [[بارگذاری نشد. دوباره تلاش کنید.]]. Too large a photo: [[حجم عکس باید کمتر از ۱۰ مگابایت باشد.]];
  a file of another type: [[این فایل پذیرفته نیست. فرمت‌های مجاز: PDF, DOC, DOCX, ZIP, RAR]].

### The English version

- **Optional.** The site has English pages (`/en/…`). An article with no English version shows there in Persian,
  with a short note saying it is only in Persian. Most articles won't need one.
- **The tabs above the toolbar:** [[فارسی]] and [[English]], and beside English how far along it is: [[ندارد]],
  [[ناقص]] or [[کامل]].
- **Starting one:** the English tab shows [[این مطلب نسخه انگلیسی ندارد]] and two buttons: [[نوشتن نسخه انگلیسی]]
  (starts empty) or [[رونوشت از فارسی]] (starts as a copy of the Persian title, summary and text, to translate in
  place: handy when it has tables and photos). Then the English tab is a page like the Persian one, left to right.
- **What it shares:** the kind, section, cover photo and source are the same for both; only the title, summary and
  text are written twice. Photos and files in the text are each version's own.
- **It has to be whole:** once started, it can only be published with an English title, summary and text. To publish
  without it, remove it: [[حذف نسخه انگلیسی]] (on the English tab), which asks [[نسخه انگلیسی حذف شود؟]] and deletes the
  English text.

## Pictures

Use each once, in this order or wherever reads best.

- `writer-page`: the writing page of a notice, the whole window.
  {1} the title, {2} the summary, {3} the toolbar, {4} the settings panel, {5} the save line [[ذخیره شد]].
- `writer-settings`: the same page, for the settings panel.
  {1} [[نوع مطلب]], {2} [[بخش اطلاعیه‌ها]], {3} [[عکس اصلی]] (with a photo, [[تعویض]] and [[حذف]]), {4}
  [[منبع (اختیاری)]].
- `writer-toolbar`: the top of the page down to the toolbar.
  {1} [[پررنگ]], {2} [[پیوند]], {3} [[تیتر]], {4} [[زیرتیتر]], {5} [[فهرست نقطه‌ای]], {6} [[فهرست شماره‌دار]],
  {7} [[جدول]], {8} [[عکس]], {9} [[مجموعه عکس]], {10} [[فایل]].
- `writer-photo`: a photo selected, its bar open above it.
  {1} [[بالا]] (with [[پایین]] beside it), {2} the description field, {3} [[تعویض]], {4} [[حذف]].
- `writer-table`: the caret in a table, its bar open above it.
  {1} [[ردیف]], {2} [[ستون]], {3} [[حذف ردیف]] (greyed out here: the table has only one row under its header),
  {4} [[حذف ستون]].
- `writer-gallery`: a photo set selected.
  {1} [[افزودن عکس]], {2} a photo's description field, {3} [[حذف این عکس]], {4} [[جلوتر بردن این عکس]], {5} the
  set's bar ([[بالا]], [[پایین]], [[حذف]]).
- `writer-file`: a file selected, its bar open above it.
  {1} [[نام فایل]], {2} [[تعویض]].
- `writer-english`: the English tab of an article with no English version.
  {1} the tab [[English]] with [[ندارد]], {2} [[نوشتن نسخه انگلیسی]], {3} [[رونوشت از فارسی]].

## Problems to cover

- [[ذخیره نشد]] in the top bar: the connection; it keeps trying; don't close the page until it says [[ذخیره شد]].
- [[این مطلب در زبانه دیگری تغییر کرده است. صفحه را دوباره باز کنید.]]: the article is open in another tab; as in the
  facts.
- A photo won't upload: too large (over 10 MB, or huge dimensions: [[ابعاد عکس خیلی بزرگ است. عکسی با ابعاد کوچک‌تر انتخاب کنید.]]),
  or not JPG, PNG or WebP ([[فرمت عکس پشتیبانی نمی‌شود. لطفاً عکس را با فرمت JPG یا PNG بارگذاری کنید.]]). Save it again
  smaller or as JPG.
- A link is refused: as in the facts; an address copied without `https://` needs it added.
- The toolbar's buttons are greyed out: a photo, set or file is selected (click in the text), or the caret is in a
  table, where only bold and links work.
- Text pasted from Word lost its look: that is on purpose; headings and lists can be set again with the toolbar.

## Tables and key topics

- What can be uploaded reads best as a table of three columns: what it is ([[عکس]] and [[مجموعه عکس]], [[فایل]]),
  the formats, the largest size.
- The problems section becomes a table, «آنچه می‌بینید» | «چه باید کرد».
- Key topics (`[!key]`), about five: nothing needs saving, and saved isn't published; one article open in one tab only;
  the addresses a link accepts; undo (`Ctrl+Z`) brings back a removed block; an English version, once started, must be
  complete to publish, or removed.

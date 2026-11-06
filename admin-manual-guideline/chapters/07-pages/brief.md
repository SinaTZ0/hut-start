# Brief: chapter `{{pages}}`, department, lab and office pages

Write `chapters/07-pages/content.md`, following `writing-guide.md`. Chapters `{{sign-in}}` to `{{hero}}` are
written; this last chapter is a different tool from the articles: changing the content of the site's department,
lab and office pages on the page itself. Name other chapters only as `{{name}}`.

## The «در این فصل» box

Right under the `#` title, a `> [!features]` box with these lines, from `scope.md`:

- change their content on the page itself: text is typed in place
- other things (photos, links, files, phone numbers, emails) are changed in a small window that opens over the page

## Facts

### Which pages

- Each department's page (8 of them, such as `new.hut.ac.ir/departments/ce`, computer engineering), its labs page
  (the department's address with `/labs` after it), and the office pages (`new.hut.ac.ir/offices/…`, such as the
  library or the international office). He reaches them through the site's menus, like any visitor.
- **Not done here:** a page's name and the short description under it at the top stay as they are: they are what
  search engines and shared links show, so they aren't changed from the page (they show no frame in edit mode). The
  library's catalogue, the phone book and the calendar are separate tools and aren't edited this way either.

### Edit mode

- Signed in as the admin, these pages have a button [[ویرایش صفحه]] fixed at the bottom left corner of the window (on
  a computer only, like the other admin tools). It turns on edit mode; the same button then says [[پایان ویرایش]] and
  turns it off. Visitors never see the button or the frames.
- In edit mode every value that can be changed has a thin blue dashed frame. Everything that edits is blue (cyan);
  the rest is the page as visitors see it.
- In edit mode links don't open when clicked, so a link's text can be clicked to change it.
- Edit mode stays on through a page reload (the address ends in `?edit=1`).
- **No publishing here:** each change goes on the site the moment it is saved. There is no draft and no undo button;
  to undo, type the old value back. (Every change is recorded with its old value, so the site's technical team can
  find a lost text if needed.)

### Text typed in place

- Click a framed text and type: the caret is in the page's own text, same font and size.
- **Saving:** a one-line text (a name, a title, a phone number) saves with Enter or by clicking elsewhere. A text of
  several paragraphs (like the department's introduction) saves by clicking elsewhere; Enter starts a new line. Esc
  puts back what was there, before saving.
- When it is saved, a small blue tick shows for a moment at its corner. If saving fails, a message says
  [[تغییر ذخیره نشد.]]
- A required text can't be left empty: [[این بخش نمی‌تواند خالی باشد.]] A text has a length limit:
  «این متن حداکثر می‌تواند … نویسه باشد.», with that text's limit.
- A phone number: 11 digits, like `08138411526`; otherwise [[شماره تلفن را ۱۱ رقمی وارد کنید، مانند ۰۸۱۳۸۴۱۱۵۲۶.]]
- **A choice from a list** (a person's title [[دکتر]], [[مهندس]] or [[بدون عنوان]]; an academic rank like
  [[استادیار]]; who is head of the department, [[مدیر گروه]]) has a small arrow beside it: click it and pick. Picking
  saves at once.

### Things in a small window

What isn't text on the page opens a small window above it when clicked:

- **A photo** (a person's portrait): the camera button on its corner opens [[عکس]] with [[انتخاب عکس]] (upload a new
  one, which replaces the old) and [[حذف عکس]]. JPG, PNG or WebP.
- **A link, phone or email shown only as an icon** (a staff member's [[صفحهٔ شخصی]], [[گوگل اسکالر]], [[تلفن]],
  [[رایانامه]]): click the icon; the window shows one field, named after it. Type and press Enter (or click elsewhere)
  to save; Esc cancels. A link must start with `https://` or `/`; otherwise
  [[پیوند باید با https:// یا / شروع شود.]] An optional link emptied is taken off the page.
- **A file** (a curriculum chart, a form): click the file's button. The window [[فایل]] has the button's own text
  (such as [[دریافت]]) to change, the allowed types and size ([[PDF, DOC, DOCX، حداکثر ۲۰ مگابایت]]),
  [[انتخاب فایل جدید]] to replace it, and [[حذف فایل]].

### Lists: adding and removing

- **A row of a list with files** (the curriculum section, [[چارت و برنامه درسی]]): its title and its note
  ([[یادداشت]]) are typed in place; the + beside its file adds another file to the row ([[افزودن فایل]]: pick it with
  [[انتخاب فایل]], then [[افزودن]]); the trash removes the whole row, after a question: its title with
  «… حذف شود؟» and [[فایل‌های آن هم برای همیشه پاک می‌شوند. این کار برگشت‌پذیر نیست.]], [[انصراف]] or [[حذف]].
  [[افزودن ردیف]] under a list adds a row: type its title.
- **Lists of short texts** (an office's duties, a lab's equipment): [[افزودن وظیفه]], [[افزودن تجهیزات]] and the like
  add an item: the button becomes a line to type in; leaving it empty adds nothing. Emptying an item's text removes it.
- **Labs** (in the department page's labs section): [[افزودن آزمایشگاه]] becomes a line for the new lab's name; Enter
  adds it. A lab's trash asks «… حذف شود؟» with
  [[توضیحات و تجهیزات آن در صفحهٔ آزمایشگاه‌ها هم حذف می‌شود. این کار برگشت‌پذیر نیست.]] The lab's description and
  equipment are edited on the labs page.

### The English page

The same pages have English versions (`/en/…`). Editing on the English page changes the English text only; the Persian
stays. A text that has no Persian yet has to be written on the Persian page first: [[اول متن فارسی را بنویسید.]]
Adding items to a list of short texts is done on the Persian page. Photos, files, phones and links are shared by both.

## Pictures

Use each once, in this order or wherever reads best.

- `page-enter`: a department's page, signed in, before edit mode. {1} [[ویرایش صفحه]].
- `page-locked`: the top of the same page in edit mode. {1} (dotted) the page's name, which has no frame: it can't be
  changed here; {2} [[پایان ویرایش]].
- `page-editing`: the department's introduction in edit mode, with the head of the department beside it.
  {1} a paragraph of the introduction (text typed in place), {2} a choice, [[دکتر]], {3} the photo's camera button,
  {4} an email address, typed in place.
- `page-popup`: the faculty list in edit mode, a staff member's [[صفحهٔ شخصی]] window open. {1} the icon,
  {2} the window with its field.
- `page-files`: the curriculum section in edit mode. {1} a row's title, {2} its file's button, {3} the + to add a file,
  {4} the trash for the row, {5} [[افزودن ردیف]].
- `page-file-popup`: a file's window open. {1} the button's text, {2} [[انتخاب فایل جدید]], {3} [[حذف فایل]].

## Problems to cover

- No [[ویرایش صفحه]] button: not signed in, the window is too narrow or it is a phone, or the page isn't one of
  these (articles are changed on their writing page, `{{writing}}`).
- The page's name or the line under it has no frame: on purpose, as in the facts.
- [[تغییر ذخیره نشد.]]: the connection; type it again in a moment.
- A message under a text he typed (empty, too long, a phone or a link in the wrong form): as in the facts; fix and save
  again, or Esc to keep the old value.
- He changed something by mistake: type the old value back; there is no undo.
- [[اول متن فارسی را بنویسید.]]: write the Persian on the Persian page first.

## Tables and key topics

- How a typed text saves reads best as a table of two columns: the kind of text (one line, several paragraphs, a
  choice from a list), how it saves (and Esc puts back the old value before saving).
- The problems section becomes a table, «آنچه می‌بینید» | «چه باید کرد».
- Key topics (`[!key]`), about four: each change goes on the site the moment it's saved, with no draft and no undo (the
  warning); a page's name and the line under it aren't changed here; removing a row deletes its files for good (the
  warning); the English page changes only the English text.

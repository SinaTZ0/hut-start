# Brief: chapter `{{form-building}}`, writing a form's questions

Write `chapters/09-form-building/content.md`, following `writing-guide.md`. Chapters `{{sign-in}}` to `{{forms}}` are
written; read `chapters/08-forms/content.md` first, since this chapter carries on from it and should sound the same.
`{{forms}}` covered the list ([[فرم‌ها]]), starting a form and what students see. This chapter is the page a form opens
to: writing its title, introduction and questions. Opening it to answers is `{{form-publishing}}`, reading the answers
`{{form-results}}`. Here, only point to them.

## What the chapter is for

He has started a form (or copied one) and its page is open. He writes what the form asks, chooses the kind of answer
each question takes and its limits, and tries the form the way a student will before publishing it.

## The «در این فصل» box

Right under the `#` title, a `> [!features]` box with these lines, from `scope.md`:

- a form's title and introduction, and an optional English version of each text
- add, move, copy and remove questions
- the kinds of question: choices (one or several, as a list or a drop-down), a 1–5 or 1–10 scale, a number, a short
  answer (plain, email, mobile number, national ID, student number, digits, web address), a long answer, a date, an
  agreement to tick, and a section heading between questions
- whether an answer is required, a help line under a question, and each kind's own limits
- see the form as students will, and try answers against its checks
- nothing needs saving: it's saved as he types; what is missing before it can be published shows in red

## Facts

### The page

- He gets here by clicking a form's title in the list (`{{forms}}`), or straight after [[ساختن فرم]] or [[رونوشت]].
- The bar across the top: [[فرم‌ها]] (back to the list) at the right, the form's title, its state ([[پیش‌نویس]] for a
  form never published), the save line, and at the left [[حذف]] and [[انتشار]]. Deleting and publishing are
  `{{form-publishing}}`.
- Under it, three columns, right to left:
  - the outline, [[پرسش‌ها]]: first [[عنوان و مقدمه]], then every question in order, each with an icon for its kind,
    and [[افزودن پرسش]] at the bottom. A question with no text yet shows [[پرسش بی‌متن]]. Section headings sit further
    out than the questions, so the parts of a long form stand out. The chosen item is shaded; clicking another opens it.
  - the settings of what is chosen in the outline, in the middle.
  - [[پیش‌نمایش]]: the form as students will see it, changing as he types.

### Title and introduction

- [[عنوان و مقدمه]] in the outline opens [[عنوان فرم]] and [[مقدمه]]. The introduction is a few sentences above the
  questions: what the form is for and how long it takes. The page says so under it:
  [[چند جمله بالای پرسش‌ها: این فرم برای چیست و چقدر وقت می‌گیرد.]] The introduction may be left empty; the title
  can't (see "What publishing asks").

### English

- Under every text he writes (title, introduction, a question, a help line, an option, a scale's ends) is a second
  box, [[انگلیسی (اختیاری)]]. Students who open the site in English see the English text where he wrote one, and the
  Persian where he didn't. It's never required.

### Adding a question

1. [[افزودن پرسش]] at the bottom of the outline. A menu opens with the kinds of question, by their names in the
   builder: [[چندگزینه‌ای]], [[طیف]], [[عدد]], [[متن کوتاه]], [[متن بلند]], [[تاریخ]], [[پذیرش]], [[بخش]].
2. Pick one. The new question goes right under the question chosen in the outline (at the end, when
   [[عنوان و مقدمه]] is chosen), and its settings open.
3. Write the question in [[متن پرسش]].

- A new question starts as required, with a choice question's two options empty.
- A question's kind can't be changed once it's added. To change it, add a new question of the right kind, copy the
  text over, and remove the old one.
- A form holds at most 100 questions and a choice question 50 options; past that, [[افزودن پرسش]] or
  [[افزودن گزینه]] stops working.

### What every question has

With a question chosen, the settings column shows, from the top:

- four small buttons in a row, at the column's left: an up arrow ([[بالاتر]]) and a down arrow ([[پایین‌تر]]) move
  the question one place; two overlapping squares ([[رونوشت پرسش]]) add a copy right under it, settings and all; a
  bin ([[حذف پرسش]]) removes it. Removing asks nothing and can't be undone, so check before clicking. On a form that
  already has answers, the answers given to a removed question stay (`{{form-publishing}}`).
- the kind of question, in small coloured letters with its icon (like [[متن کوتاه]]): fixed, as above.
- [[متن پرسش]]: the question itself. For a section it's [[عنوان بخش]]; for an agreement,
  [[متنی که پذیرفته می‌شود]].
- [[راهنما]]: an optional line shown under the question, in smaller letters. The page says
  [[یک خط زیر پرسش، اگر لازم است.]] For a section it's [[توضیح بخش]].
- [[پاسخ لازم است]]: ticked, the student can't send the form without answering it, and the question has a red star;
  unticked, it shows [[(اختیاری)]]. A section and an agreement don't have it.
- then the settings of its kind, below.

### Each kind and its settings

- [[چندگزینه‌ای]] (choices):
  - [[گزینه‌ها]]: [[گزینهٔ ۱]], [[گزینهٔ ۲]], …, each with its own up and down arrows and bin at its left.
    [[افزودن گزینه]] adds one at the end. At least two options, none empty.
  - [[پاسخ]]: [[یک گزینه]] or [[چند گزینه]].
  - With [[یک گزینه]], [[نمایش]]: [[فهرست]] (every option shown, the student clicks one) or [[فهرست کشویی]] (a
    drop-down, showing [[انتخاب کنید]] until opened; good for a long list such as fields of study).
  - With [[چند گزینه]], instead: [[دست‌کم]] and [[حداکثر]], how many options may be ticked. Empty means no limit (the
    box says [[بی‌محدودیت]]); neither can be more than the number of options. The form tells the student, under the
    question, like [[هر چند گزینه که درست است.]] or [[۲ تا ۳ گزینه را انتخاب کنید.]]
- [[طیف]] (a scale): [[بازه]] is [[۱ تا ۵]] or [[۱ تا ۱۰]]; [[معنای ۱]] and [[معنای ۵]] (or [[معنای ۱۰]]) are the
  words under the two ends, like «خیلی کم» and «خیلی زیاد». The student clicks one number.
- [[عدد]]: [[کمینه]] and [[بیشینه]], each optional (empty means no limit), and [[فقط عدد صحیح]] to refuse decimals. The
  form shows the range under the box, like [[عددی از ۰ تا ۸۰.]]
- [[متن کوتاه]] (one line): [[نوع پاسخ]] picks what the answer must be (table below). Only [[متن]] and [[فقط رقم]] also
  have [[کمترین طول]] and [[بیشترین طول]], in letters, each optional; the others have their own length.
- [[متن بلند]] (a paragraph): [[بیشترین طول]], 1000 letters to start with, up to 5000. The student sees, under the box, how
  many letters are written out of the most.
- [[تاریخ]]: [[تاریخ مجاز]] is [[هر تاریخی]], [[تا امروز]] (a birth date, a past exam) or [[از امروز به بعد]]. The
  student types a Persian date, year/month/day like `۱۴۰۵/۰۹/۱۷`, and sees it written out under the box.
- [[پذیرش]] (an agreement): a box to tick beside the text he writes, like «می‌پذیرم که در هر دو جلسهٔ کارگاه شرکت
  کنم.» The form can't be sent without ticking it.
- [[بخش]] (a section): a heading, and an optional line under it, that splits a long form into parts. It asks nothing.
  On the form, sections are numbered ۰۱, ۰۲, ….

### The short answer's kinds ([[نوع پاسخ]])

Students may type Persian or English digits in any of them.

- [[متن]]: any text.
- [[ایمیل]]: an email address.
- [[شماره همراه]]: an Iranian mobile number, like ۰۹۱۲۱۲۳۴۵۶۷.
- [[کد ملی]]: a national ID: 10 digits, and its last digit is checked against the others, so a mistyped one is
  refused.
- [[شماره دانشجویی]]: digits only, 3 to 30 of them.
- [[فقط رقم]]: digits only.
- [[نشانی وب]]: a web address, like `hut.ac.ir`.

### Trying the form

- [[پیش‌نمایش]] is the form as students get it. He can fill it in, then press [[آزمودن بررسی پاسخ‌ها]] at its bottom:
  every answer is checked as it will be when a student sends it. A wrong or missing answer gets the red message the
  student would see under its question; when all pass, [[این پاسخ‌ها پذیرفته می‌شوند.]] shows in green.
- Nothing filled in the preview is sent or saved, and it doesn't count as an answer.
- Use it after setting a format or a limit: type an answer that should pass and one that shouldn't.

### Saving

- There's no save button. Everything he types is saved within a moment: the line at the top says [[در حال ذخیره…]],
  then [[ذخیره شد]]. Leaving the page saves too.
- Saving isn't publishing. Students see nothing of a [[پیش‌نویس]]; it reaches them when it's published
  (`{{form-publishing}}`). On a form already open, the changes stay unseen by students until he publishes them again;
  the list shows [[تغییرهای منتشرنشده]] meanwhile (`{{forms}}`).
- If the connection drops, the line says [[ذخیره نشد. دوباره تلاش می‌شود؛ چیزی که نوشته‌اید سر جایش است.]] in orange,
  and it tries again by itself. Going to another page of the site then asks
  [[آخرین تغییرها ذخیره نشده‌اند. صفحه را ترک می‌کنید؟]]; closing the tab, the browser asks first in its own words.
- If the same form is open in another tab or on another computer and changed there, the line says, in red,
  [[این فرم در زبانهٔ دیگری تغییر کرده است. صفحه را دوباره بارگذاری کنید.]] From then on nothing in this tab is saved:
  reload the page (F5) and type again what was lost. Keep a form open in one place only.

### What publishing asks

- While he writes, nothing is red: a question just added would otherwise start red.
- Pressing [[انتشار]] on a form that isn't ready doesn't publish it. Instead:
  - beside the button, in red, how many things are left, like [[۱ مورد پیش از انتشار مانده است]];
  - in the outline, a red dot beside every item that needs work;
  - under each field that needs work, a red message;
  - the first item that needs work opens by itself.
- The red follows as he fixes things: each message goes when its field is right, and once the count is gone,
  [[انتشار]] opens its window (`{{form-publishing}}`).
- What it asks for:
  - a title ([[عنوان فرم]] empty): [[این را خالی نگذارید.]]
  - at least one question that isn't a section: [[فرم دست‌کم یک پرسش لازم دارد.]], under the outline.
  - every question's text, and every option's: [[این را خالی نگذارید.]]
  - a choice question with fewer than two options: [[دست‌کم دو گزینه بنویسید.]]
  - a minimum above its maximum (a number, a length, a count of options): [[کمینه از بیشینه بیشتر است.]]
  - a count of options to tick ([[دست‌کم]], [[حداکثر]]) above the number of options:
    [[این عدد از شمار گزینه‌ها بیشتر است.]]

## Pictures

Use each once, in this order or wherever reads best. A caption is a few words naming the picture, with no `{n}` in it;
the numbers are explained in the text. A `{n}` always means the number on the nearest picture. All are the builder of
the draft «ثبت‌نام کارگاه آشنایی با هوش مصنوعی», a workshop sign-up form, and its third option of the first choice
question is empty on purpose.

- `builder`: the whole page, [[عنوان و مقدمه]] chosen.
  {1} the outline, {2} the settings of the chosen item, {3} the preview, {4} the save line [[ذخیره شد]],
  {5} [[انتشار]].
- `builder-add`: the menu of [[افزودن پرسش]] open.
  {1} [[افزودن پرسش]], {2} the menu of kinds.
- `builder-question`: the question «شماره دانشجویی» chosen, a short answer.
  {1} the question chosen in the outline, {2} the four buttons (move up, move down, copy, remove), {3} [[متن پرسش]]
  with its English box, {4} [[راهنما]] with its English box, {5} [[پاسخ لازم است]], {6} [[نوع پاسخ]].
- `builder-formats`: the same question, the [[نوع پاسخ]] list open, [[شماره دانشجویی]] ticked.
  {1} the list of kinds of short answer.
- `builder-choice`: the choice question «در کدام روز می‌توانید شرکت کنید؟», scrolled to its options.
  {1} the first option's arrows and bin, {2} [[افزودن گزینه]], {3} [[پاسخ]], {4} [[نمایش]].
- `builder-check`: the preview after [[آزمودن بررسی پاسخ‌ها]], with a student number «۱۲» and an email «ali.ahmadi@»
  typed in it.
  {1} the student number's message [[شماره دانشجویی فقط عدد است، از ۳ تا ۳۰ رقم.]], {2} the email's message
  [[نشانی ایمیل درست نیست.]]
- `builder-problems`: after pressing [[انتشار]] on this form, the empty third option in view.
  {1} [[۱ مورد پیش از انتشار مانده است]], {2} the red dot beside the question in the outline, {3} [[گزینهٔ ۳]] in red,
  with [[این را خالی نگذارید.]]

## Tables and key topics

- The kinds of question read best as a table: the kind's name (as in the menu), what the student does, its own
  settings. Eight rows.
- The short answer's kinds ([[نوع پاسخ]]): a table, the kind and what it accepts.
- What publishing asks: a table, what's missing and the red message.
- Key topics (`[!key]`), about five: there's no save button and saving isn't publishing; a question's kind can't be
  changed; the kinds-of-question table; trying answers in the preview; what [[انتشار]] shows when the form isn't
  ready.

## Problems to cover

- The save line says [[ذخیره نشد. دوباره تلاش می‌شود؛ چیزی که نوشته‌اید سر جایش است.]]: the connection dropped; it
  tries again. Don't close the page until it says [[ذخیره شد]].
- The save line says [[این فرم در زبانهٔ دیگری تغییر کرده است. صفحه را دوباره بارگذاری کنید.]]: reload the page and
  type again what was lost.
- [[انتشار]] opens nothing and a red count appears beside it: fix the items with a red dot.
- He picked the wrong kind of question: add one of the right kind, copy the text, remove the wrong one.
- [[افزودن پرسش]] or [[افزودن گزینه]] doesn't work: the form has 100 questions, or the question 50 options.
- A student says a right answer is refused: open the question, check its [[نوع پاسخ]] and limits, and try that answer
  in the preview.

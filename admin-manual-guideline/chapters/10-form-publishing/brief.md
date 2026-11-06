# Brief: chapter `{{form-publishing}}`, opening and closing a form

Write `chapters/10-form-publishing/content.md`, following `writing-guide.md`. Chapters `{{sign-in}}` to
`{{form-building}}` are written; read `chapters/08-forms/content.md` and `chapters/09-form-building/content.md` first,
since this chapter carries on from them and should sound the same. `{{form-building}}` ended with a form ready to
publish. This chapter is everything from [[انتشار]] on: when it opens and closes, sharing it, changing it while it's
open, closing, reopening and deleting it. Reading the answers is `{{form-results}}`; only point to it.

## What the chapter is for

His form is written. He puts it on the site for a set time, sends its address to students, and later moves its end,
closes it, opens it again for another round, fixes a question while it's open, or deletes it.

## The «در این فصل» box

Right under the `#` title, a `> [!features]` box with these lines, from `scope.md`:

- publish a form: when it opens (now or later) and when it closes (always set)
- share its address
- change when it closes, close it now, open it again with a new date
- change an open form: the changes reach students only when published again; answers already given stay with the
  questions they answered
- delete a form; its address is never given to another form

## Facts

### Publishing

1. On the form's page (the builder, `{{form-building}}`), press [[انتشار]] at the left of the top bar. If something is
   still missing, the window doesn't open and the missing items show in red (`{{form-building}}`).
2. The window [[انتشار]] opens. Its first line: [[از زمان باز شدن، هر کس نشانی را داشته باشد می‌تواند پاسخ دهد؛ در زمان بسته شدن، پاسخ تازه پذیرفته نمی‌شود.]]
3. Under [[باز می‌شود]], pick [[همین حالا]] (the default) or [[در زمانی دیگر]].
4. Under [[بسته می‌شود]], pick when it closes: [[یک هفته بعد]], [[دو هفته بعد]] (the default), [[یک ماه بعد]],
   [[سه ماه بعد]] or [[زمانی دیگر]].
5. Check the line under the choices, like [[بسته می‌شود: ۲۹ آبان ۱۴۰۵، ساعت ۲۳:۵۹]]: the exact day and time it will
   close.
6. Press [[انتشار]] at the bottom of the window. [[انصراف]] closes the window and publishes nothing.

- Every form has a closing time; there's no "open with no end". A form for a whole term gets [[سه ماه بعد]] or a date
  of his own, and can be moved later.
- The choices from [[یک هفته بعد]] to [[سه ماه بعد]] count from the day it opens, and always end that day at 23:59.
  So [[دو هفته بعد]] on a form opening on 15 Aban closes on 29 Aban at 23:59, whatever the minute he pressed.
- All times are Iran time; the picker says so ([[به وقت ایران]]).
- Publishing first saves what was typed last, so what goes on the site is exactly what's on the page.

### Picking a day and time

[[در زمانی دیگر]] under [[باز می‌شود]], or [[زمانی دیگر]] under [[بسته می‌شود]], opens a picker:

- a month of the Persian calendar, with arrows to the next and previous month. Today has a ring; the chosen day is
  filled in. Days before today can't be picked.
- under it, [[ساعت]], [[به وقت ایران]], and two boxes: the hour (0–23) and the minute (0–59), hour on the left as on
  a clock. A new opening time starts at tomorrow 23:59: set the hour he really wants, like 08:00.
- The closing line under [[بسته می‌شود]] follows what he picks, so it's always the date the form will close.

### After publishing

The window closes and the page stays the builder, with these changes:

- the state beside the title: [[باز]], or [[در انتظار باز شدن]] when it opens later (the states: `{{forms}}`).
- a line under the top bar: the form's address, like `/form/term-survey-1405`, and
  [[باز از ۶ آبان ۱۴۰۵، ساعت ۱۰:۰۰ تا ۲۷ آبان ۱۴۰۵، ساعت ۲۳:۵۹]].
- new buttons in the top bar, from the right: [[نتیجه‌ها]], [[دیدن صفحه]], [[زمان بسته شدن]], [[بستن]], [[حذف]], and
  [[انتشار]] has become [[انتشار تغییرها]].
- Before it opens, students who open the address see [[این فرم هنوز باز نشده است]] and when it opens; after it
  closes, [[این فرم بسته شده است]] (`{{forms}}`).

### Sharing the address

- The full address is the site's address followed by the line's `/form/...`. The form appears nowhere on the site by
  itself (`{{forms}}`): he sends the address to students.
- [[دیدن صفحه]] opens the form's page in a new tab, as students see it. Copy the address from the browser's address
  bar there and paste it into the message to students. Doing it this way also checks the address works.
- A form that opens later can be shared at once: until it opens, the address shows when it will.

### The buttons of a published form

- [[نتیجه‌ها]]: the answers, as charts, one by one and as a file (`{{form-results}}`).
- [[دیدن صفحه]]: the form's page in a new tab.
- [[زمان بسته شدن]]: a later (or earlier) closing time. On a closed form this button is [[باز کردن دوباره]].
- [[بستن]]: closes it now. Not shown on a closed form.
- [[حذف]]: deletes it (see "Deleting").
- [[انتشار تغییرها]]: puts changes to the questions on the site (see "Changing an open form"). Greyed out until
  something has changed since the last publish.

### Changing when it closes

1. [[زمان بسته شدن]] in the top bar.
2. The window says when it closes now, like [[اکنون ۲۷ آبان ۱۴۰۵، ساعت ۲۳:۵۹ بسته می‌شود.]]
3. Pick the new end, with the same choices as when publishing. Here [[یک هفته بعد]] and the others count from today
   (from its opening day, for a form that hasn't opened yet). The line under them says the exact new time.
4. [[تغییر زمان]].

- This changes only the date. It works even while the questions are half changed, and nothing about the questions
  goes on the site.
- The new end must be in the future.

### Closing it now

1. [[بستن]] in the top bar.
2. The window asks [[فرم همین حالا بسته شود؟]] and says
   [[از این لحظه پاسخ تازه پذیرفته نمی‌شود. با زمان تازه‌ای می‌توانید آن را دوباره باز کنید.]]
3. The red [[بستن]] in the window closes it. [[انصراف]] leaves it open.

- The state becomes [[بسته]], and its end in the list is now. Answers already sent stay.
- A form waiting to open closes without ever opening.
- A student who has the form open and presses [[ارسال پاسخ‌ها]] after this sees
  [[این فرم بسته شده است و پاسخ تازه نمی‌پذیرد.]]; the time is checked when the answer is sent, so nothing slips in
  late.

### Opening it again

For the same survey a second time, with the same address and its old answers kept (for a new term with a separate
form and answers, a copy is better: [[رونوشت]], `{{forms}}`).

1. On the closed form, [[باز کردن دوباره]] in the top bar.
2. The window says when it closed, like [[۱۱ مهر ۱۴۰۵، ساعت ۲۳:۵۹ بسته شد. با زمان تازه‌ای دوباره باز می‌شود.]]
3. Pick the new end; the choices count from today.
4. [[باز کردن دوباره]] at the bottom of the window. The form is [[باز]] again at once, and new answers join the old
   ones.

### Changing an open form

- The builder works as before (`{{form-building}}`): what he types is saved by itself. But students go on seeing the
  form as last published.
- As soon as something differs, [[تغییرهای منتشرنشده]] shows in orange on the line under the top bar, and in the list
  under the state (`{{forms}}`).

1. When the changes are done, press [[انتشار تغییرها]]. Like [[انتشار]], it first shows anything missing in red.
2. The window [[انتشار تغییرها]] says
   [[بازدیدکنندگان از این پس فرم تازه را می‌بینند. پاسخ‌های گذشته کنار همان پرسش‌هایی که پاسخ داده‌اند می‌مانند.]]
3. It asks for the dates again, filled in as they are: for an open form, [[همین حالا]] under [[باز می‌شود]] (it stays
   open), and under [[بسته می‌شود]] [[زمانی دیگر]] with its present end picked in the calendar. Leave them, or change
   them now.
4. [[انتشار تغییرها]] at the bottom of the window. The orange note goes.

- With [[همین حالا]], its start in the list becomes the moment of this publish. Its answers aren't touched.
- Answers already given stay with the questions they answered: a removed question's answers stay in the results
  (`{{form-results}}`).
- Once answers have come in, don't change what a question asks (a different question in the same place): its old
  answers would sit under the new words. Add a new question instead, and remove the old one if needed. Fixing a typo
  or adding an option is fine.
- A student who opened the form before the change and sends it after sees
  [[این فرم همین حالا تغییر کرد. صفحه را دوباره بارگذاری کنید تا پرسش‌های تازه را ببینید.]] when a new required
  question is missing from the answers. So publish big changes when few are filling it in, like late at night.
- Only [[زمان بسته شدن]] changes the end without the questions; to change only the end, use it, not
  [[انتشار تغییرها]].

### Deleting

1. [[حذف]] in the top bar (it's there on a draft too).
2. The window asks [[این فرم حذف شود؟]], with a line that depends on the form.
3. The red [[حذف]] in the window deletes it, and the list ([[فرم‌ها]]) opens. [[انصراف]] keeps it.

- A draft never published: [[این فرم هرگز منتشر نشده است؛ برای همیشه پاک می‌شود و نشانی‌اش آزاد می‌شود.]] Its
  address can be used again, the way to fix a mistyped address (`{{forms}}`).
- A published form: [[از فهرست بیرون می‌رود، اما پاسخ‌هایش می‌مانند و نشانی‌اش از این پس می‌گوید فرم بسته شده است.]]
  Its address is never given to another form, so an old link never leads to a different form.
- There's no undo, and a deleted form isn't in the list any more, so neither it nor its answers can be opened from
  there. Download its answers first (`{{form-results}}`) if they may be needed. To stop answers but keep the form,
  use [[بستن]].

## Pictures

Use each once, in this order or wherever reads best. A caption is a few words naming the picture, with no `{n}` in it;
the numbers are explained in the text. A `{n}` always means the number on the nearest picture.

- `publish`: the window [[انتشار]] of the draft «نظرسنجی خدمات کتابخانهٔ مرکزی».
  {1} [[باز می‌شود]], [[همین حالا]] picked; {2} the choices of [[بسته می‌شود]], [[دو هفته بعد]] picked; {3} the line
  [[بسته می‌شود: ۲۹ آبان ۱۴۰۵، ساعت ۲۳:۵۹]]; {4} [[انتشار]].
- `publish-later`: the same window with [[در زمانی دیگر]] picked.
  {1} the month, today (15) ringed and tomorrow (16) picked; {2} [[ساعت]], [[به وقت ایران]], and the hour and minute
  boxes, at 23:59.
- `published`: the right half of the top bar of the open form «نظرسنجی پایان ترم پاییز ۱۴۰۵», state [[باز]], and the
  line under it.
  {1} the address `/form/term-survey-1405`, followed by the open and close times; {2} [[تغییرهای منتشرنشده]].
- `published-actions`: the buttons at the left of the same top bar.
  {1} [[نتیجه‌ها]], {2} [[دیدن صفحه]], {3} [[زمان بسته شدن]], {4} [[بستن]], {5} [[حذف]], {6} [[انتشار تغییرها]].
- `publish-changes`: the window [[انتشار تغییرها]] of the same form.
  {1} [[باز می‌شود]] with [[همین حالا]] picked; {2} [[بسته می‌شود]] with [[زمانی دیگر]] picked, its present end
  (27 Aban, 23:59) in the calendar under it.
- `move-close`: the window [[زمان بسته شدن]] of the same form.
  {1} [[اکنون ۲۷ آبان ۱۴۰۵، ساعت ۲۳:۵۹ بسته می‌شود.]]; {2} the choices; {3} [[تغییر زمان]].
- `reopen`: the window [[باز کردن دوباره]] of the closed form «نظرسنجی هفتهٔ پژوهش».
  {1} [[۱۱ مهر ۱۴۰۵، ساعت ۲۳:۵۹ بسته شد. با زمان تازه‌ای دوباره باز می‌شود.]]; {2} [[باز کردن دوباره]].
- `delete`: the window [[این فرم حذف شود؟]] of the open form, with the published form's line.
  {1} the red [[حذف]].

## Tables and key topics

- The buttons of a published form (`published-actions`): a table, the button and what it does. Six rows, in the
  picture's order, with its numbers.
- Deleting: a table, a draft and a published form side by side: what happens to the form, its answers, its address.
- Key topics (`[!key]`), about five: every form has a closing time; the choices count from the opening day and end at
  23:59; changes reach students only with [[انتشار تغییرها]]; opening a closed form again; the deleting table.

## Problems to cover

- Under [[بسته می‌شود]], in red: [[زمان بسته شدن باید در آینده باشد.]]: the time picked under [[زمانی دیگر]] has
  passed; pick a later one.
- In red: [[زمان بسته شدن باید پس از زمان باز شدن باشد.]]: the end is before the chosen opening; move one of them.
- In the window: [[فرم هنوز کامل نیست؛ موردهای قرمز را ببینید.]]: close the window and fix the items with a red dot
  (`{{form-building}}`).
- In the window: [[انجام نشد. کمی بعد دوباره تلاش کنید.]]: the connection dropped; try again in a moment.
- [[انتشار تغییرها]] is greyed out: nothing has changed since the last publish. To change only the end, use
  [[زمان بسته شدن]].
- Students still see the old questions: [[تغییرهای منتشرنشده]] is showing; press [[انتشار تغییرها]].
- The form closed but more answers are needed: [[باز کردن دوباره]].
- A form deleted by mistake: it can't be brought back. Make it again with [[فرم تازه]]; a published one needs a new
  address, since its old one stays taken.

# Brief: chapter `{{forms}}`, forms and surveys

Write `chapters/08-forms/content.md`, following `writing-guide.md`. Chapters `{{sign-in}}` to `{{pages}}` are written.
This chapter opens the part of the manual about forms: it says what a form is, covers the page titled [[فرم‌ها]] (the
list), starting a form and copying one, and shows what students see. The three chapters after it are about forms too:
writing a form's questions is `{{form-building}}`, opening and closing it is `{{form-publishing}}`, and reading its
answers is `{{form-results}}`. Here, only point to them.

## What the chapter is for

The university asks students things: an end-of-term survey, a survey about the dining hall, sign-ups for a workshop.
He builds such a form on the site himself, sends its address to students, and reads the answers. Most of his forms
will be surveys that run again every term, which is why copying a form matters.

## The «در این فصل» box

Right under the `#` title, a `> [!features]` box with these lines, from `scope.md`:

- see every form he has built, where each one stands (draft, waiting to open, open, closed), its dates and how many
  answers it has
- start a new form, with its own address on the site
- copy a form, for the same survey next term
- what students see on a form's page, and the tracking code they get after sending
- write a form's questions `{{form-building}}`
- open it to answers for a set time, close it, change it while it's open `{{form-publishing}}`
- see its answers, as charts and one by one, and download them `{{form-results}}`

## Facts

### What a form is

- A form is a page on the site with questions, at its own address: the site's address followed by `/form/` and the
  form's own part, like `/form/term-survey-1405`. He chooses that last part when he starts the form. Don't write the
  site's domain (it will change when the new site replaces the old one): only `/form/…`.
- A form isn't linked from any page of the site and search engines don't list it: students reach it only through the
  address he sends them (a message group, an email, a notice on the site).
- Anyone who has the address can answer. There's no sign-in, so the same person can send answers more than once.
- Every form is open for a set time: it opens at a time he chooses and always closes at a time he chooses
  (`{{form-publishing}}`). Before and after that time, the page says so instead of showing the questions.
- Only admin accounts see the answers. The form page tells students so.

### Getting there

- Account menu (the person button [[حساب کاربری]] in the site's header, as in `{{sign-in}}`) → [[فرم‌ها و نظرسنجی‌ها]].
  Like the other admin tools, it shows only on a computer.

### The list

- The page is titled [[فرم‌ها]]. Every form he has built is in it, the newest one (by when it was started) at the top.
  Deleted forms aren't in it (deleting is `{{form-publishing}}`).
- When there's no form yet, the list is replaced by [[هنوز فرمی ساخته نشده است]].
- Columns: [[فرم]], [[وضعیت]], [[زمان]], [[پاسخ‌ها]], and a [[رونوشت]] button on each row.
  - [[فرم]]: the form's title, and its address under it. One with no title yet shows [[فرم بی‌عنوان]]. Clicking the
    title opens the form's page in the admin tools, where its questions are written (`{{form-building}}`).
  - [[وضعیت]], one of four:
    - [[پیش‌نویس]]: never published. Students can't see it; its address says the form wasn't found.
    - [[در انتظار باز شدن]]: published, but its opening time hasn't come yet.
    - [[باز]]: taking answers now.
    - [[بسته]]: its closing time has passed; it takes no new answers.
    - Under the state, in orange, [[تغییرهای منتشرنشده]]: he has changed the form since publishing it, and students
      still see the earlier one until he publishes again (`{{form-publishing}}`).
  - [[زمان]]: from when to when it is open, like [[۶ آبان ۱۴۰۵ تا ۲۷ آبان ۱۴۰۵]]. Empty for a draft.
  - [[پاسخ‌ها]]: how many answers it has. Clicking the number opens its results (`{{form-results}}`).

### Starting a form

1. The button [[فرم تازه]] (top of the page). A small window opens, titled [[فرم تازه]].
2. He writes the form's address in [[نشانی]]: only small Latin letters, digits and `-`, with the year in it, like
   `library-survey-1405`. The year keeps next term's copy apart from this one.
3. [[ساختن فرم]]. The form is made, empty, as a [[پیش‌نویس]], and its page opens to write the questions
   (`{{form-building}}`). [[انصراف]] closes the window without making anything.

- **The address never changes.** Once the form has been published, its address is never given to another form, even
  after the form is deleted: an old link must never lead to a different form. So choose it with care. The one
  exception: a draft that was never published frees its address when it's deleted (`{{form-publishing}}`).
- If the address is taken by another form, a red message under the field says
  [[این نشانی را فرم دیگری گرفته است. نشانی هیچ فرمی دوباره به کار نمی‌رود.]]: write a different one.
- If the address isn't in the right form (capital letters, Persian letters, spaces), a message under the field says
  what's wrong.

### Copying a form

- For the same survey next term, he copies the old form instead of writing it again: [[رونوشت]] on its row.
- The window, titled [[رونوشت این فرم]], asks for the copy's address, like a new form. It suggests the old address with
  this year's number in place of the old one's (`research-week-1404` → `research-week-1405`). When the old form is from
  this same year, the suggestion is the old address itself, which is taken: change it, for example by adding `-2`.
- [[رونوشت]] in the window makes the copy and opens it. The copy has the same title, introduction and questions,
  no answers, and is a [[پیش‌نویس]]: it must be published with new dates (`{{form-publishing}}`). The old form and its
  answers stay as they were.

### What students see

- The form's page has the site's header and footer. At the top, its title and introduction; then the questions, in a
  white box. The dark column beside it shows the three steps for the student (answer, send, keep the tracking code)
  and that only the university's staff see the answers.
- Above the questions, a line says until when the form is open, like
  [[این فرم تا ۲۷ آبان ۱۴۰۵، ساعت ۲۳:۵۹ باز است.]]
- A question that must be answered has a red star; the others say [[(اختیاری)]]. When the student presses send, a
  missing or wrong answer gets a short red message under its question, and nothing is sent until it's fixed. The
  checks are the ones he sets in `{{form-building}}`.
- At the bottom: [[من ربات نیستم]], a security check that runs by itself once the student starts filling in the form,
  then the button [[ارسال پاسخ‌ها]].
- After sending, the page shows [[پاسخ‌های شما ثبت شد]] and a [[کد پیگیری]], like `HUT-F05K4Q9M2X7`, with a
  [[کپی کد]] button. The same code is shown beside the answer in the results (`{{form-results}}`), so a student who
  asks about their answer can be found by it.
- Before the form opens, its page shows [[این فرم هنوز باز نشده است]] and from when it can be answered. After it
  closes, [[این فرم بسته شده است]] and since when. A published form that was deleted also shows as closed. A draft
  that was deleted was never shown, so its address shows [[این فرم پیدا نشد]], like an address no form ever had.

## Pictures

Use each once, in this order or wherever reads best. A caption is a few words naming the picture, with no `{n}` in
it; the numbers are explained in the text. A `{n}` always means the number on the nearest picture: in the steps of
starting a form and of copying one, which follow their window's picture, name the list's buttons ([[فرم تازه]],
[[رونوشت]]) without the list picture's numbers, or the reader looks for them on the window.

- `forms-menu`: the home page with the account menu open.
  {1} the account button, {2} [[فرم‌ها و نظرسنجی‌ها]].
- `forms-list`: the forms page with four forms, one in each state.
  {1} [[فرم تازه]], {2} a form's title and address (click to open it), {3} the column header [[وضعیت]], {4} the column
  header [[زمان]], {5} the open form's answer count (click for its results), {6} the closed form's [[رونوشت]].
- `forms-new`: the [[فرم تازه]] window, an address written in it.
  {1} the field [[نشانی]], {2} [[ساختن فرم]].
- `forms-duplicate`: the [[رونوشت این فرم]] window for the closed survey, its suggested address in the field.
  {1} the field [[نشانی]], {2} the button [[رونوشت]].
- `form-page`: the open survey's page as students see it, the top of it.
  {1} the form's title, {2} the line saying until when it's open, {3} the first question, with its red star and the
  help line under it.
- `form-page-send`: the bottom of the same page.
  {1} [[ارسال پاسخ‌ها]] (the security check [[من ربات نیستم]] is just above it).
- `form-closed`: a closed form's page.
  {1} [[این فرم بسته شده است]] and the line under it saying since when.

## Tables and key topics

- The four states of a form ([[وضعیت]]) read best as a table: the state's label, what it means.
- Key topics (`[!key]`), about four: the address never changes and is never reused (the warning), the four states,
  copying a form for next term (its steps), the tracking code a student gets.

## Problems to cover

- A student says the link shows [[این فرم پیدا نشد]]: the address is mistyped, or the form was never published (it's
  still a [[پیش‌نویس]]).
- A student says the form is closed but it should still be open: check its closing time in [[زمان]]; it can be set to a
  later time, and the form opens again (`{{form-publishing}}`).
- He made a form with the wrong address: the address can't be changed. If it was never published, delete it (its
  address is freed, `{{form-publishing}}`) and start again; if it was, copy it to a new address.
- He changed questions but students still see the old ones: the row shows [[تغییرهای منتشرنشده]]; publish again
  (`{{form-publishing}}`).

# Brief: chapter 1, signing in and reaching the admin tools

Write `chapters/01-sign-in/content.md`, following `writing-guide.md`. This is the first chapter; it also needs the
manual's intro and labels (end of this brief).

## What the chapter is for

How he signs in to the website as its admin, how he gets from there to his tools, what to do when signing in fails,
and how he signs out. The tools themselves (writing articles, the home page slides) come in later chapters (what an article is: `{{articles}}`); here,
only say that they exist and where their buttons are.

## The «در این فصل» box

Right under the `#` title, a `> [!features]` box (see the guide) with these lines, from `scope.md`:

- sign in to the admin account, and sign out
- reach the admin tools from the site's account menu
- the admin tools work on a computer only, not on a phone

## Facts

- The website is at `new.hut.ac.ir`. Its admin tools start at `new.hut.ac.ir/admin/articles`.
- His account: the site's manager gives him an email address and a password for the admin account. He does not
  make an account himself. The sign-in page also has a [[ثبت‌نام]] (sign up) tab: anyone can make an ordinary account
  there, but an ordinary account has **no** admin tools. He must not use it for himself.
- **Two ways in, same result.** Either type `new.hut.ac.ir/admin/articles` in the address bar, or press the round
  person-icon button in the site's header (its name is [[ورود]], next to [[English]]). Both open the sign-in page if
  he isn't signed in, and after signing in both land on the articles page, titled [[مطالب]]. If he is already signed
  in, the address opens [[مطالب]] directly.
- The sign-in page: two tabs, [[ورود]] (sign in, selected already) and [[ثبت‌نام]]. Under them two fields,
  [[ایمیل]] and [[رمز عبور]], and a button [[ورود]].
- When the email or password is wrong, a red message appears above the fields: [[ایمیل یا رمز عبور درست نیست.]].
  The usual cause is the keyboard left on Persian. The site never says which of the two was wrong; that's on
  purpose.
- Too many attempts: after about 10 sign-in attempts in one minute from the same place, the site refuses for a short
  while with the message [[تعداد درخواست‌ها زیاد بود. کمی صبر کنید و دوباره امتحان کنید.]]. Waiting one minute is
  enough. Several people on the same network (for example the internet cafe) count as the same place.
- If he has forgotten the password, he asks the site's manager for a new one. The site has no "forgot password" link.
- The account menu: once signed in, the same person-icon button in the header opens a menu: the account's name and
  email, then [[نوشتن مطلب]] (the articles page, `{{list}}`), [[اسلایدهای صفحه اصلی]] (the slides at the top of the
  home page, `{{hero}}`) and [[خروج]] (sign out). The admin pages have no site header: their link
  [[بازگشت به سایت]] goes back to the site, where the menu is.
- The admin tools work only on a computer. On a phone, or in a browser window narrower than a tablet, the admin pages
  show only this message: [[این صفحه برای رایانه ساخته شده است. لطفاً آن را روی رایانه باز کنید.]], and the account
  menu doesn't show [[نوشتن مطلب]] and [[اسلایدهای صفحه اصلی]]. On a computer, the same happens in a very narrow
  browser window.
- Staying signed in: the browser stays signed in for about a week, even after closing it. So on a shared computer,
  for example in the internet cafe, he must **always** sign out with [[خروج]] when he's done. Signing out sends him
  back to the site as a visitor.

## Pictures

Use each once, in this order or wherever reads best.

- `header-sign-in`: the top of the site's home page (the header), signed out.
  {1} the person-icon button [[ورود]].
- `sign-in-form`: the sign-in page.
  {1} the [[ورود]] tab (already selected), {2} the [[ایمیل]] field, {3} the [[رمز عبور]] field, {4} the [[ورود]]
  button, {5} (dotted box) the [[ثبت‌نام]] tab, which he must not use.
- `sign-in-wrong`: the sign-in page after a wrong password.
  {1} the red message [[ایمیل یا رمز عبور درست نیست.]].
- `admin-articles`: the top of the articles page, right after signing in. {1} the page title [[مطالب]]: seeing it
  means he's in. (The page also shows the buttons [[مطلب تازه]], explained in `{{list}}`, and [[اسلایدهای صفحه اصلی]],
  explained in `{{hero}}`.)
- `account-menu`: the account menu, open. {1} the person-icon button, {2} [[نوشتن مطلب]], {3}
  [[اسلایدهای صفحه اصلی]], {4} [[خروج]].
- `phone-computer-only`: an admin page opened on a phone, showing only the "made for a computer" message. No numbers.

## Also write, for the whole manual

1. `intro.md`: the manual's front page text, in the same format. Keep it short, as the guide says. One `# ` title (the manual's name, for example
   «راهنمای مدیریت وب‌سایت دانشگاه صنعتی همدان»), then two or three short paragraphs: who it is for, what it covers
   (signing in; writing and publishing news, notices, achievements and events; the home page's slides; more chapters
   to come), and how to read it (each chapter is one task, read in order the first time; the orange numbers on the
   pictures match the numbers in the text). No list of chapters: the build adds the table of contents.
2. `labels.json`: the few fixed words the pages use, as JSON with these keys and Persian values:
   `manualTitle` (the manual's name, short enough for a page header), `contents` (heading of the table of contents),
   `prev` (link to the previous chapter), `next` (link to the next chapter), `figure` (the word before a figure's
   number, like «شکل»), `note` (title of a tip box), `warn` (title of a warning box), and three names screen readers
   say for the pages' buttons: `sidebar` (the button that shows, folds or hides the table of contents beside the
   page), `theme` (the button that switches between day and night mode), `sections` (the button beside a chapter in
   that table that shows or hides its sections).

## Tables and key topics

`intro.md` and `labels.json` are done: don't change them.

- The problems section becomes a table, «آنچه می‌بینید» | «چه باید کرد»: wrong email or password, too many attempts,
  a forgotten password, the admin tools missing (phone or narrow window), and any other problem the chapter already has.
- Key topics (`[!key]`), about four: the address of the admin tools and the two ways in; the admin account comes from
  the site's manager, never from [[ثبت‌نام]] (the warning); the tools work on a computer only; always signing out on a
  shared computer (the warning).

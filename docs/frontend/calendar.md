# Academic Calendar

How the admin keeps the academic calendar up to date at `/admin/calendar`: each semester's name, term number, entry
years and official link, its dates and its rules. The site shows one of them, the current semester, on `/calendar`, on
the home page (the hero's notice and the semester's track), on `/education` (the next dates) and in `/calendar.ics`.

## The Rules

- **The site shows one semester, the current one.** Every page reads it through `calendar.current`; a unique index
  allows only one current semester. **Why:** the calendar, the home page and the download must never disagree on the
  term.
- **A new semester starts as a copy of the current one** (its entry years, dates, rules and link, under a new name and
  term number), **and is shown only once it's made current** (the user, 2026-11-15). **Why:** a term's dates mostly
  repeat with new days, and a half-entered term is never shown.
- **A semester is saved whole, and a save from a stale page is refused.** Its name, code, years, link, dates and rules
  go in one transaction; a save that carries an older `updatedAt` gets `CONFLICT`, and the page reads it again.
  **Why:** a date moved in one tab must not vanish under a save from another.
- **A semester always has at least one date.** The save refuses an empty one, and the copy starts with the current
  one's. **Why:** every page works out today's place from the first date and the latest end.
- **The current semester can't be removed.** Make another current first. **Why:** the site would have no calendar.
- **Dates are listed by their first day**, whatever order they're entered in; the admin's order only breaks a tie
  between dates that start the same day.
- **A date keeps its key across saves and copies.** With the term number it's the date's UID in `/calendar.ics`.
  **Why:** a calendar app that imports the file again finds the date it already has instead of adding it twice.
- **The first entry year stands for every year before it** («۱۴۰۲ و ماقبل»): older students follow the oldest year's
  dates. A date with no entry years is for everyone.
- **The admin's semesters are the server's.** The seed (`src/db/pages/calendar.ts`, Seed → Pages) loads term 4051 once
  on a new server; `seed pages --replace calendar` would delete every semester the admin added or changed.
- **Admin only**, like every CMS tool: `requireRoleMiddleware("admin")` on every procedure but `calendar.current`.

## Where It Lives

| Path                                               | Holds                                                                                           |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `src/db/schema.ts`                                 | `semester`, `semester_date` and `semester_rule`                                                 |
| `src/orpc/calendar/`                               | The current semester for the pages, and the admin's: list, one, new, save, make current, remove |
| `src/orpc/calendar/constants.ts`                   | The kinds of date, the limits, what a term number and a date's key look like                    |
| `src/lib/university/semester.ts`                   | Jalali date arithmetic, reading a typed day, today's place in a semester, entry years' names    |
| `src/lib/university/calendar-labels.ts`            | The kinds' names, shared by the calendar's legend and the admin's editor                        |
| `src/routes/admin_calendar/`                       | The semesters, the newest term first: make current, remove, and **New semester**                |
| `src/routes/admin_calendar_semesterId/`            | One semester: its details, its dates (`date-row.tsx`) and its rules (`rule-row.tsx`), Save      |
| `src/routes/calendar/`, `src/routes/calendar_ics/` | The public calendar and its download                                                            |

Days are typed as `1405/06/15`, in either kind of digits; the line under each says the day it read, and the server
reads them again and names the field it can't (`INVALID_INPUT` with the field's path). A day is stored as its Gregorian
`date` and sent to the pages as a Jalali `[year, month, day]`. A date points at its rule by the rule's place in the
list; in the editor, by the rule's draft key, so moving or removing a rule keeps every date on the right one (removing
it leaves its dates without a rule). Texts are stored in both languages; English left empty shows the Persian on `/en`.

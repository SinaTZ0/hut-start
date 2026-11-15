# Phone Book

How the admin keeps the internal phone book (`/phonebook`) up to date at `/admin/phonebook`: its units, the division
each is listed under, and the people in each with their extensions.

## The Rules

- **The admin's phone book is the server's.** The seed (`src/db/pages/directory.ts`, Seed → Pages) loads it once on a
  new server and then never again: `seed pages --replace phonebook` would delete every edit made at
  `/admin/phonebook`. **Why:** the numbers change on the site now, not in code, so the code's copy goes out of date.
- **A unit is saved whole.** Its name, division and people go in one save, written in one transaction. **Why:** the
  order of the people is the page's order, so a save that wrote half of them would leave the page shuffled.
- **A save from a stale page is refused.** It carries the `updatedAt` the page read; a different one stored means
  another tab saved in between, so it's refused (`CONFLICT`) and the page reads the unit again. **Why:** a phone
  number typed in one tab must not vanish under a save from another.
- **The order is division, then position.** The public page and the admin list both sort by `DIRECTORY_GROUPS`, then
  by the admin's order within each; moving a unit never crosses into another division, and changing a unit's division
  puts it last there.
- **A unit with nobody in it isn't shown.** A new unit can be filled in before anyone sees it.
- **Separate from the department pages** (cms-plan → Decisions): adding a professor to a department doesn't touch the
  phone book.
- **Admin only**, like every CMS tool: `requireRoleMiddleware("admin")` on every procedure but `directory.phonebook`.

## Where It Lives

| Path                                     | Holds                                                                                     |
| ---------------------------------------- | ----------------------------------------------------------------------------------------- |
| `src/orpc/directory/`                    | The public phone book and the admin's procedures: list, one unit, add, save, move, remove |
| `src/orpc/directory/constants.ts`        | The divisions, the roles, the limits and what an extension looks like                     |
| `src/routes/admin_phonebook/`            | The units by division, to move or open; adding one                                        |
| `src/routes/admin_phonebook_unitId/`     | One unit: its name in both languages, its division, its people, Save, Remove              |
| `src/lib/university/directory-labels.ts` | The divisions' and roles' names, shared by the public page and the admin's                |

Extensions are typed in either kind of digits, with spaces between them, and stored as Latin digits; the first is the
one the page dials. A name's English is optional: left empty, `/en` shows the Persian.

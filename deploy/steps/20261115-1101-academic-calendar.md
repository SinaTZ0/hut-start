---
run:
  - seed pages calendar
---

The academic calendar moved from code to the database, where the admin keeps it at /admin/calendar. This loads the
first semester of 1405–1406 (term 4051) with its 15 dates and 6 rules, in both languages, as the current semester: the
same calendar the site showed before. It takes a second. It runs only on a server with no semester yet, so nothing is
overwritten, and it runs again harmlessly. Until it has run, /calendar says the calendar isn't published yet.

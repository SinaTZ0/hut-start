---
run:
  - seed departments
---

The departments' files were only linked from the old sites. This copies them into the app's storage, about 70 MB, a minute
or two, and points their rows at the copies. Nothing else changes, so edits made on the site stay. A file that can't be
copied stays a link and is listed in the output, for an admin to upload again or delete.

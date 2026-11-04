---
run:
  - seed departments
---

Curriculum rows now hold a list of files, and the migration moved each row's files into it. This copies anything in those
lists still linked on the old sites into the app's storage, and tries again the files an earlier run couldn't copy. Nothing
else changes, so edits made on the site stay. A file that can't be copied stays a link and is listed in the output.

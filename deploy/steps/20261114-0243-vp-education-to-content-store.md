---
run:
  - seed pages offices
---

The vice-presidency for education and research's page (/offices/vp-education) moved to the content store: it now has its
own route and reads one document (src/content/office-vp-education.ts). This builds that document from the office's rows
in the office tables, so its contacts, intro, duties, its list of the offices under it, its head and staff (with their
photos) come along as the server has them, with its «last updated» date. No office is reloaded and nothing is
overwritten; the library and the president's office, if already moved, are skipped, and the other offices are left as
they are. It takes a second, and runs again harmlessly.

---
run:
  - seed pages offices
---

The president's office's page (/offices/president) moved to the content store: it now has its own route and reads one
document (src/content/office-president.ts). This builds that document from the office's rows in the office tables, so
its contacts, systems, president, staff and former presidents (with their years and photos) come along as the server
has them, with its «last updated» date. No office is reloaded and nothing is overwritten; the library, already moved,
is skipped, and the other offices are left as they are. It takes a second, and runs again harmlessly.

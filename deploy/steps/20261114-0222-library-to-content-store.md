---
run:
  - seed pages offices
---

The central library's page (/offices/library) moved to the content store: it now has its own route and reads one
document (src/content/office-library.ts). This builds that document from the library's rows in the office tables, so
its text, people, links, hours, questions and photos come along as the server has them, with its «last updated» date.
No office is reloaded and nothing is overwritten; the other offices are left as they are. It takes a second, and runs
again harmlessly (an office already moved is skipped).

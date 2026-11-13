---
run:
  - seed pages offices
---

The faculty recruitment board's page (/offices/recruitment) moved to the content store: it now has its own route and
reads one document (src/content/office-recruitment.ts). This builds that document from the office's rows in the office
tables, so its contacts, intro, duties, notes, secretary and staff come along as the server has them, with its «last
updated» date; its files stay the forms library's. No office is reloaded and nothing is overwritten; the offices already
moved are skipped, and the other offices are left as they are. It takes a second, and runs again harmlessly.

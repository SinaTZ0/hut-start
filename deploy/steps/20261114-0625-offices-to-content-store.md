---
run:
  - seed pages offices
---

The other 21 offices moved to the content store, each with its own route and one document (src/content/office-<slug>.ts),
and the family route /offices/$officeSlug is gone. This builds each office's document from its rows in the office
tables, so its contacts, intro, duties, systems and links, card lists, questions, people and their photos come along as
the server has them, with its «last updated» date; its files stay the forms library's. No office is reloaded and nothing
is overwritten; offices already moved are skipped. It takes a few seconds, and runs again harmlessly.

---
run:
  - seed departments
---

The other seven departments (ce, mech, bme, materials, chem, mining, bs) and their labs pages moved to the content
store, each with its own route and two documents (src/content/department-<slug>.ts and department-<slug>-labs.ts), as
electrical engineering did. This builds each department's two documents from its rows in the department tables, so its
people with their photos, fields and tracks, curriculum files, labs and lab files come along as the server has them,
with its «last updated» date. No department is reloaded and nothing is overwritten: every department is skipped as it
exists, files still linked on the old sites are copied into storage as on every run, and only departments without
documents are moved. It takes a few seconds, and runs again harmlessly.

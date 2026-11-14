---
run:
  - seed departments
---

The electrical engineering department's page (/departments/ee) and its labs page (/departments/ee/labs) moved to the
content store: each now has its own route and reads its own document (src/content/department-ee.ts and
department-ee-labs.ts). This builds both documents from the department's rows in the department tables, so its people
with their photos, fields and tracks, curriculum files, labs and lab files come along as the server has them, with its
«last updated» date. No department is reloaded and nothing is overwritten: every department is skipped as it exists,
its files still linked on the old sites are copied into storage as on every run, and only EE is moved. It takes a few
seconds, and runs again harmlessly.

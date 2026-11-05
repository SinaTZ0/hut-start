# CMS Phase One, Part Two: Next Steps

The plan and its rules are in [phase-one-part-two.md](./phase-one-part-two.md). Last updated 2026-11-04.

1. **Try it:** go through `/departments/ee?edit=1` on the dev server and give your OK. This is still the real test.
2. **Ship it:** push, then run `deploy/deploy.sh update`. The migration and the file copy run by themselves.
3. **On the server:** add the weekly media backup to cron (`docs/deployment.md` → Backups). Copy backups off the server.
4. **Broken links:** the update lists any files it couldn't copy. Upload them again or delete them. Locally 4 failed: three on
   `profs.hut.ac.ir` and one on `hut.sain.ir`.
5. **Clean up, in a later deploy:** drop the old `url` and `format` columns of `department_document`, and `plan_url` and
   `chart_url` of `department_track`.
6. **Office files:** move them into storage and make them editable, as step 8 of the plan.

Still your call: a refused value closes its popup and loses what was typed. Keeping it open is a small change.

Before production: add history and undo, and stop running seeds with `--replace` on edited content.

# Future Plans

Plans for work not built yet. Once a plan is built, what stays true moves into a guide under `docs/`, the plan is
deleted, and its loose ends move to the list below. Its history stays in git.

## Plans

| Plan                                                   | What                                                           | State                                          |
| ------------------------------------------------------ | -------------------------------------------------------------- | ---------------------------------------------- |
| [cms/cms-plan.md](cms/cms-plan.md)                     | The CMS: what's left, the studio's next tasks                  | Studio slices 1–7 and its rework built locally |
| [cms/studio-agent-tools.md](cms/studio-agent-tools.md) | Tools that let the studio's agent work in fewer steps          | `new-page` built (the studio's rework)         |
| [ui-sdk-trial.md](ui-sdk-trial.md)                     | The home page and two forms on UI SDK, in a separate workspace | Not started                                    |

The finished plans and where they went:

| Built                                 | Guide                                                                                                              |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Editing on the page, the page store   | [page-content.md](../frontend/page-content.md)                                                                     |
| One file per page, the page registry  | [pages.md](../frontend/pages.md)                                                                                   |
| The article editor, the hero carousel | [article-editor.md](../frontend/article-editor.md)                                                                 |
| The form builder                      | [form-builder.md](../frontend/form-builder.md)                                                                     |
| Page names and search text            | [pages.md](../frontend/pages.md#what-the-admin-chooses)                                                            |
| The template port                     | [deployment.md](../deployment.md), [jobs.md](../backend/jobs.md)                                                   |
| The inbox, phone book and calendar    | [inbox.md](../frontend/inbox.md), [phonebook.md](../frontend/phonebook.md), [calendar.md](../frontend/calendar.md) |
| The studio's rework                   | [studio.md](../studio.md)                                                                                          |

## Loose Ends

### Waiting for your hands

- **Try the admin tools yourself:** `/admin/articles`, `/admin/hero`, `/admin/forms`, `/admin/inbox` (answer a message,
  then look it up at `/track`), `/admin/phonebook`, `/admin/calendar` (copy the term, then make it current and back) and edit mode on a department and an office. Nothing has been tried by a person yet.
- **Persian typing in the article editor:** the half-space (ZWNJ) on a real Persian keyboard, and pasting from real Word
  and Telegram clipboards, a Word table with merged cells included. Each passed with a simulated paste only.
- **General pictures:** add a few in the article editor (cover field → Add a general picture). Until there's one,
  written articles without a cover still show none.

### Push and deploy

The commits from the flat pages work go up in two parts: push through `a50e62a` (`git push origin a50e62a:main`), run
`deploy/deploy.sh update`, check that the department and office pages have their photos and that
`deploy/deploy.sh status` shows the steps all done. Only then push `e55bf8d` (the tables dropped) and what follows. If
the server's step ledger never ran, run `seed departments` and `seed pages offices library` by hand before the drop.

### On the server

- **After the template port's deploy,** from the deploy tool's menu, in this order: **Email alerts**, once the
  university's mail server gives the site an account; **Schedule** on (nightly backups, the hourly check); **Test a
  backup**, to see a restore work; **Deploy key**, before the repository goes private; **Off-site backups**, once the
  other VM's SeaweedFS has a bucket for them. The database holds every page's text, so its backups matter as much as
  the code. Migration `0017` (every time column gets its zone) rewrites the archive's table: deploy it on its own.
- **Tune the watcher** after its first week on the live site: compare its limits with the error viewer's real numbers
  (Email alerts → Change the limits; [deployment.md](../deployment.md) → Watching the Site).
- **Files still on the old sites:** a few curriculum files couldn't be copied (locally, three on `profs.hut.ac.ir` and
  one on `hut.sain.ir`). Upload them again or remove them, once the agent can.

### Later

- **The site sending its own email** (a password reset, telling the admin about a new form answer): a small mailer in
  the app, on the same university account the alerts use ([deployment.md](../deployment.md) → Alerts by Email).
  Nothing needs it yet.
- **Alerts to a chat bot:** the deploy tool's and the error viewer's alerts could also go to a Telegram-style bot
  (Telegram, or Bale's bot API), beside the email the template port adds. Optional; the template has the code
  (`ERROR_VIEWER_NOTIFY_URL`).
- **CI, browser tests in CI:** the template's workflow, with the studio, once the agent pushes to `main` and a check
  outside the box is worth having.
- **Package updates:** a fresh `pnpm up` as its own commit when one is due (the template's own is `7e133d3`).
- **`it.hut.ac.ir`:** no page here, on purpose: it's kept as the page builder's first live demo
  ([cms-plan.md](cms/cms-plan.md) → Rules). Don't build it before then.

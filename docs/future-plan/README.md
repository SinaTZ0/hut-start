# Future Plans

Plans for work not built yet. Once a plan is built, what stays true moves into a guide under `docs/`, the plan is
deleted, and its loose ends move to the list below. Its history stays in git.

## Plans

| Plan                                 | What                                                                           | State          |
| ------------------------------------ | ------------------------------------------------------------------------------ | -------------- |
| [cms/cms-plan.md](cms/cms-plan.md)   | The CMS: what's built, what's left of the Small CMS, and the Create/Edit agent | After the port |
| [template-port.md](template-port.md) | What `../template-start` gained since: security, error viewer, backups, jobs   | Part 5 next    |

The finished plans and where they went:

| Built                                 | Guide                                                   |
| ------------------------------------- | ------------------------------------------------------- |
| Editing on the page, the page store   | [page-content.md](../frontend/page-content.md)          |
| One file per page, the page registry  | [pages.md](../frontend/pages.md)                        |
| The article editor, the hero carousel | [article-editor.md](../frontend/article-editor.md)      |
| The form builder                      | [form-builder.md](../frontend/form-builder.md)          |
| Page names and search text            | [pages.md](../frontend/pages.md#what-the-admin-chooses) |

## Loose Ends

### Waiting for your hands

- **Try the admin tools yourself:** `/admin/articles`, `/admin/hero`, `/admin/forms` and edit mode on a department and
  an office. Nothing has been tried by a person yet.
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

- **Backups:** scheduled and copied off the server by the template port ([template-port.md](template-port.md) → Part
  4). The database now holds every page's text, so its backups matter as much as the code.
- **Files still on the old sites:** a few curriculum files couldn't be copied (locally, three on `profs.hut.ac.ir` and
  one on `hut.sain.ir`). Upload them again or remove them, once the agent can.

### Later

- **The site sending its own email** (a password reset, telling the admin about a new form answer): a small mailer in
  the app, on the same university account the alerts use ([template-port.md](template-port.md) → Alerts by Email).
  Nothing needs it yet.
- **Alerts to a chat bot:** the deploy tool's and the error viewer's alerts could also go to a Telegram-style bot
  (Telegram, or Bale's bot API), beside the email the template port adds. Optional; the template has the code
  (`ERROR_VIEWER_NOTIFY_URL`).
- **`it.hut.ac.ir`:** no page here, on purpose: it's kept as the page builder's first live demo
  ([cms-plan.md](cms/cms-plan.md) → Build Order). Don't build it before then.

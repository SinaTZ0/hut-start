# Future Plans

Plans for work not built yet. Once a plan is built, what stays true moves into a guide under `docs/`, the plan is
deleted, and its loose ends move to the list below. Its history stays in git.

## Plans

| Plan                                 | What                                                                            | State                      |
| ------------------------------------ | ------------------------------------------------------------------------------- | -------------------------- |
| [metadata/plan.md](metadata/plan.md) | The admin manages each page's name, search title, description and preview image | Steps 1–3 built; docs left |
| [cms/cms-plan.md](cms/cms-plan.md)   | The CMS: what's built, what's left of the Small CMS, and the Create/Edit agent  | After metadata             |

The finished plans and where they went:

| Built                                 | Guide                                              |
| ------------------------------------- | -------------------------------------------------- |
| Editing on the page, the page store   | [page-content.md](../frontend/page-content.md)     |
| One file per page, the page registry  | [pages.md](../frontend/pages.md)                   |
| The article editor, the hero carousel | [article-editor.md](../frontend/article-editor.md) |
| The form builder                      | [form-builder.md](../frontend/form-builder.md)     |

## Loose Ends

### Waiting for your hands

- **Try the admin tools yourself:** `/admin/articles`, `/admin/hero`, `/admin/forms` and edit mode on a department and
  an office. Nothing has been tried by a person yet.
- **Persian typing in the article editor:** the half-space (ZWNJ) on a real Persian keyboard, and pasting from real Word
  and Telegram clipboards, a Word table with merged cells included. Each passed with a simulated paste only.
- **Cards without a cover:** a featured story loses its large photo, and a course card has an empty middle beside its
  neighbours. If that bothers you, a cover becomes required for those kinds.
- **A refused value in edit mode** closes its popup and loses what was typed. Keeping the popup open until the save
  succeeds is a small change.

### Push and deploy

The commits from the flat pages work go up in two parts: push through `a50e62a` (`git push origin a50e62a:main`), run
`deploy/deploy.sh update`, check that the department and office pages have their photos and that
`deploy/deploy.sh status` shows the steps all done. Only then push `e55bf8d` (the tables dropped) and what follows. If
the server's step ledger never ran, run `seed departments` and `seed pages offices library` by hand before the drop.

### On the server

- **Backups:** add the weekly media backup to cron ([deployment.md](../deployment.md) → Backups) and copy backups off
  the server. The database now holds every page's text, so its backups matter as much as the code.
- **Files still on the old sites:** a few curriculum files couldn't be copied (locally, three on `profs.hut.ac.ir` and
  one on `hut.sain.ir`). Upload them again or remove them, once the agent can.

### Later

- **`it.hut.ac.ir`:** no page here, and nothing links to it. It could become an office.

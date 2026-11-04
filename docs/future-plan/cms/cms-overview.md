# CMS Overview

The university's one admin runs the site day to day without a developer, and creates new pages by talking to an agent.
We review the agent's code before it goes live. Details: [cms-plan.md](./cms-plan.md),
[features-and-pages.md](./features-and-pages.md).

## The Three Parts

| Part            | What the admin does                                                      | Goes live                  |
| --------------- | ------------------------------------------------------------------------ | -------------------------- |
| **Small CMS**   | Writes news, notices and blog posts; manages the calendar and phone book | Immediately                |
| **Update**      | Changes content on existing pages                                        | Immediately                |
| **Create/Edit** | Asks the agent for a new page or a design change                         | After we review and deploy |

If it changes data, it's the CMS or Update. If it changes code, it's Create/Edit.

## Update

The admin opens a page and sees a side panel listing what can change, next to the real page showing the edits before
saving. The page also shows what kind of content each thing is:

| Type         | Allowed                     | Example                          |
| ------------ | --------------------------- | -------------------------------- |
| **Required** | Edit only                   | «مهندسی برق»                     |
| **Optional** | Edit or clear               | Student count                    |
| **List**     | Add, remove, edit, reorder  | «اعضای هیئت علمی» members        |
| **Computed** | Nothing; follows its source | The 9 above «آزمایشگاه و کارگاه» |
| **Fixed**    | Nothing; needs Create/Edit  | Section headings, drawings       |

## Create/Edit

1. The admin starts a request, and a fresh clone of the app is created and built in a Docker container.
2. The admin chats beside a preview: "make a page like this URL, with this data".
3. The agent works while a spinner shows its steps. The app then rebuilds and the preview updates.
4. The admin keeps tweaking by chat, and can undo any turn.
5. The admin clicks **Send for review**: a PR opens, screenshots are saved, and the clone is deleted.
6. We review, merge and update the server by hand. The request then shows **Live**.

The review step is why the university keeps a Maintenance and Support Agreement with us.

## Keeping It Safe

- The clone has no production secrets, a throwaway database with public content only, and limited internet access.
- A small Go app is the only thing allowed to manage containers. It also holds the GitHub token.
- Nothing the agent writes reaches production without our review.

## Order

1. Check the server can reach DeepSeek, OpenAI and GitHub.
2. Test DeepSeek on one real page task.
3. Build admin login, then the small CMS, then Update, then Create/Edit.

# Reworking the Studio

The studio's next round, agreed with the user on 2026-11-20: a preview the admin can actually follow, a new page whose
place on the site is chosen before the agent starts, and versions of a request that can be put back. It builds on the
studio as it stands ([../../studio.md](../../studio.md)) and on the agent's tools plan
([studio-agent-tools.md](studio-agent-tools.md)), whose `new-page` tool step 5 here uses.

## Why

**The preview doesn't help.** About half the time it shows the home page instead of the page being built, and the
rest of the time it shows that page too small to read, with no sign of where the change is. The causes, found in the
code and in screenshots of the studio beside the prototype (`../sdk-page-builder`, saved in
`.tmp-claude/studio-compare/`):

- **It opens on the home page.** A request from the list has no page, so the frame starts on `/`
  (`admin-studio-chat-id.tsx`, `startPath={request.pagePath ?? "/"}`) and moves only when the agent runs
  `look --path` on the new page. An agent that builds without looking at it leaves the admin on the home page.
- **It never shows the site's desktop layout.** The site's header turns into its desktop one at 1280 px (`xl:` in
  `src/components/shared/site-header/site-header.tsx`). The preview is about 830 px wide at 1600 × 960, 991 px with the
  sidebar closed, so the admin sees the tablet layout with the phone's bottom bar. Only Fill window showed the real
  page. The prototype's pages were its own and looked like desktop pages at 873 px.
- **The chrome eats the height.** A full-width bar (60 px), the preview's header (48 px) and the device bar (44 px):
  152 px before the page starts, against the prototype's 92. The prototype puts the chat's title in the chat column and
  lines it up with the preview's toolbar in one row.
- **The dark sidebar pulls the eye.** The prototype's is light, the same quiet grey as the page; ours is a dark teal
  block beside the work.
- **Nothing points at the change.** When the agent changes a section far down the page, the frame stays at the top.

**The agent decides too much.** It chooses where a new page lives, and an admin who doesn't know how to say "a new
department" can get a page at a new address outside the departments. Yet the site already knows where things go: the
page registry (`src/lib/pages.ts`) sorts every page into a group (section, department and its labs page, office,
standalone), and a new page in a group starts as a copy of a sibling ([pages.md](../../frontend/pages.md) → Groups).
The agent works this out again on every request: 57 reads before its first edit in the aerospace request
(studio-agent-tools.md → What the Agent Struggled With, 1).

**A turn can't be undone.** The box commits each turn's code (`commitTurn` in `box/bridge/bridge.mjs`), but nothing
uses those commits, and the page text a turn writes (`page-doc set`, in the box's database) isn't in them. The
prototype never had versions either: its plan left them for later.

## Rules

- **The admin chooses where a page goes and what it's called, the system builds its frame, the agent fills it.** The
  admin types the new page's names and its address; nothing suggests or picks them. A copied page is
  made by `new-page` before the agent's first turn. **Why:** the agent is DeepSeek Flash; every decision it
  doesn't make is one it can't get wrong, and the wiring (route, registry, document entry, names) is the steps it spent
  most time on.
- **The form offers Change and Copy beside each page, not a choice per kind of page.** **Why:** the user's call
  (2026-11-20): a form per kind (department, office, section page) is a feature to keep for each kind, and the
  instructions already know the groups (pages.md → Groups).
- **"Something else" stays possible, but the agent plans before it builds.** Its first answer is the page's address,
  group and the page it copies, and it builds only after the admin agrees. **Why:** a request that fits no group still
  needs the same decision made in the open; in round 9 the agent built for 9 minutes, then asked where the link goes,
  and the answers undid part of the turn.
- **A request made for one page changes that page only, and submit checks it.** A new route other than the request's
  own is flagged at submit. **Why:** a page's request today is told so but not held to it (studio.md → A Page's
  Request); a rule the model can ignore is a wish.
- **The preview shows the page as most visitors see it:** the desktop layout by default, scaled to fit, with phone and
  tablet one click away. **Why:** a preview narrower than 1280 px shows a layout few visitors on a computer ever see.
- **No phone layout.** The admin, the studio with it, isn't shown on a phone; the studio is laid out for a computer
  only. **Why:** the user's decision for the whole admin (2026-11-20); a layout no admin uses is work and code to keep.
- **The page gets the room.** One 48 px toolbar row, the studio's list closed while a request is open. **Why:** the
  prototype's comparison shows the difference is the space around the same parts, not the parts.
- **Keep the prototype's parts and the sandbox.** The chat, device frame, glow and Select area stay; no Open in a new
  tab (the agent's code would run unsandboxed: studio.md → The Rules). **Why:** they were tested, and the safety rule
  doesn't bend for looks.
- **A version is the turn's code and the turn's page text together.** Restoring one puts back both, and is itself a
  new version. **Why:** restoring code alone leaves a document its page's schema may no longer accept; a restore that
  overwrites history can't itself be undone.
- **No preview of an old version without restoring it.** **Why:** it needs a second dev server per box, and a box
  already peaks near 5 GB with at most two at once.

## Steps

Each is one commit once its checks pass (lint, typecheck, the studio's browser checks that cover it, a look in the
browser); a step that doesn't work out is left out and reported, not patched around. Steps 1–3 change only the studio
page and need no box image or model turn. Before step 1: a mockup in `.tmp-claude/studio-rework/` of the new layout
and the new-request form, for the user to approve.

### Part 1: The Studio's Look

**1. Layout.** The request's title, status and actions (Submit, Stop, Delete, in a menu where they don't fit) move to
the chat column's 48 px header; the full-width bar goes. The strips under it (stopped, cleaned, blocked, sent) become
one line in the chat. The studio's sidebar turns light and is closed while a request is open; a menu in the chat's
header switches requests and makes a new one. The studio's phone branches (`useIsMobile`, the stacked panels) go. _Done when_
the page starts 92 px or less from the top at 1600 × 960 in both languages.

**2. Preview.** One browser-style bar: an address field with a page picker filled from the page registry (the request's
own pages first), device, Reload, Select area, Fill window. The picker has a search field (name or address), then the
pages in folding groups, one per menu section (the request's own pages, Home and the general pages, University,
Education, Research, Campus Life), each with its count. The request's pages and Home are open; any other opens in place
below its own row when clicked, and a search opens every group with a match. No small labels above the groups, and no
tabs: a tab would show one section and hide the rest. Each row has the page's name at its start and its English path at
its end, the two spread apart (`justify-between`), since a margin on the LTR path resolves in its own direction and
pulls it back beside the name (the mockup's first try did that). The default device is desktop: 1280 px wide, scaled to
the panel's width (about 0.86 at a 1100 px panel); the choice is still kept per browser. _Done when_ the preview shows
the desktop header at 1600 × 960 and 1366 × 768, Select area still crops the right pixels at that scale, and picking a
page moves the frame.

**3. Start a stopped box on open,** as the prototype does, instead of waiting for «راه‌اندازی». At the two-box cap,
the preview says why and keeps the button. A request whose box was deleted (a day after it stopped) says so, as now.
_Done when_ opening a stopped request shows its preview with no click.

### Part 2: Choosing the Page First

**4. The new-request form.** New request opens the site's pages before the chat, in the same folding groups and
search as the preview's page picker (step 2), with two buttons beside each page, and "Something else" under them:

| Choice         | Asks                                                     | Gives                                            |
| -------------- | -------------------------------------------------------- | ------------------------------------------------ |
| Change         | Nothing more                                             | A page request, as the button beside Edit        |
| Copy           | The new page's name (fa, en) and its address, both typed | A new page at that address, copied from this one |
| Something else | Nothing more                                             | A free request, planned first (step 6)           |

The form knows pages, not kinds: there is no "new department" or "new office" choice and no list of departments or
offices of its own. What a copy of a given page needs beyond the copy (a department's labs page, the menu section, the
crumbs) is the agent's instructions' job. Copy shows the address and the page it copies before it's sent. The choice
is stored on the request: new columns on `studio_chat` (the target path, the page copied, the names), a migration
applied locally by script (never `db:migrate`). _Done when_ each choice makes a request with the right stored target,
and an address already taken is refused in the form.

**5. The system makes the page.** The box's `new-page` tool (studio-agent-tools.md → 5): it copies the page the
admin chose (its route slice and document), and adds the route line, the registry entry, the document entry and the name messages. The
bridge runs it before the first turn, from the stored target, and commits it as turn 0. The preview opens on the
target path, with a "being built" note over it until the agent's first change lands. The agent's request note says the
page exists, which page it copies, and what's left to it; what a copy in each group still needs (a department's labs
page, the menu) is in the agent's instructions. _Done when_ a copy of a department shows the copied department at its
new address before the agent writes a word, and `check` passes on turn 0. Built so (2026-11-20): the copy is the repo's own
`pnpm new-page` (`src/lib/new-page/`), run from the chat's clone so it always matches the files it edits; Copy is
offered only on departments, offices and standalone pages (a section page is tied to the menu, a labs page comes with
its department, an app page is its own data), and the address follows the group (`/departments/<slug>`,
`/offices/<slug>`); the copy is code only (the new page's text is the copied page's `initial` until the agent
rewrites it).

**6. Holding the request to its page.** The request note names the page and says no other route is made. Submit
compares the branch's new routes with the request's target and flags any other one (shown in the submit dialog, sent
for review as a PR). For "Something else", the instructions make the first answer a plan (address, group, page to
copy, files); the chat shows it as a card with Agree, and the agent builds after it. _Done when_ a test request that
adds a second route is flagged, and a free request stops at its plan. Built so (2026-11-20): the supervisor lists the branch's
new routes (`changes.go`), the app flags any that isn't the request's own and the code goes as a PR naming them (flagged,
never refused); a free request's turns are planning turns, undone by the bridge, until the admin agrees; the plan is a
`studio-plan` block (new page as a copy, and the pages it changes; no file list, which the admin wouldn't read and
nothing checks), and Agree turns a plan with a new page into a copy request, so step 5 makes its page.

### Part 3: Following the Work

**7. Jump to what changed.** The agent's answer already ends with the pages it changed (AGENTS.md → Your Answer to
the Admin); each gets the section it changed (its `id` or heading). The link in the chat opens the page in the
preview, scrolled to that section, with a short highlight. _Done when_ a change far down a page shows without
scrolling by hand. Built so (2026-11-20): the section is the link's fragment (its `id`, or its heading
with `-` for spaces, matched loosely); the box's page script (`page-client.mjs`) scrolls and draws a fading ring, so
the studio itself didn't change.

**8. Versions.** At `commitTurn`, the bridge writes each page document the turn changed (`page-doc get`) to
`.studio/pages/<page-id>.json` in the same commit, and the turn event carries the commit's sha. Each turn's card in the
chat gets "Restore to here": the bridge checks out that commit's files as a new commit and writes its saved documents
back with `page-doc set`; the preview reloads. Submit ignores `.studio/`. _Done when_ restoring an earlier turn puts
back both its code and its page text, and restoring the restore brings the later turn back. The largest step; if it
doesn't work out, steps 1–7 stand without it. Built so (2026-11-20): the documents are kept in the box's state, not in
`.studio/` in the commit (a turn that changes only page text has no code to commit, and the PR then carries none of
them, so submit didn't change); each version holds every document that differs from the box's start, kept on first
boot, so a page changed only later goes back too (studio.md → Versions).

### Closing

**9. A test round** (studio.md → Checking It): a new department, a new office, a new page under a section, a change
to one page, a free request; at most two boxes, Flash only. It ends with the HTML report, before and after screenshots
of each. Then `docs/studio.md` takes what's true now, `cms-plan.md` and the README's table are updated, and this plan
is deleted.

## Open Questions

- **A new page's other places:** the departments list, the menu and the footer read the registry, but the home page
  and other pages that name departments by hand may not. `new-page` should report what it couldn't wire, and the
  instructions say what each group's copy still needs.

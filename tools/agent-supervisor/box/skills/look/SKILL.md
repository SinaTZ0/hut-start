---
name: look
description: See the page the way the person sees it, as screenshots, on a desktop, tablet or phone. Use when the person asks to look at the page or a part of it ("look at this", "how does the hero look", "look at the mobile version", "check the footer on a phone", "does it look right?"), or says something looks wrong. Also to check, in the person's own browser, whether an image or other file that fails to load in this sandbox loads for them.
---

# Looking at the Page

The page's dev server runs in this sandbox at `http://localhost:5173`. This skill opens it in a real browser, takes
screenshots, and reports what a visitor would notice is wrong. You then open the screenshots and look at them.

## 1. Take the screenshots

```sh
node /opt/box/skills/look/look.mjs [--device desktop|tablet|phone] [--at <selector>] [--path /route]
```

- `--device`: `desktop` (1280 wide, the default), `tablet` (820) or `phone` (390). "Mobile" means `phone`.
- `--at`: one part of the page instead of the whole page. A CSS selector (`#pricing`, `header`, `footer`,
  `section:nth-of-type(2)`) or visible text (`text=Meet the team`). The report's "sections" list shows the ids and
  headings it found; use those.
- `--path`: another route, when the page has more than one.

Without `--at`, the whole page is captured as screen-sized slices from top to bottom, after scrolling through it once
so that scroll-triggered animations and lazy images have run. A very long page stops after a few slices; the report
says so, and `--at` shows the rest.

## 2. Look at them

The report lists the screenshot files. Open each with `read_image` and look at it as the person would: layout, spacing,
alignment, text that's cut off or overlapping, contrast, images that didn't load, anything that looks broken or
unfinished.

## 3. Answer or fix

- If the person only asked how it looks, tell them plainly what you see, good and bad, and offer the fixes you'd make.
- If they asked you to fix something or it's clearly broken, fix it, then run the command again (same `--device` and
  `--at`) to check the fix in a fresh screenshot.

The report also lists console errors, failed requests and sideways overflow ("the page is 40px too wide", usually on a
phone). Fix those when you see them: they're bugs the person will hit.

Exit code 0 means nothing was wrong, 1 that problems were found, 2 that the page couldn't be opened (the dev server may
be restarting: wait a few seconds and run it again).

## 4. A second opinion from the person's browser (`--person`)

This sandbox's network isn't the person's: some sites the person reaches are blocked here (image hosts like
`images.unsplash.com`, font and script CDNs). When `look` reports a failed request or a missing image from another
site, don't replace it on that evidence alone. Ask the person's own browser first:

```sh
node /opt/box/skills/look/look.mjs --person [--device desktop|tablet|phone] [--at <selector>] [--path /route]
```

It draws the page in the person's open chat tab, on their network, and reports which images and files didn't load for
them. A long page takes a minute or two to draw: give the command a timeout of at least 200 seconds. If they loaded there, the person sees them: keep them, and say in your answer that this sandbox couldn't load
them. If they failed there too, they're really broken: fix them.

It confirms; it doesn't replace `look`. The screenshots are drawn from the page, not taken by a camera: embedded maps
and videos, canvas and some effects can come out blank or different, and it's a page at a phone's width, not a real
phone. For layout, animation and everything else, trust `look` without `--person`. It only works while the person has
the chat open in a tab in front of them; when it can't ask them, it says so (exit code 2): carry on with `look`.

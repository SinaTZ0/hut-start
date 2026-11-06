/*===== Admin Manual =====*/
// The pages' few behaviours: the sidebar (open ↔ a bar of chapter numbers on a computer, a drawer on a phone), night
// mode, the sidebar's folding chapters, and opening a folded section a link points at. Written by hand; the build
// doesn't touch it. Without it the pages still read: every section open, the sidebar open.

const root = document.documentElement;
const NARROW = window.matchMedia("(max-width: 900px)");

/** localStorage, or nothing: a file:// page may have no storage, and none of this is worth an error. */
const store = {
  get: (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {}
  },
};

/*===== Sidebar =====*/

const sideToggle = document.getElementById("side-toggle");
const scrim = document.getElementById("scrim");

/** On a phone the sidebar is a drawer over the page; `open` shows or hides it. */
function setDrawer(open) {
  root.toggleAttribute("data-drawer", open);
  scrim.hidden = !open;
  sideToggle.setAttribute("aria-expanded", String(open));
}

sideToggle.addEventListener("click", () => {
  if (NARROW.matches) return setDrawer(!root.hasAttribute("data-drawer"));
  const bar = root.dataset.side !== "bar";
  if (bar) root.dataset.side = "bar";
  else delete root.dataset.side;
  store.set("manual-side", bar ? "bar" : "open");
  sideToggle.setAttribute("aria-expanded", String(!bar));
});
sideToggle.setAttribute("aria-expanded", String(!NARROW.matches && root.dataset.side !== "bar"));

scrim.addEventListener("click", () => setDrawer(false));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && root.hasAttribute("data-drawer")) setDrawer(false);
});
// A link in the drawer leaves the drawer behind; one on this page would otherwise stay covered by it.
document.getElementById("side").addEventListener("click", (event) => {
  if (event.target.closest("a") && NARROW.matches) setDrawer(false);
});
NARROW.addEventListener("change", () => setDrawer(false));

/*------ A chapter's sections fold ------*/
for (const button of document.querySelectorAll(".toc-fold")) {
  button.addEventListener("click", () => {
    const list = document.getElementById(button.getAttribute("aria-controls"));
    list.hidden = !list.hidden;
    button.setAttribute("aria-expanded", String(!list.hidden));
  });
}

/*===== Night Mode =====*/
// No choice stored: the system's setting. A press stores the opposite of what shows now.

const dark = window.matchMedia("(prefers-color-scheme: dark)");
document.getElementById("theme-toggle").addEventListener("click", () => {
  const showing = root.dataset.theme ?? (dark.matches ? "dark" : "light");
  root.dataset.theme = showing === "dark" ? "light" : "dark";
  store.set("manual-theme", root.dataset.theme);
});

/*===== Folded Sections =====*/

/** Opens the folded section that holds the URL's #target, so a link from the sidebar never lands on a closed one. */
function openTarget() {
  const target = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  const fold = target?.closest("details");
  if (fold && !fold.open) {
    fold.open = true;
    target.scrollIntoView();
  }
}
window.addEventListener("hashchange", openTarget);
openTarget();

/*===== Large Pictures =====*/
// A picture wider than the column opens at its own size, numbers and all, on a click; any click or Escape closes it.

const zoom = document.createElement("dialog");
zoom.className = "zoom";
document.body.append(zoom);
document.addEventListener("click", (event) => {
  if (zoom.open) return zoom.close();
  const shot = event.target.closest(".shot[data-zoom]");
  if (!shot) return;
  zoom.style.setProperty("--w", shot.parentElement.style.getPropertyValue("--w"));
  zoom.replaceChildren(shot.cloneNode(true));
  zoom.showModal();
});

// Printing a page prints all of it, folded sections included.
window.addEventListener("beforeprint", () => {
  for (const fold of document.querySelectorAll("details.fold")) fold.open = true;
});

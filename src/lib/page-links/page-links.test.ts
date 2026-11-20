import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { buildLinksDoc, LINKS_DOC } from "#/lib/page-links/run";

/*===== The Docs' Map =====*/

// The map tells whoever adds, renames or removes a page which other places to change (docs/frontend/page-links.md).
// It's built from the code, so a menu link, a document's link or a count changed without it fails here instead of
// leaving the map wrong.
describe("the page links map", () => {
  it("is up to date with the code (run `pnpm page-links`)", async () => {
    const root = process.cwd();
    expect(readFileSync(join(root, LINKS_DOC), "utf8")).toBe(await buildLinksDoc(root));
  });
});

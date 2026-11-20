import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { format, resolveConfig } from "prettier";

import { pageLinks, renderLinksDoc } from "#/lib/page-links/page-links";
import { pageDocuments, readMessages, readRepo } from "#/lib/page-links/repo";

/*===== pnpm page-links =====*/
// Writes the map of where the site lists its pages, `docs/frontend/page-links.md`, from the code and each page's
// `initial` (./page-links.ts). Run it after a change the map's test reports.

/** The doc's path from the repository's root. */
export const LINKS_DOC = "docs/frontend/page-links.md";

/** The doc as the repository formats it. */
export async function buildLinksDoc(root: string): Promise<string> {
  const files = readRepo(root);
  const text = renderLinksDoc(pageLinks({ files, documents: pageDocuments(), messages: readMessages(files) }));
  const filepath = join(root, LINKS_DOC);
  return format(text, { ...(await resolveConfig(filepath)), filepath });
}

if (process.argv[1]?.endsWith("page-links/run.ts")) {
  const root = process.cwd();
  writeFileSync(join(root, LINKS_DOC), await buildLinksDoc(root));
  console.log(`wrote ${LINKS_DOC}`);
}

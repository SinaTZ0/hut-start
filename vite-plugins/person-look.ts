import { existsSync, readFileSync } from "node:fs";

import type { Plugin } from "vite";

/*===== look --person =====*/
// The studio's agent runs `look --person` to see the page in the admin's own browser
// (tools/agent-supervisor/box/skills/look/SKILL.md): the studio page frames the box's preview out of sight, and a script
// in the page draws it. That script and the library it draws with are in the box's image, not in this repository, so
// this plugin does nothing anywhere else: on a developer's machine and in the production build the files aren't there.

/** The in-page half of `look --person`, and the library it draws with. */
const LOOK_CLIENT = "/opt/box/skills/look/page-client.mjs";
const LOOK_LIBRARY = "/opt/box/node_modules/modern-screenshot/dist/index.mjs";
const CLIENT_ID = "virtual:spb-look-client";
const LIBRARY_ID = "virtual:spb-modern-screenshot";

/** The app's browser entry, which loads the script. */
const CLIENT_ENTRY = /[\\/]src[\\/]client\.tsx$/;

/**
 * Adds `look --person`'s script to every page the box's dev server serves. It acts only in the frame the studio opens
 * to draw the page (`page-client.mjs`), and returns at once everywhere else.
 *
 * Ported from the prototype (`../sdk-page-builder/docker/box/template/vite.config.ts`), which added it to `index.html`.
 * This app is rendered on the server and has no `index.html`, so the import goes into its browser entry instead,
 * appended so the entry's line numbers stay as they were.
 */
export function personLook(): Plugin {
  const files: Record<string, string> = { [CLIENT_ID]: LOOK_CLIENT, [LIBRARY_ID]: LOOK_LIBRARY };
  const inBox = existsSync(LOOK_CLIENT) && existsSync(LOOK_LIBRARY);
  return {
    name: "person-look",
    apply: "serve",
    resolveId(id) {
      return inBox && id in files ? `\0${id}` : undefined;
    },
    load(id) {
      const file = id.startsWith("\0") ? files[id.slice(1)] : undefined;
      return file === undefined ? undefined : readFileSync(file, "utf8");
    },
    transform(code, id) {
      if (!inBox || this.environment.config.consumer !== "client") return;
      if (!CLIENT_ENTRY.test(id.split("?")[0] ?? id)) return;
      return { code: `${code}\nimport "${CLIENT_ID}";\n`, map: null };
    },
  };
}

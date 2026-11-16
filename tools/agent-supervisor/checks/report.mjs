// Turns a check's output (`.tmp-claude/studio-checks/<check>/`: results.json and the screenshots) into a local HTML
// page, to open in a browser. Never published anywhere.
//   node tools/agent-supervisor/checks/report.mjs studio
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const check = process.argv[2] ?? "studio";
const dir = `.tmp-claude/studio-checks/${check}`;
const results = existsSync(`${dir}/results.json`) ? JSON.parse(readFileSync(`${dir}/results.json`, "utf8")) : {};
const esc = (text) =>
  String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const rows = Object.entries(results)
  .filter(([key]) => key !== "consoleErrors")
  .map(([key, value]) => {
    const text = typeof value === "string" ? value : JSON.stringify(value, null, 2);
    return `<tr><th>${esc(key)}</th><td><pre>${esc(text)}</pre></td></tr>`;
  })
  .join("\n");
const shots = readdirSync(dir)
  .filter((file) => file.endsWith(".png"))
  .toSorted()
  .map((file) => `<figure><img src="${file}" alt=""><figcaption>${esc(file)}</figcaption></figure>`)
  .join("\n");

writeFileSync(
  `${dir}/report.html`,
  `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Studio Check: ${esc(check)}</title>
<style>
  :root { color-scheme: light dark; --bg: #fff; --fg: #15292b; --line: #dfe6e2; }
  @media (prefers-color-scheme: dark) { :root { --bg: #0b1718; --fg: #e3ebe8; --line: #22393b; } }
  body { margin: 0 auto; max-width: 1200px; padding: 24px 16px; background: var(--bg); color: var(--fg); font: 15px/1.6 system-ui, sans-serif; }
  table { border-collapse: collapse; width: 100%; } th, td { border: 1px solid var(--line); padding: 6px 8px; text-align: start; vertical-align: top; }
  pre { margin: 0; white-space: pre-wrap; } figure { margin: 24px 0; } img { max-width: 100%; border: 1px solid var(--line); }
</style>
<h1>Studio check: ${esc(check)}</h1>
<p>Written ${esc(new Date().toISOString().slice(0, 16).replace("T", " "))} from ${esc(dir)}.</p>
<h2>Results</h2>
<table>${rows}</table>
<h2>Console errors on the studio page</h2>
<pre>${esc((results.consoleErrors ?? []).join("\n") || "none")}</pre>
<h2>Screenshots</h2>
${shots}
</html>
`,
);
console.log(`${dir}/report.html`);

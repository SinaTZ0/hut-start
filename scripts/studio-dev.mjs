// `pnpm studio`: the studio on a development machine (docs/studio.md → Running It Locally). Rebuilds the box image when
// what it's built from changed, builds and starts the agent supervisor, waits for it, then starts the app on port 3419.
// Ctrl+C stops both; the gateway and the studio's Postgres containers stay up, as the supervisor leaves them.
//
// On a server the supervisor runs in Compose instead (`deploy/deploy.sh studio`).
import { execFileSync, spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import readline from "node:readline";

const ROOT = path.resolve(import.meta.dirname, "..");
const SUPERVISOR_DIR = path.join(ROOT, "tools/agent-supervisor");
const SUPERVISOR_PORT = 7420;
// 3000 belongs to another project on this machine.
const APP_PORT = 3419;

/*===== Helpers =====*/

/** Reads a KEY=value file into an object; a missing file is empty. */
function readEnv(file) {
  if (!existsSync(file)) return {};
  const values = {};
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (match) values[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
  return values;
}

function fail(message) {
  console.error(`studio: ${message}`);
  process.exit(1);
}

/** Resolves true when nothing listens on the port, so a second supervisor or app isn't started beside the first. */
function portFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.listen(port, "127.0.0.1", () => server.close(() => resolve(true)));
  });
}

/** Prints a child's output line by line with a name in front, so the two processes' logs stay apart. */
function prefix(stream, name) {
  readline.createInterface({ input: stream }).on("line", (line) => console.log(`${name} │ ${line}`));
}

/*===== Checks =====*/

const supervisorEnv = readEnv(path.join(SUPERVISOR_DIR, ".env"));
if (Object.keys(supervisorEnv).length === 0) {
  fail("tools/agent-supervisor/.env is missing: its variables are in tools/agent-supervisor/README.md → Running It.");
}
const appEnv = readEnv(path.join(ROOT, ".env"));
if (!appEnv.SUPERVISOR_URL || !appEnv.SUPERVISOR_TOKEN) {
  console.warn("studio: .env has no SUPERVISOR_URL or SUPERVISOR_TOKEN, so the app will say the studio isn't set up.");
}
for (const [port, what] of [
  [SUPERVISOR_PORT, "a supervisor"],
  [APP_PORT, "the app"],
]) {
  if (!(await portFree(port))) fail(`port ${port} is taken (${what} already running?). Stop it by its PID first.`);
}

/*===== Box Image =====*/
// Rebuilt only when its fingerprint (`build.sh --hash`: box/ and the package files) isn't the image's label.

const boxImage = supervisorEnv.BOX_IMAGE || "hut-box:dev";
const buildScript = path.join(SUPERVISOR_DIR, "box/build.sh");
const wanted = execFileSync("sh", [buildScript, "--hash"], { encoding: "utf8" }).trim();
let label = "";
try {
  label = execFileSync("docker", ["image", "inspect", "-f", '{{index .Config.Labels "hut.studio.source"}}', boxImage], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
} catch {
  // No image yet.
}
if (label === wanted) {
  console.log(`studio: ${boxImage} is up to date.`);
} else {
  console.log(`studio: building ${boxImage} (box/ or the lockfile changed)…`);
  execFileSync("sh", [buildScript, boxImage], { stdio: "inherit" });
}

/*===== Supervisor =====*/

console.log("studio: building the supervisor…");
execFileSync("go", ["build", "-o", "agent-supervisor", "."], { cwd: SUPERVISOR_DIR, stdio: "inherit" });

const children = new Set();
let stopping = false;

/** Stops every child still running and exits once they're gone. */
function stopAll(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill("SIGTERM");
  const exit = () => children.size === 0 && process.exit(code);
  exit();
  for (const child of children) child.once("exit", exit);
}

/** Starts a child; when it ends on its own, the other one is stopped too. */
function start(name, command, args, options) {
  const child = spawn(command, args, options);
  children.add(child);
  child.once("exit", (code, signal) => {
    children.delete(child);
    if (!stopping) {
      console.error(`studio: ${name} stopped (${signal ?? `exit ${code}`}); stopping the rest.`);
      stopAll(code || 1);
    }
  });
  return child;
}

process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));

const supervisor = start("the supervisor", "./agent-supervisor", [], {
  cwd: SUPERVISOR_DIR,
  stdio: ["ignore", "pipe", "pipe"],
});
prefix(supervisor.stdout, "supervisor");
prefix(supervisor.stderr, "supervisor");
console.log(`studio: supervisor started (PID ${supervisor.pid}); waiting for it…`);

/*------ Wait ------*/
// The first start makes the gateway and the studio's Postgres, which takes up to a minute.
const deadline = Date.now() + 120_000;
for (;;) {
  try {
    const response = await fetch(`http://127.0.0.1:${SUPERVISOR_PORT}/healthz`);
    if (response.ok) break;
  } catch {
    // Not listening yet.
  }
  if (stopping) await new Promise(() => {});
  if (Date.now() > deadline) {
    console.error("studio: the supervisor didn't answer in two minutes.");
    stopAll(1);
    await new Promise(() => {});
  }
  await new Promise((resolve) => setTimeout(resolve, 1000));
}

/*===== App =====*/

const app = start("the app", path.join(ROOT, "node_modules/.bin/vite"), ["dev", "--port", String(APP_PORT)], {
  cwd: ROOT,
  stdio: "inherit",
});
console.log(`studio: app started (PID ${app.pid}): http://localhost:${APP_PORT}/admin/studio — Ctrl+C stops both.`);

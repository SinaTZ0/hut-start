// Builds segments/<nn>-<name>.mp4 from the cards and clips in plan order, then joins them into
// out/hut-website-comparison.mp4 (1920×1080, 30 fps, H.264).
// Usage (from the repo root): node .tmp-claude/showcase/compose.mjs
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { plan, PHONE } from "./plan.mjs";

const DIR = ".tmp-claude/showcase";
const FF = path.join(DIR, "tools/ffmpeg-7.0.2-amd64-static/ffmpeg");
const FP = path.join(DIR, "tools/ffmpeg-7.0.2-amd64-static/ffprobe");
const SEG = path.join(DIR, "segments");
const OUT = path.join(DIR, "out");
// Names on the command line (e.g. `nav chapter-2`) rebuild only those segments and keep the others.
const only = process.argv.slice(2);
const want = (out) => !only.length || only.some((n) => path.basename(out, ".mp4").replace(/^\d+-/, "") === n);
if (!only.length) fs.rmSync(SEG, { recursive: true, force: true });
fs.mkdirSync(SEG, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

const FADE = 0.4;
const CARD_SECONDS = { title: 5, chapter: 6, speed: 12, end: 8 };
const ENC = ["-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p", "-r", "30", "-movflags", "+faststart"];

const ff = (args) => execFileSync(FF, ["-loglevel", "error", "-y", ...args]);
const duration = (f) => Number(execFileSync(FP, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString());
// Navigation chapter layout: matches cards.mjs and timers.mjs (clips at y 160, timer panels at y 666, right side at x 968).
const NAV = { clipY: 160, stripY: 666, w: 952, h: 496, rightX: 968 };
const fades = (d) => `fade=t=in:st=0:d=${FADE},fade=t=out:st=${(d - FADE).toFixed(3)}:d=${FADE}`;

/*===== Segments =====*/

const segments = [];
plan.forEach((item, i) => {
  const id = String(i).padStart(2, "0");
  /*------ Still card ------*/
  if (item.card) {
    const name = item.card === "chapter" ? `chapter-${item.n}` : item.card;
    const d = CARD_SECONDS[item.card];
    const out = path.join(SEG, `${id}-${name}.mp4`);
    segments.push(out);
    if (!want(out)) return;
    ff(["-loop", "1", "-framerate", "30", "-t", String(d), "-i", path.join(DIR, "cards", `${name}.png`), "-vf", `format=yuv420p,${fades(d)}`, ...ENC, out]);
  }
  /*------ Clip under its caption bar ------*/
  if (item.clip) {
    const clip = path.join(DIR, "clips", `${item.clip}.mp4`);
    if (!fs.existsSync(clip)) return console.log("MISSING clip", item.clip);
    const d = duration(clip);
    const out = path.join(SEG, `${id}-${item.clip}.mp4`);
    segments.push(out);
    if (!want(out)) return;
    ff(["-loop", "1", "-framerate", "30", "-i", path.join(DIR, "cards", `bar-${item.clip}.png`), "-i", clip,
      "-filter_complex", `[1:v]scale=1920:1000:flags=lanczos,setsar=1[v];[0:v][v]vstack,format=yuv420p,${fades(d)}`,
      "-t", d.toFixed(3), ...ENC, out]);
  }
  /*------ Navigation walk: overlay.mjs frames, with each clip placed so both clocks start together ------*/
  if (item.nav) {
    const out = path.join(SEG, `${id}-nav.mp4`);
    segments.push(out);
    if (!want(out)) return;
    execFileSync(process.execPath, [path.join(DIR, "overlay.mjs")], { stdio: "inherit" });
    const m = JSON.parse(fs.readFileSync(path.join(DIR, "timers", "nav.json"), "utf8"));
    const { w, h, clipY, oldX, newX } = m.NAV;
    const fg = [
      `[1:v]scale=${w}:${h}:flags=lanczos,setsar=1,tpad=stop_mode=clone:stop_duration=${m.D.toFixed(3)}[o]`,
      `[2:v]scale=${w}:${h}:flags=lanczos,setsar=1,tpad=stop_mode=clone:stop_duration=${m.D.toFixed(3)}[n]`,
      `[0:v][o]overlay=${oldX}:${clipY}[a]`,
      `[a][n]overlay=${newX}:${clipY},format=yuv420p,${fades(m.D)}`,
    ].join(";");
    ff(["-framerate", "30", "-i", path.join(DIR, "timers", "frames", "%05d.jpg"),
      "-ss", m.old.offset.toFixed(3), "-i", path.join(DIR, "clips", "nav-old.mp4"),
      "-ss", m.new.offset.toFixed(3), "-i", path.join(DIR, "clips", "nav-new.mp4"),
      "-filter_complex", fg, "-t", m.D.toFixed(3), ...ENC, out]);
  }
  /*------ Two phones side by side ------*/
  if (item.phones) {
    const [o, n] = item.phones.map((c) => path.join(DIR, "clips", `${c}.mp4`));
    if (![o, n].every(fs.existsSync)) return console.log("MISSING phone clips");
    const d = Math.max(duration(o), duration(n));
    const out = path.join(SEG, `${id}-phones.mp4`);
    segments.push(out);
    if (!want(out)) return;
    // tpad holds each phone's last frame if one clip is a little shorter.
    ff(["-loop", "1", "-framerate", "30", "-i", path.join(DIR, "cards", "bar-phones.png"),
      "-loop", "1", "-framerate", "30", "-i", path.join(DIR, "cards", "phones-bg.png"),
      "-loop", "1", "-framerate", "30", "-i", path.join(DIR, "cards", "phones-frame.png"),
      "-i", o, "-i", n,
      "-filter_complex",
      `[3:v]scale=${PHONE.w}:${PHONE.h}:flags=lanczos,tpad=stop_mode=clone:stop_duration=5[po];` +
      `[4:v]scale=${PHONE.w}:${PHONE.h}:flags=lanczos,tpad=stop_mode=clone:stop_duration=5[pn];` +
      `[1:v][po]overlay=${PHONE.oldX}:${PHONE.y}:shortest=0[a];[a][pn]overlay=${PHONE.newX}:${PHONE.y}[b];[b][2:v]overlay=0:0[c];` +
      `[0:v][c]vstack,format=yuv420p,${fades(d)}`,
      "-t", d.toFixed(3), ...ENC, out]);
  }
  console.log("segment", path.basename(segments.at(-1)));
});

/*===== Join =====*/

const list = path.join(SEG, "list.txt");
fs.writeFileSync(list, segments.map((s) => `file '${path.resolve(s)}'`).join("\n"));
const final = path.join(OUT, "hut-website-comparison.mp4");
ff(["-f", "concat", "-safe", "0", "-i", list, "-c", "copy", "-movflags", "+faststart", final]);
console.log("wrote", final, duration(final).toFixed(1) + "s");

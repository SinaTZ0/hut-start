// look --person alone: a new request, its preview live, then the agent asked to look at a page in this tab. Prints
// when each answer was sent and what the box's look printed.
//   node --env-file=.env tools/agent-supervisor/checks/look.mjs [path]
import { writeFileSync } from "node:fs";

import { Client } from "pg";

import { logger, newRequest, outDir, sendAndWait, signIn } from "./lib.mjs";

const path = process.argv[2] ?? "/offices/central-lab";
const OUT = outDir("look");
const log = logger();
const { browser, page } = await signIn();

const id = await newRequest(page);
log("request", id);
await page.getByRole("region", { name: "پیش‌نمایش" }).getByText("زنده", { exact: true }).waitFor({ timeout: 180_000 });

const sent = Date.now();
const posted = [];
page.on("request", (request) => request.url().includes("/rpc/studio/lookResult") && posted.push(Date.now() - sent));
const answer = await sendAndWait(
  page,
  `با دستور look --person صفحه‌ی ${path} را در مرورگر من به اندازه‌ی تلفن ببین و فقط بگو در تصویرها چه می‌بینی. چیزی را تغییر نده.`,
);
await page.screenshot({ path: `${OUT}/01-answer.png` });

/*------ What the Box's look Printed ------*/
const db = new Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const { rows } = await db.query(
  `select r.data->'event'->'data'->'message'->'content'->0->>'text' as text,
          extract(epoch from r.at - c.at) as seconds
   from studio_event c
   join studio_event r on r.chat_id = c.chat_id
     and r.data->'event'->>'type' = 'tool/result'
     and r.data->'event'->'data'->'message'->'source'->>'callId' = c.data->'event'->'data'->>'callId'
   where c.chat_id = $1 and c.data->'event'->>'type' = 'tool/call' and c.data::text like '%--person%'
   order by c.n`,
  [id],
);
await db.end();

const result = {
  id,
  answersPostedAfterSeconds: posted.map((ms) => Math.round(ms / 1000)),
  looks: rows.map((row) => ({ seconds: Math.round(Number(row.seconds)), printed: row.text?.slice(0, 600) })),
  answer,
};
writeFileSync(`${OUT}/results.json`, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
await browser.close();

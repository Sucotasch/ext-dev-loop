#!/usr/bin/env node
// Which guest reports still lack an answer?
//
//   node feedback-sweep.mjs [dir] [--json]      # default dir: ~/.ext-dev-loop
//
// A FEEDBACK-*.md file can carry SEVERAL guest reports: a guest appends a new one under the
// last file instead of opening a file per day. A reply marker anywhere in the file is NOT
// proof — the answer has to come AFTER the LAST guest heading. That is the whole point of
// this script (and the bug it was written for):
//
//   grep -q 'Maintainer reply' file && echo answered    # true for the stale case
//
// Exit 0 = every guest report is answered, 1 = something is missing (usable as a gate).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith("--")) || path.join(os.homedir(), ".ext-dev-loop");
const asJson = args.includes("--json");

const GUEST = /^#{1,6}\s+(guest report|feedback for the ext-dev-loop author|отчёт гостя)/i;
const REPLY = /^#{1,6}\s+(maintainer reply|ответ мейнтейнера)/i;

const rows = [];
for (const file of fs.readdirSync(dir).filter((n) => /^FEEDBACK-.*\.md$/i.test(n)).sort()) {
  const lines = fs.readFileSync(path.join(dir, file), "utf8").split(/\r?\n/);
  let lastGuest = -1;
  let lastGuestText = "";
  let answered = null; // null = no guest heading at all (older report titles vary)
  lines.forEach((line, i) => {
    if (GUEST.test(line)) {
      lastGuest = i;
      lastGuestText = line.trim();
      answered = false;
    } else if (lastGuest >= 0 && REPLY.test(line)) {
      answered = true;
    }
  });
  rows.push({ file, answered, lastGuestLine: lastGuest + 1, lastGuestText });
}

const missing = rows.filter((r) => r.answered === false);
if (asJson) {
  console.log(JSON.stringify({ dir, rows, missing: missing.length }, null, 1));
} else {
  for (const r of rows) {
    const mark = r.answered === false ? "MISS" : "OK  ";
    const where = r.lastGuestLine > 0 ? `line ${r.lastGuestLine}: ${r.lastGuestText.slice(0, 70)}` : "no guest heading";
    console.log(`${mark} ${r.file}  | ${where}`);
  }
  if (missing.length) console.log(`\n${missing.length} file(s) have a guest report with no reply after it.`);
}
process.exit(missing.length ? 1 : 0);

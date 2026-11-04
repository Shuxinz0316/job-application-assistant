#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";
import { FileBlob, SpreadsheetFile } from "@oai/artifact-tool";

function usage() {
  console.error("usage: init_company_pool.mjs TARGET_XLSX [--date YYYY-MM-DD]");
  process.exit(2);
}

const args = process.argv.slice(2);
if (!args.length) usage();
const targetPath = path.resolve(args[0]);
let dateText = new Date().toLocaleDateString("en-CA");
if (args[1] === "--date" && args[2]) dateText = args[2];
else if (args.length > 1) usage();
if (!/^\d{4}-\d{2}-\d{2}$/.test(dateText)) throw new Error("--date must use YYYY-MM-DD");

const scriptDir = path.dirname(new URL(import.meta.url).pathname);
const seedPath = path.resolve(scriptDir, "../assets/company-pool-seed.xlsx");
try {
  await fs.access(targetPath);
  throw new Error(`target already exists; refusing to overwrite: ${targetPath}`);
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const seed = await FileBlob.load(seedPath);
const workbook = await SpreadsheetFile.importXlsx(seed);
const pool = workbook.worksheets.getItem("Company Pool");
const poolEndRow = pool.getUsedRange(true).rowCount;
const ids = pool.getRange(`A4:A${poolEndRow}`).values;
const tiers = pool.getRange(`T4:T${poolEndRow}`).values;
const nextDates = ids.map((row, index) => {
  if (!row[0]) return [null];
  const tier = tiers[index][0];
  const offset = tier === "A_daily" ? 0 : tier === "B_3day" ? 1 + (index % 3) : 1 + (index % 7);
  const date = new Date(`${dateText}T12:00:00`);
  date.setDate(date.getDate() + offset);
  return [date];
});
pool.getRange(`S4:S${poolEndRow}`).values = nextDates;
pool.getRange(`S4:S${poolEndRow}`).setNumberFormat("yyyy-mm-dd");

const runLog = workbook.worksheets.getItem("Run Log");
runLog.getRange("A4:H4").values = [[
  new Date(`${dateText}T12:00:00`), "", "", 0, 0, 0, false,
  "Runtime pool initialized from immutable seed; refresh due rows before recommendation.",
]];
runLog.getRange("A4").setNumberFormat("yyyy-mm-dd");

await fs.mkdir(path.dirname(targetPath), { recursive: true });
const exported = await SpreadsheetFile.exportXlsx(workbook);
await exported.save(targetPath);
console.log(`initialized runtime pool: ${ids.filter((row) => row[0]).length} companies -> ${targetPath}`);
console.log(`schedule date: ${dateText}; Tier A due today, Tier B staggered 3 days, Tier C staggered 7 days`);

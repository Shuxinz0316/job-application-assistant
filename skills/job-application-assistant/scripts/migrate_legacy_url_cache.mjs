#!/usr/bin/env node

/** Migrate the legacy 14-column URL Cache worksheet into the current JSON schema. */

import fs from "node:fs/promises";
import path from "node:path";
import { FileBlob, SpreadsheetFile } from "@oai/artifact-tool";

const scriptDir = path.dirname(new URL(import.meta.url).pathname);
const skillDir = path.resolve(scriptDir, "..");
const args = process.argv.slice(2);

function option(name, fallback) {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
}

function excelDateToIso(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value !== "number") return "";
  const unixMillis = Math.round((value - 25569) * 86400000);
  return new Date(unixMillis).toISOString();
}

function regionScope(category, value) {
  if (category !== "multinational_foreign") return "not_applicable";
  const text = String(value || "").toLowerCase();
  let host = "";
  try { host = new URL(value).hostname.toLowerCase(); } catch { /* empty */ }
  if (host.endsWith(".cn") || /(?:china|zh-cn|cn-zh|china-mainland|location=cn|lc=china)/i.test(text)) return "china";
  if (/(?:skhynixamerica|mbrdna|tmna|north-america|united-states|location=us)/i.test(text)) return "non_china";
  return "global_or_unknown";
}

const workbookPath = path.resolve(option("--workbook", path.join(skillDir, "assets", "company-pool-seed.xlsx")));
const outputPath = path.resolve(option("--output", path.join(skillDir, "assets", "company-url-cache.json")));
const workbook = await SpreadsheetFile.importXlsx(await FileBlob.load(workbookPath));
const poolEndRow = workbook.worksheets.getItem("Company Pool").getUsedRange(true).rowCount;
const cacheEndRow = workbook.worksheets.getItem("URL Cache").getUsedRange(true).rowCount;
const cacheHeader = workbook.worksheets.getItem("URL Cache").getRange("A3:Q3").values[0];
if (cacheHeader[12] !== "discovery_query" || cacheHeader[13] !== "notes" || cacheHeader[14]) {
  throw new Error("Input workbook is not the legacy 14-column URL Cache schema; migration refused.");
}
const categories = new Map(
  workbook.worksheets.getItem("Company Pool").getRange(`A4:D${poolEndRow}`).values
    .filter((row) => row[0])
    .map((row) => [row[0], row[3]]),
);
const legacyRows = workbook.worksheets.getItem("URL Cache").getRange(`A4:N${cacheEndRow}`).values;
const rows = legacyRows.filter((row) => row[0]).map((row) => {
  const canonicalUrl = row[7] || row[4] || row[3] || row[2] || "";
  const oldStatus = row[8] || "candidate_unverified";
  const status = oldStatus === "verified_ats_candidate" ? "reachable_ats_candidate" : oldStatus;
  const scope = regionScope(categories.get(row[0]), canonicalUrl);
  return {
    company_id: row[0] || "",
    company: row[1] || "",
    official_domain: row[2] || "",
    official_careers_url: row[3] || "",
    official_campus_url: row[4] || "",
    current_cycle_url: row[5] || "",
    ats_vendor: row[6] || "",
    canonical_final_url: row[7] || "",
    url_status: status,
    url_verified_at: excelDateToIso(row[9]),
    last_http_status: row[10] || "",
    redirect_target: row[11] || "",
    official_backlink_url: "",
    region_scope: scope,
    china_path_verified: scope === "china" ? "true" : "false",
    discovery_query: row[12] || "",
    notes: oldStatus === "verified_ats_candidate"
      ? `${row[13] || ""} Migrated conservatively: reachable ATS identity only; official-company backlink not yet recorded.`.trim()
      : row[13] || "",
  };
});

await fs.writeFile(outputPath, `${JSON.stringify(rows, null, 2)}\n`, "utf8");
const counts = {};
for (const row of rows) counts[row.url_status] = (counts[row.url_status] || 0) + 1;
console.log(JSON.stringify({ rows: rows.length, status_counts: counts }, null, 2));

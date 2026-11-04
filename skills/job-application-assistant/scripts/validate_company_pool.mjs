#!/usr/bin/env node

import path from "node:path";
import { FileBlob, SpreadsheetFile } from "@oai/artifact-tool";

const scriptDir = path.dirname(new URL(import.meta.url).pathname);
const inputPath = path.resolve(process.argv[2] || path.resolve(scriptDir, "../assets/company-pool-seed.xlsx"));
const workbook = await SpreadsheetFile.importXlsx(await FileBlob.load(inputPath));
const requiredSheets = ["Dashboard", "Company Pool", "Daily Shortlist", "Taxonomy", "URL Cache", "Run Log"];
const inspection = await workbook.inspect({ kind: "workbook,sheet", maxChars: 6000 });
const inspectionText = inspection.ndjson || String(inspection);
for (const sheetName of requiredSheets) {
  if (!inspectionText.includes(`"name":"${sheetName}"`)) throw new Error(`missing required sheet: ${sheetName}`);
}

const pool = workbook.worksheets.getItem("Company Pool");
const cache = workbook.worksheets.getItem("URL Cache");
const poolEndRow = pool.getUsedRange(true).rowCount;
const cacheEndRow = cache.getUsedRange(true).rowCount;
const poolRows = pool.getRange(`A4:I${poolEndRow}`).values.filter((row) => row[0]);
const cacheRows = cache.getRange(`A4:Q${cacheEndRow}`).values.filter((row) => row[0]);
if (poolRows.length < 400 || cacheRows.length !== poolRows.length) throw new Error(`expected matching 400+ rows; pool=${poolRows.length}, cache=${cacheRows.length}`);

const allowedStatuses = new Set(["verified_company_domain", "official_ats_verified", "reachable_ats_candidate", "accessible_candidate", "official_domain_only", "blocked_or_rate_limited", "unreachable", "not_found", "candidate_unverified"]);
const allowedRegionScopes = new Set(["china", "global_or_unknown", "non_china", "not_applicable", "unknown"]);
const riskyParameter = /(?:[?&](?:userid|session(?:id)?|sourcetoken|spread|poc_token|referral|invite|tracking|t)=)/i;
const statusCounts = {};
let cachedCareerCount = 0;
for (const row of cacheRows) {
  const status = row[8];
  if (!allowedStatuses.has(status)) throw new Error(`invalid URL status for ${row[0]}: ${status}`);
  if (!allowedRegionScopes.has(row[13])) throw new Error(`invalid region scope for ${row[0]}: ${row[13]}`);
  if (status === "official_ats_verified" && !row[12]) throw new Error(`official ATS row lacks official backlink: ${row[0]}`);
  statusCounts[status] = (statusCounts[status] || 0) + 1;
  if (row[3]) cachedCareerCount += 1;
  for (const value of [row[2], row[3], row[4], row[5], row[7], row[11], row[12]]) {
    if (typeof value === "string" && riskyParameter.test(value)) throw new Error(`risky URL parameter in ${row[0]}: ${value}`);
  }
}
const poolCareerCount = poolRows.filter((row) => row[7]).length;
if (poolCareerCount !== cachedCareerCount) throw new Error(`Company Pool URL count does not match URL Cache: ${poolCareerCount} vs ${cachedCareerCount}`);

const errorTokens = ["#REF!", "#DIV/0!", "#VALUE!", "#NAME?", "#N/A"];
for (const [sheetName, rangeAddress] of [["Dashboard", "A1:H25"], ["Company Pool", `Y4:Z${poolEndRow}`], ["URL Cache", `A3:Q${cacheEndRow}`]]) {
  const values = workbook.worksheets.getItem(sheetName).getRange(rangeAddress).values;
  for (const row of values) for (const value of row) {
    if (typeof value === "string" && errorTokens.some((token) => value.includes(token))) throw new Error(`formula error in ${sheetName}: ${value}`);
  }
}

console.log(JSON.stringify({ input: inputPath, companies: poolRows.length, cached_career_urls: cachedCareerCount, url_status_counts: statusCounts }));

#!/usr/bin/env node

/**
 * Rebuild the public URL-candidate index from the bundled curated seed plus
 * reproducible public catalogs. This script discovers candidates only; the
 * separate discover_company_urls.mjs verifier decides whether a URL is safe to
 * cache and how strong its evidence is.
 */

import fs from "node:fs/promises";
import path from "node:path";
import { FileBlob, SpreadsheetFile } from "@oai/artifact-tool";

const scriptDir = path.dirname(new URL(import.meta.url).pathname);
const skillDir = path.resolve(scriptDir, "..");
const args = process.argv.slice(2);

function option(name, fallback = "") {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
}

const seedPath = path.resolve(option("--seed", path.join(skillDir, "assets", "company-pool-seed.xlsx")));
const outputPath = path.resolve(option("--output", path.join(skillDir, "assets", "company-url-candidates.json")));
const curatedPath = path.resolve(option("--curated", path.join(skillDir, "assets", "company-url-candidates.json")));
const offline = args.includes("--offline");

const CATALOGS = [
  ...["workday", "eightfold", "greenhouse", "lever", "smartrecruiters", "phenom", "avature", "clinch", "custom"]
    .map((provider) => ({
      kind: "yaml",
      provider,
      source: "https://github.com/strelov1/freehire",
      url: `https://raw.githubusercontent.com/strelov1/freehire/main/sources/${provider}.yml`,
    })),
  {
    kind: "markdown",
    provider: "campus_list",
    source: "https://github.com/namewyf/Campus2026",
    url: "https://raw.githubusercontent.com/namewyf/Campus2026/main/README.md",
  },
  {
    kind: "markdown",
    provider: "campus_list",
    source: "https://github.com/ygbingo/Campus-Recruitment-Website",
    url: "https://raw.githubusercontent.com/ygbingo/Campus-Recruitment-Website/master/README.md",
  },
];

function normalize(value) {
  return String(value || "")
    .normalize("NFKC")
    .toLocaleLowerCase("en")
    .replace(/有限责任公司|股份有限公司|有限公司|集团|控股|公司/g, "")
    .replace(/[^a-z0-9\u3400-\u9fff]+/g, "")
    .trim();
}

function aliases(row) {
  return [row[1], ...String(row[2] || "").split("|")]
    .map(normalize)
    .filter((value) => value.length >= 2);
}

function sanitizeUrl(value) {
  try {
    const url = new URL(value);
    if (!/^#\//.test(url.hash)) url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|spread$|source$|sourcetoken$|ref$|from$|frompage$|track|tracking|referral|referrer|invite|recommend|code$|t$|_k$|poc_token$)/i.test(key)) {
        url.searchParams.delete(key);
      }
    }
    return url.toString();
  } catch {
    return "";
  }
}

function providerUrl(provider, board) {
  if (!board) return "";
  if (provider === "workday") return `https://${board}`;
  if (provider === "eightfold") return `https://${board.split("/")[0]}`;
  if (provider === "greenhouse") return `https://job-boards.greenhouse.io/${board}`;
  if (provider === "lever") return `https://jobs.lever.co/${board}`;
  if (provider === "smartrecruiters") return `https://careers.smartrecruiters.com/${board}`;
  if (["phenom", "avature", "clinch", "custom"].includes(provider)) {
    return board.startsWith("http") ? board : `https://${board}`;
  }
  return "";
}

function parseYamlEntries(text, catalog) {
  const entries = [];
  let company = "";
  for (const line of text.split(/\r?\n/)) {
    const companyMatch = line.match(/^- company:\s*["']?(.*?)["']?\s*$/);
    if (companyMatch) {
      company = companyMatch[1];
      continue;
    }
    const boardMatch = line.match(/^\s+board:\s*["']?(.*?)["']?\s*$/);
    if (!company || !boardMatch) continue;
    const url = sanitizeUrl(providerUrl(catalog.provider, boardMatch[1]));
    if (url) entries.push({ company, url, provider: catalog.provider, source: catalog.source });
    company = "";
  }
  return entries;
}

function parseMarkdownEntries(text, catalog) {
  const entries = [];
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\|?\s*([^|]+?)\s*\|[^\n]*?\]\((https?:\/\/[^)]+)\)/);
    if (!match) continue;
    const url = sanitizeUrl(match[2].replaceAll("&amp;", "&"));
    if (!url) continue;
    entries.push({
      company: match[1].replace(/实习|校招|旅行|控股|集团/g, "").trim(),
      url,
      provider: catalog.provider,
      source: catalog.source,
    });
  }
  return entries;
}

async function fetchText(url, timeoutMs = 20000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      redirect: "follow",
      signal: controller.signal,
      headers: { "user-agent": "JobApplicationAssistant/1.0 public-catalog refresh" },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.text();
  } finally {
    clearTimeout(timeout);
  }
}

async function readJsonIfPresent(filePath, fallback) {
  try {
    return JSON.parse(await fs.readFile(filePath, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return fallback;
    throw error;
  }
}

const workbook = await SpreadsheetFile.importXlsx(await FileBlob.load(seedPath));
const poolSheet = workbook.worksheets.getItem("Company Pool");
const poolEndRow = poolSheet.getUsedRange(true).rowCount;
const rows = poolSheet
  .getRange(`A4:C${poolEndRow}`)
  .values
  .filter((row) => row[0]);

const curated = await readJsonIfPresent(curatedPath, []);
const curatedById = new Map(curated.map((row) => [row.company_id, row.candidates || []]));
const entries = [];
const catalogResults = [];

if (!offline) {
  for (const catalog of CATALOGS) {
    try {
      const text = await fetchText(catalog.url);
      const parsed = catalog.kind === "yaml"
        ? parseYamlEntries(text, catalog)
        : parseMarkdownEntries(text, catalog);
      entries.push(...parsed);
      catalogResults.push({ source: catalog.source, provider: catalog.provider, status: "ok", entries: parsed.length });
    } catch (error) {
      catalogResults.push({ source: catalog.source, provider: catalog.provider, status: "error", error: String(error.message || error) });
    }
  }
}

const output = [];
for (const row of rows) {
  const terms = new Set(aliases(row));
  const matched = [
    ...(curatedById.get(row[0]) || []),
    ...entries.filter((entry) => terms.has(normalize(entry.company))),
  ];
  const deduped = new Map();
  for (const item of matched) {
    const url = sanitizeUrl(item.url);
    if (!url || deduped.has(url)) continue;
    deduped.set(url, { ...item, url });
  }
  const choices = [...deduped.values()].sort((left, right) => {
    const leftCampus = /campus|校招|student|graduate|university|talent/i.test(left.url) || left.provider === "campus_list";
    const rightCampus = /campus|校招|student|graduate|university|talent/i.test(right.url) || right.provider === "campus_list";
    return Number(rightCampus) - Number(leftCampus);
  });
  if (choices.length) {
    output.push({ company_id: row[0], company: row[1], candidates: choices.slice(0, 8) });
  }
}

await fs.mkdir(path.dirname(outputPath), { recursive: true });
await fs.writeFile(outputPath, `${JSON.stringify(output, null, 2)}\n`, "utf8");
console.log(JSON.stringify({
  seed_rows: rows.length,
  curated_companies: curated.length,
  public_entries: entries.length,
  matched_companies: output.length,
  offline,
  catalogs: catalogResults,
}, null, 2));

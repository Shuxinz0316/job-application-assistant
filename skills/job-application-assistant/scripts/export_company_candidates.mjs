#!/usr/bin/env node

/**
 * Export a non-sensitive candidate-universe CSV from the runtime company pool.
 * An optional assessment CSV supplies only job-relevant eligibility and fit
 * fields. Rows without an explicit `hard_eligibility=pass` remain ineligible
 * for the downstream recommendation gate.
 */

import fs from "node:fs/promises";
import path from "node:path";
import { FileBlob, SpreadsheetFile } from "@oai/artifact-tool";

const args = process.argv.slice(2);

function option(name, fallback = "") {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
}

const inputPath = path.resolve(option("--input", args[0] || "company-pool.xlsx"));
const outputPath = path.resolve(option("--output", args[1] || "company-candidates.csv"));
const assessmentPath = option("--assessment");
const cycle = option("--cycle", "autumn");
if (!["autumn", "spring"].includes(cycle)) throw new Error("--cycle must be autumn or spring");

const OUTPUT_COLUMNS = [
  "company_id", "company", "company_aliases", "company_category", "quality_basis",
  "active_flag", "hard_eligibility", "likely_role_families", "base_locations",
  "recruiting_cycle", "opening_status", "opening_date", "opening_window_end",
  "opening_date_basis", "official_careers_url", "official_recruiting_url",
  "source_url", "source_confidence", "evidence_checked_at", "next_check_date",
  "resume_fit_score", "timing_score", "fit_reason", "notes",
];
const ASSESSMENT_COLUMNS = new Set([
  "company_id", "hard_eligibility", "resume_fit_score", "timing_score", "fit_reason", "notes",
]);
const SENSITIVE_COLUMN_RE = /(?:phone|mobile|email|address|national.?id|id.?card|passport|family|gender|birth|ethnicity|religion)/i;

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') quoted = false;
      else field += character;
    } else if (character === '"') quoted = true;
    else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n") {
      row.push(field.replace(/\r$/, ""));
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      field = "";
    } else field += character;
  }
  if (field || row.length) {
    row.push(field.replace(/\r$/, ""));
    rows.push(row);
  }
  if (!rows.length) return [];
  const headers = rows[0].map((value) => value.trim());
  return rows.slice(1).map((values) => Object.fromEntries(headers.map((header, index) => [header, values[index] || ""])));
}

function csvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function isoDate(value) {
  if (!value) return "";
  if (typeof value === "number") {
    return new Date(Math.round((value - 25569) * 86400000)).toISOString().slice(0, 10);
  }
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function textValue(value) {
  if (value === true) return "true";
  if (value === false) return "false";
  return value === null || value === undefined ? "" : String(value);
}

const assessmentById = new Map();
if (assessmentPath) {
  const assessmentText = await fs.readFile(path.resolve(assessmentPath), "utf8");
  const headerNames = assessmentText.split(/\r?\n/, 1)[0].split(",").map((value) => value.replaceAll('"', "").trim());
  if (headerNames.some((name) => SENSITIVE_COLUMN_RE.test(name))) {
    throw new Error("Assessment CSV contains a sensitive-data column; use only job-relevant fit fields.");
  }
  for (const name of headerNames) {
    if (name && !ASSESSMENT_COLUMNS.has(name)) throw new Error(`Unsupported assessment column: ${name}`);
  }
  const assessmentRows = parseCsv(assessmentText);
  for (const row of assessmentRows) {
    if (!row.company_id) throw new Error("Every assessment row requires company_id");
    assessmentById.set(row.company_id, row);
  }
}

const workbook = await SpreadsheetFile.importXlsx(await FileBlob.load(inputPath));
const sheet = workbook.worksheets.getItem("Company Pool");
const headers = sheet.getRange("A3:AB3").values[0];
const headerIndex = new Map(headers.map((header, index) => [header, index]));
const requiredHeaders = [
  "company_id", "company", "company_aliases", "company_category", "quality_basis",
  "official_careers_url", "official_campus_url", `${cycle}_status`, `${cycle}_open_date`,
  `${cycle}_deadline`, "status_evidence_url", "status_evidence_checked_at", "last_checked_at",
  "next_check_date", "source_confidence", "likely_role_families", "base_locations",
  "active_flag", "review_notes",
];
for (const header of requiredHeaders) {
  if (!headerIndex.has(header)) throw new Error(`Company Pool is missing required column: ${header}`);
}
const value = (row, header) => row[headerIndex.get(header)];
const poolEndRow = sheet.getUsedRange(true).rowCount;
const poolRows = sheet.getRange(`A4:AB${poolEndRow}`).values.filter((row) => value(row, "company_id"));
const outputRows = poolRows.map((row) => {
  const companyId = textValue(value(row, "company_id"));
  const assessment = assessmentById.get(companyId) || {};
  const sourceConfidence = textValue(value(row, "source_confidence"));
  const openingDate = isoDate(value(row, `${cycle}_open_date`));
  return {
    company_id: companyId,
    company: textValue(value(row, "company")),
    company_aliases: textValue(value(row, "company_aliases")),
    company_category: textValue(value(row, "company_category")),
    quality_basis: textValue(value(row, "quality_basis")),
    active_flag: textValue(value(row, "active_flag")),
    hard_eligibility: assessment.hard_eligibility || "review_required",
    likely_role_families: textValue(value(row, "likely_role_families")),
    base_locations: textValue(value(row, "base_locations")),
    recruiting_cycle: cycle,
    opening_status: textValue(value(row, `${cycle}_status`)),
    opening_date: openingDate,
    opening_window_end: isoDate(value(row, `${cycle}_deadline`)),
    opening_date_basis: openingDate ? sourceConfidence : "",
    official_careers_url: textValue(value(row, "official_careers_url")),
    official_recruiting_url: textValue(value(row, "official_campus_url")) || textValue(value(row, "official_careers_url")),
    source_url: textValue(value(row, "status_evidence_url")),
    source_confidence: sourceConfidence,
    evidence_checked_at: isoDate(value(row, "status_evidence_checked_at")) || isoDate(value(row, "last_checked_at")),
    next_check_date: isoDate(value(row, "next_check_date")),
    resume_fit_score: assessment.resume_fit_score || "",
    timing_score: assessment.timing_score || "",
    fit_reason: assessment.fit_reason || "",
    notes: assessment.notes || textValue(value(row, "review_notes")),
  };
});

const csv = [
  OUTPUT_COLUMNS.join(","),
  ...outputRows.map((row) => OUTPUT_COLUMNS.map((column) => csvCell(row[column])).join(",")),
].join("\n");
await fs.mkdir(path.dirname(outputPath), { recursive: true });
await fs.writeFile(outputPath, `${csv}\n`, "utf8");
console.log(JSON.stringify({ input: inputPath, output: outputPath, cycle, rows: outputRows.length, assessed_rows: assessmentById.size }));

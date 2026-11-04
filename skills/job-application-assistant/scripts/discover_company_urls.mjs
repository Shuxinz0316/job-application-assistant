#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";
import { FileBlob, SpreadsheetFile } from "@oai/artifact-tool";

const scriptDir = path.dirname(new URL(import.meta.url).pathname);
const skillDir = path.resolve(scriptDir, "..");
const seedPath = path.join(skillDir, "assets", "company-pool-seed.xlsx");
const defaultOutput = path.join(skillDir, "assets", "company-url-cache.json");
const candidatePath = path.join(skillDir, "assets", "company-url-candidates.json");
const args = process.argv.slice(2);

function option(name, fallback) {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
}

const outputPath = path.resolve(option("--output", defaultOutput));
const limit = Number(option("--limit", "500"));
const concurrency = Math.max(1, Math.min(6, Number(option("--concurrency", "4"))));
const force = args.includes("--force");
const seedOnly = args.includes("--seed-only");
const checkedAt = new Date().toISOString();

const ATS_HOSTS = [
  "myworkdayjobs.com", "workdayjobs.com", "successfactors.com", "taleo.net",
  "oraclecloud.com", "greenhouse.io", "lever.co", "smartrecruiters.com",
  "phenom.com", "avature.net", "eightfold.ai", "apply.careers.microsoft.com", "zhiye.com", "hotjob.cn", "mokahr.com",
  "51job.com", "jobs2web.com",
];
const EXCLUDED_HOSTS = [
  "bing.com", "zhipin.com", "liepin.com", "nowcoder.com",
  "zhihu.com", "yingjiesheng.com",
  "shixiseng.com", "wikipedia.org", "sasac.gov.cn",
  "2345.com", "indeed.com", "glassdoor.com", "linkedin.com", "builtin.com",
  "ziprecruiter.com", "theladders.com", "facebook.com", "youtube.com",
  "trustpilot.com", "yahoo.com", "careerjet.com", "jooble.org",
];
const CAREER_RE = /招聘|校招|校园|人才|加入我们|career|careers|jobs|job search|join us|employment|graduate|student|early career|talent/i;
const CAMPUS_RE = /校招|校园|应届|实习|campus|graduate|student|early career|intern/i;
const CYCLE_RE = /2026|2027|秋招|春招|autumn|spring/i;

function decodeEntities(value) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function stripTags(value) {
  return decodeEntities(value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}

function decodeBingUrl(value) {
  try {
    const parsed = new URL(decodeEntities(value));
    if (!parsed.hostname.endsWith("bing.com")) return parsed.toString();
    const encoded = parsed.searchParams.get("u");
    if (!encoded?.startsWith("a1")) return "";
    const raw = encoded.slice(2).replaceAll("-", "+").replaceAll("_", "/");
    return Buffer.from(raw, "base64").toString("utf8");
  } catch {
    return "";
  }
}

function cleanUrl(value) {
  try {
    const url = new URL(value);
    if (!/^#\//.test(url.hash)) url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|spread$|source$|sourcetoken$|ref$|from$|frompage$|track|tracking|referral|referrer|invite|recommend|code$|t$|_k$)/i.test(key)) {
        url.searchParams.delete(key);
      }
    }
    return url.toString();
  } catch {
    return "";
  }
}

function baseHost(hostname) {
  return hostname.toLowerCase().replace(/^www\./, "");
}

function isAts(hostname) {
  const host = baseHost(hostname);
  return ATS_HOSTS.some((item) => host === item || host.endsWith(`.${item}`));
}

function isExcluded(hostname) {
  const host = baseHost(hostname);
  return EXCLUDED_HOSTS.some((item) => host === item || host.endsWith(`.${item}`)) || host.endsWith(".edu.cn");
}

function atsVendor(hostname) {
  const host = baseHost(hostname);
  if (host.includes("workday")) return "Workday";
  if (host.includes("successfactors")) return "SAP SuccessFactors";
  if (host.includes("zhiye.com")) return "Beisen Zhiye";
  if (host.includes("hotjob.cn")) return "Hotjob";
  if (host.includes("mokahr.com")) return "Moka";
  if (host.includes("51job.com")) return "51job hosted campaign";
  if (host.includes("oraclecloud.com") || host.includes("taleo.net")) return "Oracle Recruiting";
  if (host.includes("greenhouse.io")) return "Greenhouse";
  if (host.includes("lever.co")) return "Lever";
  if (host.includes("smartrecruiters.com")) return "SmartRecruiters";
  if (host.includes("phenom.com")) return "Phenom";
  if (host.includes("avature.net")) return "Avature";
  if (host.includes("eightfold.ai") || host === "apply.careers.microsoft.com") return "Eightfold AI";
  return "custom/company-hosted";
}

function regionScope(category, value) {
  if (category !== "multinational_foreign") return "not_applicable";
  const text = String(value || "").toLowerCase();
  let parsed;
  try { parsed = new URL(value); } catch { parsed = null; }
  const host = parsed?.hostname.toLowerCase() || "";
  if (host.endsWith(".cn") || /(?:china|zh-cn|cn-zh|china-mainland|location=cn|lc=china)/i.test(text)) return "china";
  if (/(?:skhynixamerica|mbrdna|tmna|north-america|united-states|location=us)/i.test(text)) return "non_china";
  return "global_or_unknown";
}

function identityTerms(company, aliases) {
  const values = [company, ...String(aliases || "").split("|")]
    .map((value) => value.trim())
    .filter(Boolean);
  const stripped = company
    .replace(/[（(].*?[）)]/g, "")
    .replace(/有限责任公司|股份有限公司|有限公司|集团|控股|公司/g, "")
    .trim();
  if (stripped.length >= 2) values.push(stripped);
  if (/^[A-Za-z0-9 .&+'-]+$/.test(company)) {
    const first = company.split(/[ .&+'-]+/).find((part) => part.length >= 3 && !/^(group|holding|technology|technologies|international)$/i.test(part));
    if (first) values.push(first);
  }
  return [...new Set(values.map((value) => value.toLocaleLowerCase("en")))];
}

function identityMatches(text, terms) {
  const haystack = text.toLocaleLowerCase("en");
  return terms.some((term) => term.length >= 2 && haystack.includes(term));
}

function scoreResult(url, title, company, aliases) {
  let parsed;
  try { parsed = new URL(url); } catch { return null; }
  if (!/^https?:$/.test(parsed.protocol) || isExcluded(parsed.hostname)) return null;
  const terms = identityTerms(company, aliases);
  const combined = `${title} ${parsed.hostname} ${parsed.pathname}`;
  const hostText = baseHost(parsed.hostname);
  let score = 0;
  if (CAREER_RE.test(combined)) score += 7;
  if (CAMPUS_RE.test(combined)) score += 2;
  if (identityMatches(combined, terms)) score += 6;
  if (terms.some((term) => /^[a-z0-9]+$/i.test(term) && term.length >= 3 && hostText.includes(term))) score += 4;
  if (/官网|官方网站|official website|集团|company/i.test(title)) score += 3;
  if (isAts(parsed.hostname)) score += 2;
  if (parsed.pathname === "/") score += 1;
  if (/\.pdf$/i.test(parsed.pathname)) score -= 6;
  return { url, title, score, isAts: isAts(parsed.hostname) };
}

function decodeSerializedString(value) {
  try { return JSON.parse(`"${value}"`); } catch { return value.replaceAll("\\/", "/"); }
}

function parseBraveResults(html, company, aliases) {
  const results = [];
  for (const match of html.matchAll(/title:"((?:\\.|[^"])*)",url:"((?:\\.|[^"])*)"/g)) {
    const title = decodeSerializedString(match[1]);
    const decoded = cleanUrl(decodeSerializedString(match[2]));
    if (!decoded) continue;
    const scored = scoreResult(decoded, title, company, aliases);
    if (scored) results.push(scored);
  }
  const deduped = new Map();
  for (const item of results.sort((a, b) => b.score - a.score)) {
    if (!deduped.has(item.url)) deduped.set(item.url, item);
  }
  return [...deduped.values()];
}

function parseResults(html, company, aliases) {
  const terms = identityTerms(company, aliases);
  const blocks = html.match(/<li class="b_algo"[\s\S]*?<\/li>/g) || [];
  const results = [];
  for (const block of blocks) {
    const heading = block.match(/<h2[^>]*>[\s\S]*?<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!heading) continue;
    const decoded = cleanUrl(decodeBingUrl(heading[1]) || heading[1]);
    if (!decoded) continue;
    let parsed;
    try { parsed = new URL(decoded); } catch { continue; }
    if (!/^https?:$/.test(parsed.protocol) || isExcluded(parsed.hostname)) continue;
    const title = stripTags(heading[2]);
    const cite = stripTags(block.match(/<cite[^>]*>([\s\S]*?)<\/cite>/i)?.[1] || "");
    const scored = scoreResult(decoded, `${title} ${cite}`, company, aliases);
    if (scored) results.push(scored);
  }
  const deduped = new Map();
  for (const item of results.sort((a, b) => b.score - a.score)) {
    if (!deduped.has(item.url)) deduped.set(item.url, item);
  }
  return [...deduped.values()];
}

function extractCareerLinks(html, baseUrl, company, aliases) {
  const terms = identityTerms(company, aliases);
  const links = [];
  for (const match of html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let resolved;
    try { resolved = cleanUrl(new URL(decodeEntities(match[1]), baseUrl).toString()); } catch { continue; }
    if (!resolved) continue;
    let parsed;
    try { parsed = new URL(resolved); } catch { continue; }
    if (!/^https?:$/.test(parsed.protocol) || isExcluded(parsed.hostname)) continue;
    const title = stripTags(match[2]);
    const combined = `${title} ${resolved}`;
    if (!CAREER_RE.test(combined)) continue;
    let score = 8;
    if (CAMPUS_RE.test(combined)) score += 3;
    if (identityMatches(combined, terms)) score += 2;
    if (isAts(parsed.hostname)) score += 1;
    links.push({ url: resolved, title, score, isAts: isAts(parsed.hostname), officialBacklinkUrl: baseUrl });
  }
  return links.sort((a, b) => b.score - a.score);
}

async function fetchText(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "user-agent": "Mozilla/5.0 (compatible; JobApplicationAssistant/1.0; public URL verification)",
        "accept-language": "zh-CN,zh;q=0.9,en;q=0.7",
      },
    });
    const contentType = response.headers.get("content-type") || "";
    const text = contentType.includes("text") || contentType.includes("html")
      ? (await response.text()).slice(0, 250000)
      : "";
    return { status: response.status, finalUrl: cleanUrl(response.url), text };
  } catch (error) {
    return { status: 0, finalUrl: "", text: "", error: error.name || "fetch_error" };
  } finally {
    clearTimeout(timeout);
  }
}

async function discover(companyRow, seededCandidates = []) {
  const [companyId, company, aliases, category] = companyRow;
  const aliasValues = String(aliases || "").split("|").map((value) => value.trim()).filter(Boolean);
  const strippedCompany = company.replace(/[（(].*?[）)]/g, "").replace(/有限责任公司|股份有限公司|有限公司|集团|控股|公司/g, "").trim();
  const searchName = aliasValues.find((value) => /[\u3400-\u9fff]/.test(value)) || strippedCompany || company;
  const primaryQuery = category === "multinational_foreign"
    ? `${company} careers official`
    : `${searchName} 招聘 官方`;
  const englishAlias = aliasValues.find((value) => /^[A-Za-z0-9 .&+'-]+$/.test(value));
  const queries = [primaryQuery];
  if (category !== "multinational_foreign") queries.push(`${searchName} 校园招聘`);
  if (englishAlias) queries.push(`${englishAlias} careers official`);
  let candidates = seededCandidates.map((item) => {
    const url = cleanUrl(item.url);
    const descriptor = item.provider === "campus_list" ? "招聘 careers 校招 campus" : "招聘 careers";
    const scored = scoreResult(url, `${company} ${item.provider || ""} ${descriptor}`, company, aliases);
    return scored ? { ...scored, score: scored.score + 20, discoverySource: item.source || "seeded_public_catalog" } : null;
  }).filter(Boolean);
  let searchStatus = 0;
  let usedQuery = seededCandidates.length ? `seeded:${seededCandidates[0].source || "public_catalog"}` : primaryQuery;
  for (const query of candidates.length || seedOnly ? [] : [...new Set(queries)]) {
    const searchUrl = `https://search.brave.com/search?q=${encodeURIComponent(query)}&source=web`;
    const search = await fetchText(searchUrl, 20000);
    searchStatus = search.status || searchStatus;
    let found = parseBraveResults(search.text, company, aliases);
    if (!found.length) {
      const fallbackUrl = `https://www.bing.com/search?q=${encodeURIComponent(query)}&setlang=zh-cn&count=10`;
      const fallback = await fetchText(fallbackUrl, 20000);
      searchStatus = fallback.status || searchStatus;
      found = parseResults(fallback.text, company, aliases);
    }
    candidates = [...candidates, ...found].sort((a, b) => b.score - a.score);
    usedQuery = query;
    if (candidates.some((item) => item.score >= 10 && CAREER_RE.test(`${item.title} ${item.url}`))) break;
  }
  const candidateMap = new Map();
  for (const item of candidates) if (!candidateMap.has(item.url)) candidateMap.set(item.url, item);
  candidates = [...candidateMap.values()].sort((a, b) => b.score - a.score);
  const officialCandidate = candidates.find((item) => !item.isAts && item.score >= 8) || null;
  let officialCheck = null;
  let extractedLinks = [];
  if (officialCandidate) {
    officialCheck = await fetchText(officialCandidate.url);
    if (officialCheck.status >= 200 && officialCheck.status < 400) {
      extractedLinks = extractCareerLinks(officialCheck.text, officialCheck.finalUrl || officialCandidate.url, company, aliases);
    }
  }
  const backlinkByUrl = new Map(
    extractedLinks
      .filter((item) => item.officialBacklinkUrl)
      .map((item) => [cleanUrl(item.url), item.officialBacklinkUrl]),
  );
  const candidatesWithBacklinks = candidates.map((item) => ({
    ...item,
    officialBacklinkUrl: item.officialBacklinkUrl || backlinkByUrl.get(cleanUrl(item.url)) || "",
  }));
  const combinedCandidates = [...candidatesWithBacklinks, ...extractedLinks].sort((a, b) => b.score - a.score);
  const career = combinedCandidates.find((item) => item.score >= 8 && CAREER_RE.test(`${item.title} ${item.url}`)) || null;
  const campus = combinedCandidates.find((item) => item.score >= 8 && CAMPUS_RE.test(`${item.title} ${item.url}`)) || null;
  const cycle = combinedCandidates.find((item) => item.score >= 8 && CYCLE_RE.test(`${item.title} ${item.url}`) && CAMPUS_RE.test(`${item.title} ${item.url}`)) || null;

  if (!career) {
    let officialDomain = "";
    if (officialCandidate) {
      try {
        const parsedOfficial = new URL(officialCheck?.finalUrl || officialCandidate.url);
        officialDomain = `${parsedOfficial.protocol}//${parsedOfficial.host}/`;
      } catch { officialDomain = ""; }
    }
    return {
      company_id: companyId, company, official_domain: officialDomain, official_careers_url: "",
      official_campus_url: "", current_cycle_url: "", ats_vendor: "", canonical_final_url: "",
      url_status: officialDomain ? "official_domain_only" : "not_found", url_verified_at: "", last_http_status: officialCheck?.status || searchStatus || "",
      redirect_target: "", official_backlink_url: "", region_scope: category === "multinational_foreign" ? "unknown" : "not_applicable", china_path_verified: "",
      discovery_query: usedQuery, notes: officialDomain ? "Official-domain candidate found, but no acceptable recruiting link was discovered; manual review required." : "No acceptable career candidate found in automated search or public discovery catalogs; manual official-source review required.",
    };
  }

  const check = await fetchText(career.url);
  let parsed;
  try { parsed = new URL(check.finalUrl || career.url); } catch { parsed = null; }
  const host = parsed?.hostname || "";
  const terms = identityTerms(company, aliases);
  const identity = identityMatches(`${career.url} ${check.text.slice(0, 100000)}`, terms);
  const careerSignal = CAREER_RE.test(`${career.title} ${career.url} ${check.text.slice(0, 100000)}`);
  const accessible = check.status >= 200 && check.status < 400;
  const hostedAts = host ? isAts(host) : career.isAts;
  const officialBacklinkUrl = career.officialBacklinkUrl || "";
  let urlStatus = "candidate_unverified";
  if (accessible && identity && careerSignal) {
    urlStatus = hostedAts
      ? officialBacklinkUrl ? "official_ats_verified" : "reachable_ats_candidate"
      : "verified_company_domain";
  }
  else if (!accessible) urlStatus = check.status === 403 || check.status === 429 ? "blocked_or_rate_limited" : "unreachable";
  else if (accessible) urlStatus = "accessible_candidate";

  let officialDomain = host && !hostedAts ? `${parsed.protocol}//${parsed.host}/` : "";
  if (!officialDomain && officialCandidate) {
    try {
      const parsedOfficial = new URL(officialCheck?.finalUrl || officialCandidate.url);
      officialDomain = `${parsedOfficial.protocol}//${parsedOfficial.host}/`;
    } catch { officialDomain = ""; }
  }
  return {
    company_id: companyId,
    company,
    official_domain: officialDomain,
    official_careers_url: career.url,
    official_campus_url: campus?.url || "",
    current_cycle_url: cycle?.url || "",
    ats_vendor: host ? atsVendor(host) : "",
    canonical_final_url: check.finalUrl || career.url,
    url_status: urlStatus,
    url_verified_at: ["verified_company_domain", "official_ats_verified", "reachable_ats_candidate"].includes(urlStatus) ? checkedAt : "",
    last_http_status: check.status || "",
    redirect_target: check.finalUrl && check.finalUrl !== career.url ? check.finalUrl : "",
    official_backlink_url: officialBacklinkUrl,
    region_scope: regionScope(category, `${check.finalUrl || career.url}`),
    china_path_verified: category === "multinational_foreign" ? regionScope(category, `${check.finalUrl || career.url}`) === "china" : "",
    discovery_query: usedQuery,
    notes: hostedAts
      ? officialBacklinkUrl
        ? "ATS page was discovered from a live official-company recruiting page; revalidate the backlink and region scope when stale."
        : "Reachable ATS candidate only; runtime must confirm an official company page links this recruiting identity before use."
      : seededCandidates.length
        ? `Discovered through a public campus/ATS catalog (${seededCandidates[0].source || "source recorded in candidate cache"}) and page-checked; runtime should revalidate when stale or redirected.`
        : "Automated search and page-identity check; runtime should revalidate when stale or redirected.",
  };
}

async function main() {
  let existing = [];
  if (!force) {
    try { existing = JSON.parse(await fs.readFile(outputPath, "utf8")); } catch { existing = []; }
  }
  const cache = new Map(existing.map((row) => [row.company_id, row]));
  let candidateRows = [];
  try { candidateRows = JSON.parse(await fs.readFile(candidatePath, "utf8")); } catch { candidateRows = []; }
  const candidatesById = new Map(candidateRows.map((row) => [row.company_id, row.candidates || []]));
  const workbook = await SpreadsheetFile.importXlsx(await FileBlob.load(seedPath));
  const poolSheet = workbook.worksheets.getItem("Company Pool");
  const poolEndRow = poolSheet.getUsedRange(true).rowCount;
  const rows = poolSheet.getRange(`A4:D${poolEndRow}`).values
    .filter((row) => row[0] && row[1])
    .slice(0, Number.isFinite(limit) ? limit : 500);
  const pending = rows.filter((row) => force || !cache.has(row[0]));
  let cursor = 0;
  let completed = 0;
  let consecutiveNotFound = 0;

  async function worker() {
    while (cursor < pending.length) {
      const index = cursor++;
      const row = pending[index];
      const result = await discover(row, candidatesById.get(row[0]) || []);
      cache.set(result.company_id, result);
      completed += 1;
      consecutiveNotFound = result.url_status === "not_found" ? consecutiveNotFound + 1 : 0;
      if (completed % 10 === 0 || completed === pending.length) {
        const ordered = rows.map((item) => cache.get(item[0])).filter(Boolean);
        await fs.mkdir(path.dirname(outputPath), { recursive: true });
        await fs.writeFile(outputPath, `${JSON.stringify(ordered, null, 2)}\n`, "utf8");
        console.log(`progress ${completed}/${pending.length}; cache rows ${ordered.length}`);
      }
      if (!seedOnly && consecutiveNotFound >= 25) throw new Error("search appears blocked or degraded after 25 consecutive empty results; stop for manual review");
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, pending.length || 1) }, () => worker()));
  const ordered = rows.map((row) => cache.get(row[0])).filter(Boolean);
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, `${JSON.stringify(ordered, null, 2)}\n`, "utf8");
  const counts = ordered.reduce((acc, row) => {
    acc[row.url_status] = (acc[row.url_status] || 0) + 1;
    return acc;
  }, {});
  console.log(JSON.stringify({ rows: ordered.length, status_counts: counts }));
}

await main();

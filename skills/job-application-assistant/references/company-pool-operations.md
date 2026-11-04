# Company-pool operations

Read this reference when initializing or updating the company-pool workbook or building the daily shortlist.

## Contents

- [Seed asset and runtime ownership](#seed-asset-and-runtime-ownership)
- [First-run schedule initialization](#first-run-schedule-initialization)
- [New-day refresh trigger](#new-day-refresh-trigger)
- [URL-cache hit and expiry rules](#url-cache-hit-and-expiry-rules)
- [Evidence-backed row update](#evidence-backed-row-update)
- [Tier and next-check rules](#tier-and-next-check-rules)
- [Daily shortlist gates](#daily-shortlist-gates)
- [Daily ranking](#daily-ranking)
- [Run log](#run-log)
- [Pool maintenance](#pool-maintenance)

## Seed asset and runtime ownership

The skill includes `assets/company-pool-seed.xlsx` with 410 bootstrap candidates:

- 108 `chinese_listed` candidates;
- 102 `multinational_foreign` candidates;
- 100 `unicorn_high_growth` candidates.
- 100 `state_owned_enterprise` candidates.

The seed is coverage, not current truth. Every seed row begins with `unknown` recruiting status and `unverified_seed` confidence. Company category, listing status, ownership, quality, China hiring presence, official URLs, and recruiting dates can change and must be verified.

The seed also contains a `URL Cache` sheet. It may preload verified company-domain entries, ATS candidates discovered from public catalogs, and explicit `not_found` rows. The cache reduces repeated discovery calls; it never establishes that a recruiting cycle is currently open.

Never edit the seed asset during normal use. Keep the runtime copy outside the installed skill, preferably next to the timeline:

```text
job-search-data/
  application-timeline.csv
  company-pool.xlsx
```

If no runtime copy exists, run `scripts/init_company_pool.mjs TARGET_XLSX` or copy the seed and initialize its schedule with a spreadsheet tool. The script refuses to overwrite an existing target. Do not overwrite an existing runtime copy without explicit user approval.

## First-run schedule initialization

Use local calendar dates and distribute rows deterministically so the first day does not trigger hundreds of website checks:

- `A_daily`: `next_check_date = today`;
- `B_3day`: distribute evenly across `today + 1` through `today + 3`;
- `C_weekly`: distribute evenly across `today + 1` through `today + 7`.

Preserve the seed's stable `company_id`. Record the initialization in `Run Log` without candidate data.

The default seed has 80 Tier A, 160 Tier B, and 170 Tier C rows. Tier assignment is a starting point and must adapt to the designated resume, preferences, timing, and evidence.

## New-day refresh trigger

Read the newest `run_date` in `Run Log`. Refresh when no row exists for today's local date. Multiple invocations on the same day reuse the completed refresh unless the resume, preferences, named target, or official evidence materially changes.

A named-employer application is a separate fast path: check the timeline and refresh only the target company's URL/status row, then proceed to the portal. Do not block that application on the unrelated 400+ company refresh or daily shortlist. Run the broader refresh later only when the user requests discovery/recommendations.

Build the refresh batch from:

1. every active row with blank or due `next_check_date`;
2. every company currently marked `open`;
3. every `upcoming_confirmed` company opening within 21 days;
4. any company explicitly named by the user;
5. any row with a broken official URL, conflicting evidence, stale category, or suspected corporate-status change.

Do not refresh the entire 400+ row pool every day. This adds latency, increases anti-bot risk, and rarely improves the shortlist. Complete a full calibration of all active rows once per 7-day window.

## URL-cache hit and expiry rules

Before running a search query, match by stable `company_id` and inspect `URL Cache`:

1. Prefer `canonical_final_url`, then `official_campus_url`, then `official_careers_url`.
2. Reject any URL containing login state, `userId`, session identifiers, one-time tokens, referral codes, or candidate-specific tracking.
3. Run a lightweight request or browser inspection to confirm HTTPS, final redirect, employer identity, and recruiting-page purpose.
4. Use `verified_company_domain` for up to 60 days and `official_ats_verified` for up to 30 days as discovery shortcuts. Treat `reachable_ats_candidate` as a seven-day lead that still requires an official-company backlink check.
5. Recheck a current-cycle deep link daily while its season is active. Retry `blocked_or_rate_limited` and `unreachable` after 3 days; retry `official_domain_only` after 7 days.
6. Fall back to the official-source discovery hierarchy whenever identity conflicts, the page disappears, or the cached row is stale.

Update `canonical_final_url`, `redirect_target`, `last_http_status`, `url_status`, and `url_verified_at` after checks. Do not erase a prior URL on a transient failure; downgrade its status and explain the result in `notes`.

Public GitHub lists or ATS catalogs may seed candidates, but they remain discovery evidence. A candidate becomes reusable only after live page and employer-identity checks; ATS candidates become `official_ats_verified` only after recording an official-company backlink. For multinational employers, also verify that the cached route covers China rather than a US-only or unrelated regional board.

## Evidence-backed row update

Use the evidence hierarchy in `company-discovery.md`. For every checked company update:

- official careers and campus URLs when found;
- autumn and spring status separately;
- confirmed opening and deadline dates only when the official source states them;
- `status_evidence_url` and `status_evidence_checked_at`;
- `last_checked_at` even when the result remains `unknown`;
- `source_confidence`;
- observed role families and base locations;
- `quality_verified_at` when category qualification is rechecked;
- `review_notes` for conflicts, inaccessible pages, estimates, or material changes.

Do not clear a previously verified URL or date merely because one page failed to load. Retain the old value, downgrade confidence or status when appropriate, and explain the failure in `review_notes`.

## Tier and next-check rules

After each check, assign the next date from the row's current tier:

- `A_daily`: next local day;
- `B_3day`: three local days later;
- `C_weekly`: seven local days later.

Promote to `A_daily` when the company is open, has an officially confirmed opening within 21 days, is explicitly selected by the user, or ranks near the top for the current resume. Demote only after the relevant cycle closes or the timing/fit basis no longer applies.

If a website blocks automated inspection or requires authentication, do not bypass the control. Use an accessible official announcement, request a user handoff, or keep the status `unknown` with a note.

## Daily shortlist gates

Before scoring, exclude or separate:

- inactive or unverifiable employers;
- timeline state `submitted`, `submitted_user_confirmed`, `existing_nonfinal`, or `submission_uncertain`;
- hard conflicts in graduation year, degree, major, employment type, location, work authorization, or other stated eligibility;
- `closed` cycles;
- definite opening claims supported only by `unverified_seed` or `third_party_discovery`;
- stale evidence whose next check is overdue and was not refreshed successfully.

`expected_from_history` and `unknown` rows may appear only as clearly labeled watch candidates, not as companies represented as open today.

## Daily ranking

Use transparent components:

```text
hard eligibility gate: pass/fail
resume and role-family fit: 0-10
recruiting timing: 0-5
location fit: 0-3
stated preference fit: 0-3
evidence freshness: 0-2
```

Rank first by hard eligibility, then total component score. Apply category and industry diversity as a soft reranking step. Do not use demographic or sensitive profile data.

Write 20-30 rows to `Daily Shortlist` when enough qualified companies exist. Return fewer when evidence or fit is weak. Each row must include a factual fit reason, current status label, official URL, evidence date, and timeline state.

## Run log

Append at most one row per completed refresh run with:

- local run date;
- designated resume filename only;
- timeline filename only;
- number of companies checked;
- number of status changes;
- shortlist count;
- whether a full calibration completed;
- non-sensitive notes.

Never write resume contents, contact details, identifiers, family information, credentials, cookies, session identifiers, or protected traits to the workbook.

## Pool maintenance

During weekly calibration, flag rows for removal when the company is inactive, acquired into another recruiting identity, lacks a legitimate official presence, no longer meets its category gate, or is persistently irrelevant to China recruiting. Preserve the row and set `active_flag = false` rather than deleting it immediately.

Add replacements only after category and official-identity verification. Keep the active pool between 300 and 500 companies, avoid duplicates across aliases, and preserve stable IDs for timeline comparison.

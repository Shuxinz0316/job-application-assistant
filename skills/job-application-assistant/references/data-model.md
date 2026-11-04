# Data model

Read this reference when building the candidate snapshot or updating the application timeline.

## Contents

- [Ephemeral candidate snapshot](#ephemeral-candidate-snapshot)
- [Field inventory](#field-inventory)
- [Application state record](#application-state-record)
- [User-facing application timeline](#user-facing-application-timeline)
- [Potential unapplied-company CSV](#potential-unapplied-company-csv)
- [Company-pool workbook](#company-pool-workbook)

## Ephemeral candidate snapshot

Use a structure equivalent to:

```yaml
candidate:
  full_name:
    value: "Example Name"
    provenance: resume
    sensitivity: ordinary
    scope: resume_sourced
    verified_at: "2026-08-08T20:00:00-05:00"
  national_id:
    value: "session-only value"
    provenance: user
    sensitivity: high
    scope: approved_session
    verified_at: "2026-08-08T20:05:00-05:00"
education: []
employment: []
projects: []
attachments:
  resume:
    filename: "resume.pdf"
    resume_variant: "default"
    uploaded: true
company_session:
  employer: "Example Employer"
  reusable_fields: []
  role_specific_fields: []
  current_role: null
```

Keep the snapshot in memory unless the user separately approves persistent private storage. Never write actual sensitive values into working files merely to implement session reuse.

## Field inventory

Represent each website field with:

```yaml
- key: candidate.full_name
  label: "姓名"
  section: personal_information
  required: true
  input_type: text
  allowed_values: null
  format: free_text
  character_limit: null
  sensitivity: ordinary
  reuse_class: company_profile
  current_value_state: filled
  provenance: resume
  consent_scope: resume_sourced
```

Use `reuse_class` values `company_profile`, `role_specific`, `legal`, `voluntary`, `generated`, or `optional`.

## Application state record

Track the canonical application state in memory:

```yaml
employer: "Example Employer"
role_title: "Example Role"
requisition_id: "REQ-123"
job_url: "https://example.com/job/REQ-123"
canonical_tab: "browser-specific tab handle"
state: VERIFY_READ_ONLY
submit_click_count: 1
final_confirmation_obtained_at: "2026-08-08T20:30:00-05:00"
last_visible_evidence: "processing"
```

Never allow `submit_click_count` to exceed one without a new explicit user request after conclusive proof that no prior application was created.

## User-facing application timeline

Use one user-designated XLSX or UTF-8 CSV as the authoritative timeline. Prefer `秋招投递进度.xlsx` when it exists and the user wants a visual tracker; otherwise use `application-timeline.csv`. Do not silently let duplicate XLSX and CSV copies diverge.

Keep exactly these user-facing columns unless the user requests more:

```text
公司,岗位,地点,官网入口,是否已投递,投递日期,当前状态
```

Allowed Chinese status values and their internal meanings:

- `未投递` = not started
- `填写中` = `draft`
- `待检查` = `ready_for_review`
- `待提交` = `ready_to_submit`
- `已提交` = `submitted`
- `已提交（本人确认）` = `submitted_user_confirmed`
- `结果待确认` = `submission_uncertain`
- `暂时卡住` = `blocked`
- `已撤回` = `withdrawn`, only after the user explicitly requests and confirms withdrawal

Set `是否已投递` to `是` only for `已提交` or `已提交（本人确认）`; otherwise set it to `否`. Store `投递日期` as `YYYY-MM-DD` and leave it blank before submission. Use the stable official job URL when available; otherwise use the verified official recruiting portal.

Deduplicate by normalized company plus role, with canonical official URL as an additional identity check. `已提交` is terminal; `已提交（本人确认）` may advance to `已提交` when official evidence appears. Reopen `结果待确认` only after conclusive evidence that no application was created and an explicit retry decision.

Legacy 16-column English CSV files may be read for migration, but rewrite them to this compact Chinese schema when the user has requested the simplified timeline. Do not retain hidden technical columns or long notes merely for internal convenience.

Do not store passwords, session identifiers, cookies, government identifiers, phone numbers, full addresses, demographic answers, background-check answers, family information, signature text, attachment paths, compliance answers, or verbose process notes.

## Potential unapplied-company CSV

Use UTF-8 CSV with these canonical columns:

```text
watchlist_rank,recommendation_lane,company_id,company,company_aliases,company_category,quality_basis,active_flag,hard_eligibility,likely_role_families,base_locations,recruiting_cycle,opening_status,opening_date,opening_window_end,opening_date_basis,official_careers_url,official_recruiting_url,source_url,source_confidence,evidence_checked_at,next_check_date,resume_fit_score,timing_score,timeline_state,timeline_match,fit_reason,notes
```

Use `|` between multiple aliases, role families, locations, or source URLs inside one cell.

Allowed `company_category` values:

- `chinese_listed`
- `multinational_foreign`
- `unicorn_high_growth`
- `state_owned_enterprise`

Allowed `opening_status` values:

- `open`
- `upcoming_confirmed`
- `expected_from_history`
- `closed`
- `unknown`

Never write resume contact data, sensitive profile fields, or protected traits to this file. `fit_reason` must cite only job-relevant resume facts at a non-sensitive level.

`recommendation_lane` is `apply_now` for `open` or `upcoming_confirmed` rows backed by current official evidence. It is `watch` for explicitly requested `expected_from_history` or `unknown` candidates. Exclude `closed`, inactive, hard-ineligible, stale, and unverified rows before ranking.

Use `hard_eligibility=pass` only after checking the resume against stated requirements. Use `fail` for a confirmed conflict and `review_required` when the evidence is incomplete. The recommendation gate accepts only `pass`.

## Company-pool workbook

Use `assets/company-pool-seed.xlsx` only to initialize a runtime `company-pool.xlsx`. The runtime workbook is public employer metadata plus non-sensitive matching output; it is not a candidate profile.

`Company Pool` uses these columns:

```text
company_id,company,company_aliases,company_category,sector,quality_basis,quality_verified_at,official_careers_url,official_campus_url,autumn_status,autumn_open_date,autumn_deadline,spring_status,spring_open_date,spring_deadline,status_evidence_url,status_evidence_checked_at,last_checked_at,next_check_date,refresh_tier,source_confidence,likely_role_families,base_locations,active_flag,refresh_due,days_stale,review_notes,data_owner_note
```

Allowed `refresh_tier` values:

- `A_daily`
- `B_3day`
- `C_weekly`

Allowed `source_confidence` values:

- `official_current`
- `official_historical`
- `third_party_discovery`
- `unverified_seed`

`refresh_due` and `days_stale` are formula-derived. Do not replace their formulas with hardcoded values. Keep `company_id` stable even when a company changes name or becomes inactive.

`URL Cache` uses these columns:

```text
company_id,company,official_domain,official_careers_url,official_campus_url,current_cycle_url,ats_vendor,canonical_final_url,url_status,url_verified_at,last_http_status,redirect_target,official_backlink_url,region_scope,china_path_verified,discovery_query,notes
```

Allowed `url_status` values:

- `verified_company_domain`
- `official_ats_verified`
- `reachable_ats_candidate`
- `accessible_candidate`
- `official_domain_only`
- `blocked_or_rate_limited`
- `unreachable`
- `not_found`
- `candidate_unverified`

This sheet may contain only public company metadata. Do not store login state, `userId`, cookies, session parameters, referral identifiers, candidate tracking tokens, or personal data. Keep job-specific requisition links in the timeline, not in the shared company URL cache.

`official_ats_verified` requires a live official-company page linking the ATS identity; store that page in `official_backlink_url`. A merely reachable ATS page is `reachable_ats_candidate` and cannot be used without another official linkage check. For multinationals, record `region_scope` and set `china_path_verified=true` only when the URL itself establishes a China route.

The workbook also contains `Dashboard`, `Daily Shortlist`, `Taxonomy`, `URL Cache`, and `Run Log`. Clear and rewrite only the 30 reserved `Daily Shortlist` rows on each run. Append non-sensitive run metadata to `Run Log`.

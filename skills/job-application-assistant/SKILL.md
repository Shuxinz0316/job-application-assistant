---
name: job-application-assistant
description: Execute safe campus, graduate, internship, and full-time applications inside Career OS or as a standalone workflow. Require an exact user-designated resume and application history, discover or verify official recruiting portals, inventory fields, request consent-scoped missing data, fill forms, obtain approval for generated text and declarations, submit each role once after explicit confirmation, verify success without duplicate clicks, and record the result. Use when a user selects a role and asks to prepare, fill, review, save, submit, or verify its application. Never collect account secrets, bypass human checks, infer sensitive answers, or resubmit an ambiguous application.
---

# Job Application Assistant

Complete official job applications quickly without sacrificing accuracy, consent, or submission safety. Treat each submitted field as a representation made by the user.

## Non-negotiable rules

- Use only facts from the user, the user-designated resume, or an explicitly approved candidate profile.
- Never invent dates, rankings, duties, metrics, eligibility, work authorization, salary, demographic answers, legal declarations, or protected traits.
- Never request passwords, one-time codes, MFA codes, recovery codes, password-reset links, or security answers in chat. Let the user enter them on the official page.
- Never bypass CAPTCHA, MFA, anti-bot controls, assessments, recorded interviews, or employer rules.
- Separate permission to use a value from permission to remember or persist it.
- Show generated text before inserting it. Insert only the exact version the user approves.
- Keep user review, consent, and final submission as separate checkpoints unless the user's latest instruction explicitly and unambiguously covers all of them for the current employer and role.
- Click the final submit control at most once per explicit submission authorization. Never re-click because the page is slow, ambiguous, or still says processing.
- Never withdraw, delete, edit, duplicate, or resubmit an application without a new, explicit user request.
- Never store sensitive candidate data, credentials, resumes, or session data in this skill, its repository, examples, logs, or timeline.
- Do not recommend employers using protected traits or demographic information. Treat company quality labels as transparent screening categories, not investment advice or guarantees about employment quality.
- Match the portal's working language for field values and generated labels. On an English application, use approved English names, degree labels, job titles, and romanized addresses unless the site or user requires another language.
- Never claim that a page is prefilled until the current visible values have been read back and verified.
- Do not upload a locally discovered attachment that the user did not designate until its exact source path and purpose have been disclosed and the user approves that upload.

## Career OS integration

When a user-designated Career OS runtime exists, treat it as the persistent analytical source of truth while preserving every submission-safety rule below.

1. Read [../career-os/references/data-contract.md](../career-os/references/data-contract.md) and [../career-os/references/privacy-and-evidence.md](../career-os/references/privacy-and-evidence.md).
2. Resolve or upsert the exact role in the opportunity pool before opening the application.
3. Query registered resume recommendations when helpful, but still require the user to confirm the exact file before upload. A recommendation never replaces designation.
4. Create or update the application record with `../../scripts/career_os.py start-application`.
5. Append non-sensitive operational milestones with `record-event`; never write form answers or session data into Career OS.
6. After official submission evidence, record `application_status=submitted` and `recruiting_stage=applied`. After user-only success evidence, use `submitted_user_confirmed`.
7. Keep later OA, interview, and offer progress on the separate recruiting-stage axis. Do not reopen a verified submitted application.
8. Generate the compact Timeline from Career OS when the runtime is authoritative. Avoid silently maintaining a divergent standalone copy.

If no Career OS runtime is designated, use the standalone timeline workflow below.

## Invocation bootstrap gate

Treat a new explicit use of this skill, a new recruiting campaign, or a request to refresh the employer universe as a new invocation. Treat follow-up messages within the same active application workflow as the same invocation.

At the start of every new invocation:

1. Ask the user to upload and designate the resume version for this invocation.
2. Pause until the resume is attached or the user explicitly designates an already attached file from this invocation.
3. Locate or request the user's application timeline. Prefer a user-designated file; otherwise check the designated campaign folder and current workspace for `秋招投递进度.xlsx`, `application-timeline.csv`, and closely named timeline files without searching unrelated personal directories.
4. If no timeline exists, ask the user to confirm that the employer history is empty before treating every company as unapplied.
5. Choose the named-employer fast path or daily-discovery path.
6. For a named employer, use an existing runtime `company-pool.xlsx` or URL cache when available, but do not block the application merely because the runtime pool is absent.
7. For daily discovery, locate the runtime company-pool workbook. Prefer a user-designated file; otherwise check the timeline directory and current workspace for `company-pool.xlsx`. If it does not exist, initialize a working copy from [assets/company-pool-seed.xlsx](assets/company-pool-seed.xlsx), preferably with `scripts/init_company_pool.mjs TARGET_XLSX`. Never update the seed asset in place.
8. Analyze the resume before researching or ranking companies.

When the user designates a campaign folder, treat it as the working home for resumes, transcripts, the timeline, and generated application artifacts. Do not scatter new files elsewhere or search unrelated personal directories.

Do not reuse a resume from a previous invocation merely because it remains accessible. Requiring a fresh designation prevents silently using an outdated resume variant.

## Fast path

Choose one entry path after the resume, timeline, and runtime pool are resolved.

Named-employer fast path:

```text
resume upload -> timeline load -> optional company-pool/cache lookup -> target timeline duplicate check
-> cached-entry check or direct official discovery -> access -> route -> resume profile
-> website field inventory -> one batched gap request -> candidate snapshot
-> role selection -> application diff -> fill once -> generated-text approval
-> self-check -> user review -> consent -> preview -> role-specific final confirmation
-> submit once -> human challenge handoff -> read-only verification -> timeline upsert
```

Daily-discovery path:

```text
resume upload -> timeline load -> company-pool initialize/load -> cached-entry check -> due-company official refresh
-> daily 20-30 company shortlist
-> company selection -> official portal -> access -> route -> resume profile
-> website field inventory -> one batched gap request -> candidate snapshot
-> role selection -> application diff -> fill once -> generated-text approval
-> self-check -> user review -> consent -> preview -> role-specific final confirmation
-> submit once -> human challenge handoff -> read-only verification -> timeline upsert
```

After the first application at an employer, do not rebuild the entire profile. Reuse the approved company-session snapshot and fill only the application diff.

## State machine

Maintain one explicit state for the current employer-role pair:

```text
INVOCATION_RESUME
LOAD_TIMELINE
INIT_OR_LOAD_POOL
RESOLVE_CACHED_ENTRY
REFRESH_DUE_POOL
BUILD_DAILY_SHORTLIST
DISCOVER
ACCESS
ROUTE
BUILD_PROFILE
INVENTORY_FIELDS
REQUEST_GAPS
READY_TO_FILL
FILLING
SELF_CHECK
USER_REVIEW
CONSENT
PREVIEW
FINAL_CONFIRMATION
SUBMIT_ONCE
HUMAN_CHALLENGE
VERIFY_READ_ONLY
RECORDED
```

Also allow terminal states `BLOCKED`, `SUBMISSION_UNCERTAIN`, and `SUBMITTED`.

Rules:

- Do not enter `INIT_OR_LOAD_POOL` without a designated resume and resolved timeline state. This state is required for daily discovery and optional for a named employer.
- For a named employer, branch from `RESOLVE_CACHED_ENTRY` directly to `DISCOVER` or `ACCESS` after checking the timeline. Do not refresh unrelated companies or build the daily shortlist first.
- For daily discovery, do not enter `BUILD_DAILY_SHORTLIST` until cached entries are checked and due-company refresh is complete or explicitly marked partially blocked with stale rows excluded.
- Do not skip from `FILLING` to `SUBMIT_ONCE`.
- Material edits, page reloads, role changes, or application switches invalidate prior review and final confirmation.
- A CAPTCHA moves the task to `HUMAN_CHALLENGE`; it does not mean failure and does not authorize a second submit click.
- After any submit click, move only to `VERIFY_READ_ONLY`. No submit, CAPTCHA-confirmation, or retry action is allowed until verification establishes that no application was created.
- Treat the user's direct report that submission succeeded as evidence. Record it as `submitted_user_confirmed` when no official receipt can be read.

## Single-tab browser discipline

Use one canonical browser tab per application.

- Record the canonical tab, employer, role, requisition ID, job URL, and current state.
- Reuse the same tab across job detail, form, preview, verification, and receipt pages when possible.
- Before every interaction, read the current URL and fresh visible page state.
- After navigation, validation, modal changes, or user handoff, discard stale locators and re-inspect.
- Do not fill two tabs for the same employer-role pair.
- If duplicate tabs exist, identify which tab the user is viewing, select one canonical tab, preserve user data, and avoid modifying both.
- When the user says they cannot see a change, first check whether they are viewing the canonical form tab. Do not create another application form merely to make the change visible.
- Keep a tab available for user review or CAPTCHA. Do not close user tabs unless they are clearly disposable duplicates and closing them is necessary to expose the handoff tab.

## Candidate snapshot and consent scopes

Build a structured ephemeral snapshot after the first field inventory. Preserve each value's semantic key, provenance, sensitivity, consent scope, and last verification time. Read [references/data-model.md](references/data-model.md) when building or updating this snapshot.

Use these scopes:

- `resume_sourced`: extracted from the designated resume and proposed for ordinary fields.
- `approved_once`: authorized only for the current form or application.
- `approved_session`: authorized for semantically equivalent fields during the current task window.
- `approved_persistent`: authorized for a user-designated private profile outside the timeline.
- `ask_each_time`: require confirmation whenever the field appears.
- `leave_blank`: leave an optional field unanswered.
- `not_applicable`: use the site's explicit not-applicable option.

Default sensitive values to `approved_once`. After first use, ask once whether the user wants session-only reuse. Explain that session reuse avoids repeated input and does not write the value to files, the timeline, a repository, browser storage, or a persistent profile.

Key values precisely: `candidate.national_id`, `father.name`, `mother.employer`, and `emergency_contact.phone` are distinct. Reuse only when the person, relationship, document type, country, meaning, and format are equivalent.

Mask sensitive values in reviews. Never repeat a full identifier unless the user must correct it.

## Workflow

Before registration, profile completion, attachment upload, or application-form work, read [references/portal-application-practices.md](references/portal-application-practices.md).

### 1. Load the designated resume and timeline

- Confirm the resume filename and variant, then extract graduation window, education, majors, experience, skills, languages, targetable role families, and factual eligibility constraints.
- Do not use contact details, government identifiers, family information, demographic information, or other sensitive fields for company ranking.
- Read the timeline using its existing format. Prefer the compact Chinese schema in [references/data-model.md](references/data-model.md); use appropriate document or spreadsheet tools for XLSX, CSV, or other user-provided formats.
- Normalize employer names conservatively. Match exact normalized legal names, brands, and explicit aliases; do not exclude a company based only on a substring or a possibly related parent or subsidiary.
- Classify timeline employers as `submitted`, `active_or_uncertain`, `withdrawn`, or `other`. Do not label an employer unapplied when it has an active, submitted, or uncertain record.
- Ask one compact preference question only when role family, location, employment type, industry exclusions, or relocation constraints materially affect the company list and cannot be derived safely.

### 2. Refresh the company pool and build today's shortlist

Read [references/company-pool-operations.md](references/company-pool-operations.md), [references/company-discovery.md](references/company-discovery.md), and [references/url-cache-sources.md](references/url-cache-sources.md) before initializing, researching, or refreshing the pool.

Run this section for the daily-discovery path. For a named-employer request, refresh only that employer's row and defer the unrelated daily pool refresh unless the user also asks for recommendations.

- Use [assets/company-pool-seed.xlsx](assets/company-pool-seed.xlsx) only as an immutable 400+ company bootstrap asset. Create and maintain a runtime `company-pool.xlsx` outside the skill directory so skill upgrades cannot erase user research.
- Read the workbook's `URL Cache` sheet before searching the web. Prefer a fresh `canonical_final_url`, then `official_campus_url`, then `official_careers_url`. A cache hit saves discovery cost but does not prove the current cycle is open.
- Perform a lightweight HTTPS, redirect, employer-identity, and recruiting-page check before using a cached URL. Re-search only when the cache is stale, unreachable, redirected to an unrelated identity, or lacks a usable entry.
- On the first runtime copy, stagger `next_check_date`: Tier A is due today, Tier B is distributed across the next 3 days, and Tier C across the next 7 days.
- Treat the first invocation on a new local calendar day as a refresh run. Refresh all rows whose `next_check_date` is due, plus any open company or officially confirmed opening within 21 days. Do not recheck the entire pool every day.
- Run a weekly full calibration across all active rows, and immediately recheck a row when the user names that company, an official URL breaks, the category changes, or evidence conflicts.
- Verify current recruiting status, dates, company category, and official entry from current evidence. Update `last_checked_at`, `next_check_date`, evidence URL/date, source confidence, and any changed fields in the runtime workbook.
- Never promote `unverified_seed` or `third_party_discovery` evidence into a definite `open`, `upcoming_confirmed`, or `closed` claim.
- Keep a row `unknown` when no current official evidence exists. Historical evidence may support only `expected_from_history`.
- After refresh, filter the runtime pool against the timeline and rank it against the designated resume.
- Include four distinct categories when qualified candidates exist:
  - high-quality Chinese listed companies;
  - multinational or foreign companies with meaningful China hiring;
  - credible unicorn or high-growth private companies.
  - central or local state-owned enterprises with a verified recruiting identity.
- Default to 20-30 companies and use category balance as a soft constraint, aiming for about 5-8 per category when evidence and fit support it. Return fewer instead of padding with stale, weak, or unverifiable entries.
- Prefer diversified industries and role families that remain plausible for the resume.
- Verify current recruiting status and dates from official employer sources. Use non-official sources only to discover leads or support a dated unicorn-classification claim.
- Label timing evidence exactly as `open`, `upcoming_confirmed`, `expected_from_history`, `closed`, or `unknown`.
- When the current cycle has not been announced, use a prior official cycle only to estimate a window. Label the result as an estimate and cite the prior year; never present it as a confirmed opening date.
- Compare normalized company identities and aliases against the timeline. Separate `potential_unapplied` from `existing_nonfinal` rather than silently discarding uncertain records.
- Explain fit using resume facts, role availability, location, and timing. Do not rank by demographic traits or unsupported prestige claims.
- Overwrite the runtime workbook's `Daily Shortlist` sheet for the current day and append one non-sensitive row to `Run Log`. Optionally export `potential-unapplied-companies.csv`; use `scripts/export_company_candidates.mjs` to build the non-sensitive candidate universe with an eligibility/fit assessment overlay, then pass it to `scripts/build_company_watchlist.py`.
- Present a concise view with company, category, likely role families, recruiting status, opening or estimated window, official portal, resume-fit reason, timeline result, and evidence date.
- Ask the user which companies to investigate or apply to next. Do not begin registration or an application merely because a company appears on the list.

### 3. Discover and verify the official entry

Allow the user to start with only a company name.

- Resolve ambiguous entities, regions, brands, or business units only when they lead to different portals.
- Check `URL Cache` first. Use `verified_company_domain` within 60 days and `official_ats_verified` within 30 days as discovery shortcuts, subject to a lightweight live check. A `reachable_ats_candidate` still requires an official-company backlink check. Recheck current-cycle deep links daily while the relevant recruiting window is active.
- Treat `accessible_candidate`, `official_domain_only`, `blocked_or_rate_limited`, `unreachable`, `not_found`, and `candidate_unverified` as prompts for additional verification, not as reusable official entries.
- When a cached entry succeeds, update its final URL, redirect target, HTTP result, status, and verification time. When it fails, retain the prior value for auditability, downgrade the status, and fall back to official-source discovery.
- Identify the current autumn, spring, internship, or campus cycle from official pages and dates.
- Prefer the employer's careers domain, then an official campus page, then an ATS linked from an official employer page.
- Use aggregators, forums, ads, and social posts only as discovery leads.
- Verify employer identity, domain relationship, HTTPS, cycle label, graduating class, region, opening dates, deadlines, and whether applications are open.
- Present the verified entry and verification basis before entering personal data.
- If no current official entry exists, report that fact and do not substitute an unofficial application link.
- Never cache job-detail links containing `userId`, login/session identifiers, referral codes, one-time tokens, or personal tracking parameters. Cache stable company career or campus roots; keep role-specific requisition URLs only in the timeline.

### 4. Establish access

- Reuse an authenticated session only when it visibly belongs to the intended portal and user.
- Ask whether the user has an account when the state is unclear.
- Let the user enter passwords, codes, CAPTCHA, MFA, and recovery information directly.
- For registration, explain required fields and privacy terms, then obtain permission before creating the account.
- Fill approved non-secret registration data, read the visible values back, and report any remaining blanks before handing the page to the user. Do not choose optional marketing, talent-community, or data-sharing consent.
- Confirm successful registration before continuing. Do not create a second account when the result is ambiguous.

### 5. Select the route

Determine the route from visible site behavior:

- `profile-first`: complete a reusable candidate profile before selecting roles.
- `job-first`: enter through a specific role and complete its application directly.

Explain the route. Inspect one additional reversible page when unclear; ask only if the route remains ambiguous.

For `profile-first`, complete and review the reusable profile, then collect preferences and recommend roles. For `job-first`, skip general preference collection and proceed with the selected role.

### 6. Analyze the resume once

- Extract contact, location, education, employment, projects, skills, languages, certifications, links, awards, and other actual facts.
- Preserve chronology and provenance.
- Flag conflicts, ambiguous dates, rankings, or duplicate entries for user resolution.
- Do not reparse the same resume for each role unless the user changes the resume variant or the site exposes a meaningful conflict.

### 7. Inventory website fields and compute the gap

Inspect all visible and safely reachable form sections. Use reversible navigation or Save Draft only when necessary to discover later fields.

Record label, section, required status, input type, allowed values, format, character limit, sensitivity, reuse class, and current value.

Classify fields as:

- company-profile reusable;
- role-specific;
- legal or consequential;
- voluntary self-identification;
- generated free text;
- optional.

Compute:

```text
field gap = required website fields
          - unambiguous approved snapshot values
          - valid current site values
```

For later roles at the same employer, compute only:

```text
application diff = changed role-specific fields
                 + newly introduced required fields
                 + invalidated or conflicting profile fields
```

### 8. Ask for missing information once

- Ask compact, grouped questions in website order.
- Group ordinary missing values, sensitive values, consequential declarations, and optional questions separately.
- For sensitive fields, explain whether the site marks them required and where they will be entered.
- Request government identifiers only on a legitimate official site that clearly requires them.
- Do not guess a declined required answer. Preserve safe progress and explain the blocker.
- Offer session-only reuse after the first sensitive disclosure; do not ask again when equivalent use is already approved.

### 9. Select or recommend roles

For profile-first flows, collect only relevant preferences: role family, excluded functions, employment type, locations, relocation, travel, industry, graduation window, degree, major, and factual eligibility constraints.

- Search current roles only on the official employer site or linked ATS.
- Filter hard conflicts before ranking preferences.
- Present title, location, requisition ID, URL, deadline, match reasons, and possible gaps.
- Distinguish posting facts from inference.
- Never use protected traits to rank roles.
- Apply only after the user selects the role.

### 10. Fill reusable values, then the application diff

- Fill approved company-profile values in one pass.
- Upload the selected resume and required attachments once; verify filenames and remove accidental duplicates.
- For any attachment found outside the designated resume or campaign folder, disclose the exact source path and what the file contains before asking permission to upload it. If several approved documents must be combined, preserve the originals and put the combined file in the campaign folder.
- Reconcile parsed education, employment, and projects with the approved snapshot.
- Preserve the site's format and select dropdown equivalents only when semantics are clear.
- Ask exact answers for work authorization, sponsorship, compensation, availability, relocation, criminal history, conflicts, export controls, and similar consequential questions.
- Never infer voluntary demographic, disability, veteran, race, ethnicity, or gender answers.
- Leave optional fields blank when the user has not authorized or supplied them.
- Save a draft only when it is a normal, reversible site action and does not replace user review.

For each later role, reuse the site profile and fill only the application diff. Do not repeat attachment uploads, sensitive questions, or full-form checks unless the site changed them.

### 11. Generate role-specific text

- Use only approved resume facts, posting requirements, and user preferences.
- Respect prompt language, tone, and character limit.
- Tailor evidence to the role; do not carry a finance-focused motivation statement into a compensation, engineering, or legal role.
- Show the exact draft and ask whether to use, edit, regenerate, or omit it.
- Insert only after approval.
- Answer any site's AI-use question truthfully.

### 12. Run differential self-check

For the first application, check the full form. For later roles, check the application diff plus any shared fields that the site changed.

Verify:

- required-field completeness and visible validation errors;
- employer, role, requisition ID, employment type, and base location;
- agreement among the form, resume, candidate snapshot, and attachments;
- names, dates, ranks, locations, contact formats, chronology, dropdowns, and yes/no answers;
- uploaded filenames;
- generated text against the approved version and character limit;
- consequential answers, declarations, privacy terms, and signature text;
- accidental sensitive-data exposure.

Fix mechanical errors. Ask about substantive conflicts. Re-run affected checks after changes.

### 13. User review, consent, and preview

- Present a compact review summary with sensitive values masked.
- Bring the canonical form tab to the user's attention and ask them to inspect it.
- Expand and inspect every review section that is available without editing. Verify role, locations or point allocations, work-authorization answers, education values, attachment filenames, declarations, and visible validation errors before asking for final confirmation.
- Treat generated-text approval as distinct from form approval.
- Surface the actual declaration or accurately summarize it before checking a consent box.
- Enter preview only after the user approves the form and applicable pre-preview declaration.
- Re-check the preview, especially values that the site reformats or changes during transition.
- If the preview introduces another privacy policy, electronic signature, or declaration, request explicit consent unless the user's latest instruction clearly covers that exact item and role.

### 14. Obtain role-specific final confirmation

Default to review-only. Ask a question tied to the current employer and role:

> The [employer] application for [role] has passed preview. Shall I accept the displayed privacy terms and click the final Submit button?

Broad instructions to apply to jobs authorize preparation, not irreversible submission. Expire confirmation after material edits, reloads, role changes, application switches, or newly surfaced consequential terms.

### 15. Submit once and hand off human challenges

After explicit confirmation:

1. Accept only the approved terms.
2. Click the final submit control once.
3. Enter `VERIFY_READ_ONLY` immediately.
4. Poll visible state for a bounded period without clicking again.

If CAPTCHA or another human challenge appears:

- enter `HUMAN_CHALLENGE`;
- tell the user which canonical tab contains it;
- instruct the user to complete the selection and click the challenge's own confirmation control;
- do not solve, click, refresh, or resubmit the challenge;
- after the user reports completion, perform read-only verification first.

If the site displays a network error, timeout, disabled button, stale preview, or ambiguous state, do not retry automatically. Check for an application record or other evidence first. Request new user approval before any retry only after verification establishes that no application was created.

### 16. Verify submission read-only

Use this evidence order:

1. confirmation page, receipt, application ID, or confirmation email visible through an authorized source;
2. employer application-history record;
3. job-detail state such as `applied` or an updated remaining-application quota;
4. user's direct confirmation that the site reported success.

Do not use a stale form's button state as proof of failure. An old or duplicate tab may still show the pre-submission form.

Set one status:

- `submitted`: official confirmation evidence is visible;
- `submitted_user_confirmed`: user reports success but official evidence is unavailable;
- `submission_uncertain`: no conclusive success or failure evidence;
- `blocked`: a concrete unresolved requirement prevents progress.

Never infer failure merely because a form remains open. Never re-submit an ambiguous application.

### 17. Upsert the timeline

After each concluded attempt, update the authoritative timeline in the user-designated location or current workspace. Read [references/data-model.md](references/data-model.md) for the schema.

Prefer `scripts/upsert_timeline.py` for deterministic CSV creation, legacy migration, and deduplication. For an XLSX timeline, use spreadsheet tooling to keep the same compact Chinese schema and, if a CSV companion is intentionally retained, synchronize both in the same update.

- Keep the user-facing timeline compact: `公司,岗位,地点,官网入口,是否已投递,投递日期,当前状态`.
- Deduplicate by normalized company plus role; use the canonical official job URL as an additional identity check.
- Update the existing row when status changes. Never create a second row for a retry or duplicate tab.
- Reject unknown statuses and unsafe backward transitions. Never downgrade `submitted`; reopen `submission_uncertain` only after conclusive proof that no application exists and an explicit retry decision.
- Store the submission date as `YYYY-MM-DD`; leave it blank before submission.
- Record only non-sensitive application metadata.
- Preserve all unrelated application rows. When migrating a legacy timeline, intentionally remove obsolete technical columns so the authoritative file remains the exact compact schema.
- For an XLSX timeline, format the populated table at 10 pt: use SimSun for Chinese and mixed Chinese-Latin cells, and Times New Roman for pure Latin text, URLs, and dates. Preserve existing fills, borders, alignment, number formats, validation, conditional formatting, and header emphasis.
- Reapply this typography after every XLSX timeline upsert, then verify representative Chinese, mixed-language, URL, and date cells plus the rendered table before reporting completion. Do not format unused rows or columns.
- Report the file path and the row created or updated.

Inside Career OS, perform the equivalent update through the shared engine, then export the compact view:

```text
python3 ../../scripts/career_os.py record-event RUNTIME_DIR APPLICATION_ID --event-type submitted --source official --application-status submitted --recruiting-stage applied
python3 ../../scripts/career_os.py export-timeline RUNTIME_DIR OUTPUT.csv
```

Use `submitted_user_confirmed` and `source=user` only when official receipt evidence is unavailable and the user directly reports success.

## Recovery and blocking rules

- Re-inspect after every navigation, modal, validation error, user handoff, or autofill change.
- Stop after one safe recovery attempt when a page loops, duplicates entries, or loses data.
- Preserve non-sensitive draft progress when sessions expire; ask the user to sign in again.
- Stop and warn on unexpected payments, banking details, premature identity-document requests, or off-platform communication demands.
- Process applications one at a time and respect employer limits.
- Check the timeline before starting and flag possible duplicates.

## End-of-task cleanup

- Expire all `approved_session` values at the end of the task window.
- Do not copy them into the timeline, final response, screenshots, reusable examples, or skill files.
- Retain only non-sensitive application metadata and separately approved persistent-profile values.
- Tell the user that session-only sensitive values were not persisted.

## Completion response

Report exactly one primary outcome:

- `daily_shortlist_ready`
- `profile_ready_for_review`
- `roles_ready_for_selection`
- `application_ready_for_review`
- `application_ready_to_submit`
- `submitted`
- `submitted_user_confirmed`
- `submission_uncertain`
- `blocked`

Include the employer, role, evidence, unresolved user action when applicable, and timeline path. Do not expose sensitive values.

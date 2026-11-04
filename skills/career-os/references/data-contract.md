# Career OS data contract

## Contents

- [Runtime ownership](#runtime-ownership)
- [Entities](#entities)
- [Dual state model](#dual-state-model)
- [Events and derived views](#events-and-derived-views)
- [Identifiers and updates](#identifiers-and-updates)

## Runtime ownership

Keep runtime data outside the installed plugin so upgrades cannot erase user history. Use one user-designated folder containing `career-os.sqlite3` plus generated views and reports. Do not search unrelated personal directories for another runtime.

Initialize and mutate the database only through `scripts/career_os.py` unless a recovery operation requires direct inspection. SQLite is the analytical source of truth; exported CSV/XLSX files are user views.

## Entities

- `strategy_profile`: target portfolio, opportunity weights, offer weights, constraints, and preferences.
- `resume_versions`: user-designated file path, content hash, name, language, and role-family tags. Do not store resume text.
- `companies`: stable public employer identities.
- `opportunities`: one row per role or requisition, not one row per company.
- `applications`: current operational and recruiting summary for an opportunity.
- `application_events`: append-only history used for weekly and conversion analytics.
- `interviews`: scheduled/completed rounds, preparation structure, and user reflections.
- `offers`: user-confirmed terms, scored dimensions, weights, and decision status.

## Dual state model

`application_status` describes the submission operation:

```text
not_started, draft, ready_for_review, ready_to_submit,
submission_uncertain, submitted, submitted_user_confirmed, withdrawn
```

`recruiting_stage` describes the employer process:

```text
discovered, shortlisted, applied, oa, interview_1, interview_2,
hr, offer, rejected, withdrawn, archived
```

Do not overload one status with both meanings. A verified `submitted` application is terminal on the operational axis but can continue to OA, interviews, and offer on the recruiting axis.

## Events and derived views

Append an application event whenever a meaningful transition occurs. Do not edit old events to make dashboards look cleaner. Correct an error with a new event and an updated summary state.

Generate compact timeline, dashboard, and weekly review outputs from the database. The compact timeline stays at seven columns:

```text
公司,岗位,地点,官网入口,是否已投递,投递日期,当前状态
```

After submission, the final column may show the later recruiting stage such as OA, 一面, 二面, HR, or Offer.

## Identifiers and updates

- Preserve `company_id`, `opportunity_id`, `application_id`, and `resume_id` once created.
- Prefer official requisition ID as opportunity identity; otherwise use stable official job URL, then company-role-location.
- Upsert the same role instead of creating duplicates after a URL or deadline change.
- Keep every current external claim paired with source URL, evidence date, and confidence.

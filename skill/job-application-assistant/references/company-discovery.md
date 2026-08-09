# Company discovery and recruiting-window research

Read this reference when validating seed-pool companies, refreshing recruiting evidence, adding replacements, or creating the potential unapplied-company shortlist.

## Evidence hierarchy

Consult the runtime workbook's `URL Cache` before issuing a search query. A fresh verified cache entry is a navigation shortcut, not recruiting-status evidence. Confirm it is still reachable, belongs to the intended employer, and leads to a recruiting page; then evaluate the current cycle using the hierarchy below.

Use current sources in this order:

1. Official employer campus-recruiting or careers page.
2. Official ATS page linked from the employer site.
3. Official employer announcement, newsroom, or verified recruiting account.
4. Current central or local state-assets regulator source for state-ownership status.
5. Exchange or regulator source for listing status.
6. Recent reputable third-party source for unicorn classification or valuation only.

Use aggregators, forums, and social posts only to discover leads. Do not use them as the sole evidence that applications are open.

Public ATS catalogs and campus-recruitment lists bundled as discovery candidates have the same limitation: they can reduce search cost, but they do not prove official linkage or current opening status. Confirm company-domain linkage for ATS candidates before first use.

Record the exact source URL and evidence-check date for every checked company. Use the tiered schedule in `company-pool-operations.md`; do not assume that a prior same-day refresh must be repeated on every same-day follow-up.

## Category gates

Use one primary category per company:

- `chinese_listed`: a Chinese-headquartered operating company with an active public listing and plausible campus roles for the resume. Record the exchange or listing basis. Do not equate market capitalization with employment quality.
- `multinational_foreign`: a foreign-headquartered or multinational company with meaningful China operations and an official China or regional recruiting path.
- `unicorn_high_growth`: a private company with a recent credible unicorn classification, disclosed valuation basis, or strong recent high-growth evidence plus an active official careers presence. Record the dated classification source and treat the status as mutable.
- `state_owned_enterprise`: a central or local state-controlled operating group or recruiting entity with a current official recruiting identity. Verify the current controlling-owner basis and distinguish group, subsidiary, and listed-company application systems. Do not infer ownership from a historical name or an old shareholder record.

For state-owned groups, record whether the recruiting portal belongs to the parent group or a subsidiary. Treat them as separate application identities unless the official portal or timeline proves they share one application record; surface the corporate relationship instead of silently excluding either one.

Exclude shell companies, employers with unverifiable identity, fee-charging application schemes, clearly inactive employers, and companies without a plausible role or region fit. A category label is a research aid, not investment advice or a guarantee of workplace quality.

## Recruiting timing labels

Use exactly one:

- `open`: the current official cycle is accepting applications.
- `upcoming_confirmed`: an official source announces a future opening date.
- `expected_from_history`: the current cycle is unannounced; estimate a window from one or more prior official cycles.
- `closed`: the relevant current cycle is officially closed.
- `unknown`: no reliable timing evidence is available.

For `expected_from_history`, store the prior official date or range in `opening_date_basis`, make the displayed window explicitly estimated, and lower the timing score. Never transform a historical date into a current confirmed date.

## Resume-fit ranking

Rank only with job-relevant facts:

- hard eligibility and graduation window;
- plausible role families based on education, experience, projects, and skills;
- current or historically recurring campus roles;
- preferred or acceptable locations;
- employment type and relocation constraints;
- current recruiting timing.

Do not use age, gender, ethnicity, nationality, disability, family information, health information, or other protected or sensitive traits.

Use transparent component scores rather than an opaque prestige score:

```text
resume_fit_score: 0-10
timing_score: 0-5
```

Explain the fit in one factual sentence. Treat scores as prioritization aids, not predictions of hiring success.

## Timeline comparison

Normalize Unicode, whitespace, punctuation, legal names, brands, and explicit aliases. Match only exact normalized identities or an explicit alias.

Use these results:

- `no_record`: no timeline employer identity matches; eligible for `potential_unapplied`.
- `submitted`: a submitted or user-confirmed application exists; exclude.
- `existing_nonfinal`: a draft, ready, blocked, or uncertain record exists; show separately and exclude by default.
- `withdrawn`: a prior withdrawn application exists; show separately and exclude from the never-applied list.
- `existing_other`: another timeline record exists; review manually.

Do not assume that a parent, subsidiary, affiliate, or similarly named company is the same employer. Flag uncertain corporate relationships for review.

## Watchlist construction

1. Load the runtime company pool and refresh due rows; add outside candidates only when replacing an inactive row or responding to an explicit user target.
2. Validate category and official recruiting identity.
3. Add recruiting timing evidence and resume-fit fields.
4. Compare against the timeline.
5. Use `scripts/build_company_watchlist.py` to filter, deduplicate, balance categories, and rank.
6. Manually inspect the highest-ranked rows before presenting them.
7. Save `potential-unapplied-companies.csv` and show a concise user-facing table.

Default to at most 30 companies and aim for about 5-8 per category. Return fewer when evidence or fit is weak.

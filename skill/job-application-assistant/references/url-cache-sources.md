# URL-cache sources and maintenance notes

The bundled cache contains public company and recruiting-portal metadata only. URLs were discovered from official pages, live page checks, and these public discovery catalogs:

- [freehire](https://github.com/strelov1/freehire), an MIT-licensed ATS source catalog;
- [Campus2026](https://github.com/namewyf/Campus2026), used only to discover campus links;
- [Campus-Recruitment-Website](https://github.com/ygbingo/Campus-Recruitment-Website), used only as a historical discovery lead.

Third-party catalogs are not treated as proof of employer ownership or current recruiting status. `verified_company_domain` requires a live company-domain identity match. A live ATS identity without a company backlink is only `reachable_ats_candidate`; `official_ats_verified` additionally requires the recorded official-company backlink. Other statuses are not reusable official entries.

The candidate and cache files remove common referral, campaign, tracking, and one-time parameters. Preserve functional filters only when they materially select the campus or China route. Never add login state, `userId`, cookies, session identifiers, candidate IDs, referral codes, or personal tracking values.

Run `scripts/refresh_public_url_candidates.mjs` to reproducibly merge the bundled curated leads with the listed public catalogs. Then run `scripts/discover_company_urls.mjs` to revalidate candidates and update `assets/company-url-cache.json`, and rebuild the workbook with `scripts/build_company_pool_workbook.mjs`. Review ambiguous brands and region-specific ATS boards manually before changing a row to a verified state.

#!/usr/bin/env python3
"""Filter a verified company universe against a timeline and rank the unapplied set."""

from __future__ import annotations

import argparse
import csv
import re
import unicodedata
from datetime import date
from pathlib import Path


SUBMITTED = {"submitted", "submitted_user_confirmed"}
NONFINAL = {"draft", "ready_for_review", "ready_to_submit", "submission_uncertain", "blocked"}
CATEGORIES = (
    "chinese_listed",
    "multinational_foreign",
    "unicorn_high_growth",
    "state_owned_enterprise",
)
OPENING_PRIORITY = {
    "open": 0,
    "upcoming_confirmed": 1,
    "expected_from_history": 2,
    "unknown": 3,
    "closed": 4,
}
APPLY_NOW_STATUSES = {"open", "upcoming_confirmed"}
WATCH_STATUSES = {"expected_from_history", "unknown"}
CURRENT_EVIDENCE = {"official_current"}
WATCH_EVIDENCE = {"official_current", "official_historical"}


def normalize(value: str) -> str:
    value = unicodedata.normalize("NFKC", value).casefold()
    return re.sub(r"[\W_]+", "", value, flags=re.UNICODE)


def aliases(row: dict[str, str]) -> set[str]:
    values = [row.get("company", ""), *row.get("company_aliases", "").split("|")]
    return {normalized for value in values if (normalized := normalize(value))}


def number(value: str) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return 0.0


def parse_date(value: str) -> date | None:
    text = (value or "").strip()
    if not text:
        return None
    try:
        return date.fromisoformat(text[:10])
    except ValueError:
        return None


def truthy(value: str) -> bool:
    return normalize(value) in {"true", "1", "yes", "y"}


def recommendation_lane(row: dict[str, str]) -> str:
    return "apply_now" if row.get("opening_status") in APPLY_NOW_STATUSES else "watch"


def passes_recommendation_gate(
    row: dict[str, str], *, today: date, include_watch: bool
) -> tuple[bool, str]:
    if not truthy(row.get("active_flag", "")):
        return False, "inactive"
    if normalize(row.get("hard_eligibility", "")) != "pass":
        return False, "hard_eligibility"
    checked = parse_date(row.get("evidence_checked_at", ""))
    next_check = parse_date(row.get("next_check_date", ""))
    if checked is None:
        return False, "missing_evidence_date"
    if next_check is None or next_check < today:
        return False, "stale_evidence"

    status = row.get("opening_status", "")
    confidence = row.get("source_confidence", "")
    if status == "closed":
        return False, "closed"
    if status in APPLY_NOW_STATUSES:
        return (confidence in CURRENT_EVIDENCE, "source_confidence")
    if status in WATCH_STATUSES:
        if not include_watch:
            return False, "watch_not_requested"
        return (confidence in WATCH_EVIDENCE, "source_confidence")
    return False, "opening_status"


def read_csv(path: Path) -> tuple[list[str], list[dict[str, str]]]:
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if not reader.fieldnames:
            raise ValueError(f"CSV has no header: {path}")
        return list(reader.fieldnames), [dict(row) for row in reader]


def timeline_index(rows: list[dict[str, str]]) -> dict[str, list[dict[str, str]]]:
    index: dict[str, list[dict[str, str]]] = {}
    for row in rows:
        company_id = normalize(row.get("company_id", ""))
        if company_id:
            index.setdefault(f"id:{company_id}", []).append(row)
        company = normalize(row.get("company", ""))
        if company:
            index.setdefault(company, []).append(row)
    return index


def timeline_result(
    candidate: dict[str, str], index: dict[str, list[dict[str, str]]]
) -> tuple[str, str]:
    matches: list[dict[str, str]] = []
    company_id = normalize(candidate.get("company_id", ""))
    if company_id:
        matches.extend(index.get(f"id:{company_id}", []))
    for name in aliases(candidate):
        matches.extend(index.get(name, []))
    if not matches:
        return "no_record", ""

    statuses = {normalize(row.get("status", "")) for row in matches}
    submitted = {normalize(status) for status in SUBMITTED}
    nonfinal = {normalize(status) for status in NONFINAL}
    if statuses & submitted:
        state = "submitted"
    elif statuses & nonfinal:
        state = "existing_nonfinal"
    elif normalize("withdrawn") in statuses:
        state = "withdrawn"
    else:
        state = "existing_other"
    matched_names = sorted({row.get("company", "") for row in matches if row.get("company")})
    return state, "|".join(matched_names)


def sort_key(row: dict[str, str]) -> tuple[int, float, float, str]:
    return (
        OPENING_PRIORITY.get(row.get("opening_status", "unknown"), 99),
        -number(row.get("resume_fit_score", "")),
        -number(row.get("timing_score", "")),
        normalize(row.get("company", "")),
    )


def deduplicate(rows: list[dict[str, str]]) -> list[dict[str, str]]:
    selected: dict[str, dict[str, str]] = {}
    for row in sorted(rows, key=sort_key):
        key = normalize(row.get("company_id", "")) or normalize(row.get("company", ""))
        if key and key not in selected:
            selected[key] = row
    return list(selected.values())


def balanced_select(rows: list[dict[str, str]], limit: int, per_category: int) -> list[dict[str, str]]:
    rows = sorted(deduplicate(rows), key=sort_key)
    selected: list[dict[str, str]] = []
    selected_names: set[str] = set()
    category_cap = min(per_category, max(1, limit // len(CATEGORIES)))

    for category in CATEGORIES:
        category_rows = [row for row in rows if row.get("company_category") == category]
        for row in category_rows[:category_cap]:
            selected.append(row)
            selected_names.add(normalize(row.get("company_id", "")) or normalize(row.get("company", "")))

    for row in rows:
        if len(selected) >= limit:
            break
        name = normalize(row.get("company_id", "")) or normalize(row.get("company", ""))
        if name not in selected_names:
            selected.append(row)
            selected_names.add(name)

    return sorted(selected[:limit], key=sort_key)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("timeline", type=Path)
    parser.add_argument("candidates", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--limit", type=int, default=30)
    parser.add_argument("--per-category", type=int, default=10)
    parser.add_argument("--include-existing-nonfinal", action="store_true")
    parser.add_argument("--include-watch-candidates", action="store_true")
    parser.add_argument("--today", type=date.fromisoformat, default=date.today())
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    if args.limit < 1 or args.per_category < 1:
        raise ValueError("--limit and --per-category must be positive")

    _, timeline_rows = read_csv(args.timeline)
    candidate_columns, candidate_rows = read_csv(args.candidates)
    required = {
        "company", "company_category", "opening_status", "active_flag",
        "hard_eligibility", "source_confidence", "evidence_checked_at", "next_check_date",
    }
    missing = required - set(candidate_columns)
    if missing:
        raise ValueError(f"Candidate CSV is missing required columns: {sorted(missing)}")
    invalid_categories = sorted(
        {row.get("company_category", "") for row in candidate_rows} - set(CATEGORIES)
    )
    if invalid_categories:
        raise ValueError(f"Candidate CSV has invalid company categories: {invalid_categories}")
    invalid_statuses = sorted(
        {row.get("opening_status", "") for row in candidate_rows} - set(OPENING_PRIORITY)
    )
    if invalid_statuses:
        raise ValueError(f"Candidate CSV has invalid opening statuses: {invalid_statuses}")

    index = timeline_index(timeline_rows)
    eligible: list[dict[str, str]] = []
    rejected: dict[str, int] = {}
    for row in candidate_rows:
        allowed, reason = passes_recommendation_gate(
            row, today=args.today, include_watch=args.include_watch_candidates
        )
        if not allowed:
            rejected[reason] = rejected.get(reason, 0) + 1
            continue
        state, match = timeline_result(row, index)
        enriched = dict(row)
        enriched["timeline_state"] = state
        enriched["timeline_match"] = match
        enriched["recommendation_lane"] = recommendation_lane(row)
        if state == "no_record" or (state == "existing_nonfinal" and args.include_existing_nonfinal):
            eligible.append(enriched)

    selected = balanced_select(eligible, args.limit, args.per_category)
    output_columns = ["watchlist_rank", "recommendation_lane", *candidate_columns]
    output_columns = list(dict.fromkeys(output_columns))
    for column in ("timeline_state", "timeline_match"):
        if column not in output_columns:
            output_columns.append(column)

    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=output_columns, extrasaction="ignore")
        writer.writeheader()
        for rank, row in enumerate(selected, start=1):
            writer.writerow({**row, "watchlist_rank": rank})

    print(f"created watchlist: {len(selected)} companies -> {args.output}")
    print(f"rejected: {dict(sorted(rejected.items()))}")


if __name__ == "__main__":
    main()

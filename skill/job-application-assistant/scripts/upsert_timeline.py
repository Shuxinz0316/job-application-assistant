#!/usr/bin/env python3
"""Create or update one deduplicated application-timeline CSV row."""

from __future__ import annotations

import argparse
import csv
import os
import tempfile
import unicodedata
from datetime import datetime
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit


CANONICAL_COLUMNS = [
    "company",
    "company_id",
    "role_title",
    "base_location",
    "requisition_id",
    "job_url",
    "application_mode",
    "resume_variant",
    "status",
    "started_at",
    "submitted_at",
    "last_updated_at",
    "application_id",
    "assessment_deadline",
    "follow_up_date",
    "notes",
]

SUBMITTED_STATUSES = {"submitted", "submitted_user_confirmed"}
ALLOWED_STATUSES = {
    "draft", "ready_for_review", "ready_to_submit", "submitted",
    "submitted_user_confirmed", "submission_uncertain", "blocked", "withdrawn",
}
IGNORED_QUERY_KEYS = {
    "frompage", "ref", "source", "userid", "session", "sessionid",
    "sourcetoken", "spread", "referral", "invite", "tracking",
}
STATUS_TRANSITIONS = {
    "draft": ALLOWED_STATUSES,
    "ready_for_review": ALLOWED_STATUSES,
    "ready_to_submit": ALLOWED_STATUSES,
    "blocked": ALLOWED_STATUSES,
    "submission_uncertain": {"submission_uncertain", "blocked", "submitted", "submitted_user_confirmed"},
    "submitted_user_confirmed": {"submitted_user_confirmed", "submitted"},
    "submitted": {"submitted"},
    "withdrawn": {"withdrawn"},
}


def normalized_text(value: str) -> str:
    value = unicodedata.normalize("NFKC", value).casefold()
    return " ".join(value.split())


def canonical_url(value: str) -> str:
    if not value:
        return ""
    parts = urlsplit(value.strip())
    path = parts.path.rstrip("/") or "/"
    query = urlencode(
        sorted(
            (key, item)
            for key, item in parse_qsl(parts.query, keep_blank_values=True)
            if key.casefold() not in IGNORED_QUERY_KEYS
            and not key.casefold().startswith("utm_")
        )
    )
    return urlunsplit((parts.scheme.casefold(), parts.netloc.casefold(), path, query, ""))


def same_company(left: dict[str, str], right: dict[str, str]) -> bool:
    left_id = normalized_text(left.get("company_id", ""))
    right_id = normalized_text(right.get("company_id", ""))
    if left_id and right_id:
        return left_id == right_id
    return normalized_text(left.get("company", "")) == normalized_text(right.get("company", ""))


def same_application(left: dict[str, str], right: dict[str, str]) -> bool:
    if not same_company(left, right):
        return False
    left_req = normalized_text(left.get("requisition_id", ""))
    right_req = normalized_text(right.get("requisition_id", ""))
    if left_req and right_req:
        return left_req == right_req
    left_url = canonical_url(left.get("job_url", ""))
    right_url = canonical_url(right.get("job_url", ""))
    return bool(left_url and right_url and left_url == right_url)


def has_application_key(row: dict[str, str]) -> bool:
    return bool(normalized_text(row.get("requisition_id", "")) or canonical_url(row.get("job_url", "")))


def validate_transition(old_status: str, new_status: str, allow_reopen: bool) -> None:
    if new_status not in ALLOWED_STATUSES:
        raise ValueError(f"Invalid timeline status: {new_status}")
    if not old_status:
        return
    if old_status not in ALLOWED_STATUSES:
        raise ValueError(f"Existing row has invalid timeline status: {old_status}")
    if old_status == "submission_uncertain" and allow_reopen and new_status in {"draft", "ready_for_review", "ready_to_submit"}:
        return
    if new_status not in STATUS_TRANSITIONS[old_status]:
        raise ValueError(
            f"Unsafe timeline status transition: {old_status} -> {new_status}. "
            "Submitted and withdrawn records are terminal; uncertain records require "
            "--allow-reopen-after-no-application only after conclusive proof that no application exists."
        )


def local_iso_now() -> str:
    return datetime.now().astimezone().isoformat(timespec="seconds")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("timeline", type=Path)
    parser.add_argument("--company", required=True)
    parser.add_argument("--role-title", required=True)
    parser.add_argument("--status", required=True)
    parser.add_argument("--allow-reopen-after-no-application", action="store_true")
    for field in CANONICAL_COLUMNS:
        option = f"--{field.replace('_', '-')}"
        if field in {"company", "role_title", "status"}:
            continue
        parser.add_argument(option, dest=field)
    return parser.parse_args()


def read_timeline(path: Path) -> tuple[list[str], list[dict[str, str]]]:
    if not path.exists():
        return list(CANONICAL_COLUMNS), []
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        existing_columns = list(reader.fieldnames or [])
        columns = existing_columns + [c for c in CANONICAL_COLUMNS if c not in existing_columns]
        return columns, [dict(row) for row in reader]


def build_updates(args: argparse.Namespace, now: str) -> dict[str, str]:
    updates = {
        "company": args.company,
        "role_title": args.role_title,
        "status": args.status,
        "last_updated_at": args.last_updated_at or now,
    }
    for field in CANONICAL_COLUMNS:
        if field in updates:
            continue
        value = getattr(args, field, None)
        if value is not None:
            updates[field] = value
    return updates


def upsert(path: Path, updates: dict[str, str], *, allow_reopen: bool = False) -> tuple[str, dict[str, str]]:
    columns, rows = read_timeline(path)
    candidate = {column: updates.get(column, "") for column in columns}
    if not candidate.get("started_at"):
        candidate["started_at"] = updates["last_updated_at"]
    if candidate.get("status") in SUBMITTED_STATUSES and not candidate.get("submitted_at"):
        candidate["submitted_at"] = updates["last_updated_at"]

    if not has_application_key(candidate):
        raise ValueError("Provide a requisition ID or canonical job URL for deduplication.")

    action = "created"
    for index, row in enumerate(rows):
        if same_application(row, candidate):
            validate_transition(row.get("status", ""), updates["status"], allow_reopen)
            merged = {column: row.get(column, "") for column in columns}
            merged.update(updates)
            if not merged.get("started_at"):
                merged["started_at"] = updates["last_updated_at"]
            if merged.get("status") in SUBMITTED_STATUSES and not merged.get("submitted_at"):
                merged["submitted_at"] = updates["last_updated_at"]
            rows[index] = merged
            candidate = merged
            action = "updated"
            break
    else:
        rows.append(candidate)

    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temporary_name = tempfile.mkstemp(prefix=f".{path.name}.", dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="") as handle:
            writer = csv.DictWriter(handle, fieldnames=columns, extrasaction="ignore")
            writer.writeheader()
            writer.writerows(rows)
        os.replace(temporary_name, path)
    except Exception:
        try:
            os.unlink(temporary_name)
        except FileNotFoundError:
            pass
        raise
    return action, candidate


def main() -> None:
    args = parse_args()
    if args.status not in ALLOWED_STATUSES:
        raise ValueError(f"Invalid timeline status: {args.status}")
    now = local_iso_now()
    updates = build_updates(args, now)
    action, row = upsert(
        args.timeline, updates,
        allow_reopen=args.allow_reopen_after_no_application,
    )
    print(f"{action}: {row['company']} | {row['role_title']} | {row['status']}")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Create, migrate, or update one compact Chinese application-timeline CSV row."""

from __future__ import annotations

import argparse
import csv
import os
import tempfile
import unicodedata
from datetime import datetime
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit


COLUMNS = ["公司", "岗位", "地点", "官网入口", "是否已投递", "投递日期", "当前状态"]
LEGACY_COLUMNS = {
    "company",
    "role_title",
    "base_location",
    "job_url",
    "status",
    "submitted_at",
}

INTERNAL_TO_CN = {
    "not_started": "未投递",
    "draft": "填写中",
    "ready_for_review": "待检查",
    "ready_to_submit": "待提交",
    "submitted": "已提交",
    "submitted_user_confirmed": "已提交（本人确认）",
    "submission_uncertain": "结果待确认",
    "blocked": "暂时卡住",
    "withdrawn": "已撤回",
}
CN_STATUSES = set(INTERNAL_TO_CN.values())
SUBMITTED_STATUSES = {"已提交", "已提交（本人确认）"}
OPEN_STATUSES = {"未投递", "填写中", "待检查", "待提交", "暂时卡住"}
STATUS_TRANSITIONS = {
    **{status: CN_STATUSES for status in OPEN_STATUSES},
    "结果待确认": {"结果待确认", "暂时卡住", "已提交", "已提交（本人确认）"},
    "已提交（本人确认）": {"已提交（本人确认）", "已提交"},
    "已提交": {"已提交"},
    "已撤回": {"已撤回"},
}
IGNORED_QUERY_KEYS = {
    "frompage",
    "ref",
    "source",
    "userid",
    "session",
    "sessionid",
    "sourcetoken",
    "spread",
    "referral",
    "invite",
    "tracking",
}
LOCATION_MAP = {
    "beijing": "北京",
    "shanghai": "上海",
    "shenzhen": "深圳",
    "guangzhou": "广州",
    "hong kong": "香港",
}


def normalized_text(value: str) -> str:
    value = unicodedata.normalize("NFKC", value or "").casefold()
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


def normalize_status(value: str) -> str:
    value = (value or "").strip()
    status = INTERNAL_TO_CN.get(value, value)
    if status not in CN_STATUSES:
        raise ValueError(f"Invalid timeline status: {value}")
    return status


def normalize_locations(value: str) -> str:
    parts = [item.strip() for item in (value or "").replace("｜", "|").split("|")]
    return "｜".join(LOCATION_MAP.get(item.casefold(), item) for item in parts if item)


def date_only(value: str) -> str:
    value = (value or "").strip()
    if not value:
        return ""
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).date().isoformat()
    except ValueError:
        if len(value) >= 10 and value[4] == "-" and value[7] == "-":
            return value[:10]
        raise ValueError(f"Invalid date or ISO timestamp: {value}")


def compact_row(row: dict[str, str]) -> dict[str, str]:
    if set(COLUMNS).issubset(row):
        status = normalize_status(row.get("当前状态", ""))
        submitted_date = date_only(row.get("投递日期", ""))
        return {
            "公司": row.get("公司", "").strip(),
            "岗位": row.get("岗位", "").strip(),
            "地点": normalize_locations(row.get("地点", "")),
            "官网入口": canonical_url(row.get("官网入口", "")),
            "是否已投递": "是" if status in SUBMITTED_STATUSES else "否",
            "投递日期": submitted_date if status in SUBMITTED_STATUSES else "",
            "当前状态": status,
        }
    if LEGACY_COLUMNS.issubset(row):
        status = normalize_status(row.get("status", ""))
        return {
            "公司": row.get("company", "").strip(),
            "岗位": row.get("role_title", "").strip(),
            "地点": normalize_locations(row.get("base_location", "")),
            "官网入口": canonical_url(row.get("job_url", "")),
            "是否已投递": "是" if status in SUBMITTED_STATUSES else "否",
            "投递日期": date_only(row.get("submitted_at", "")) if status in SUBMITTED_STATUSES else "",
            "当前状态": status,
        }
    raise ValueError(
        "Unsupported timeline schema. Expected the compact Chinese seven-column schema "
        "or the legacy application-timeline CSV schema."
    )


def read_timeline(path: Path) -> list[dict[str, str]]:
    if not path.exists():
        return []
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        return [compact_row(dict(row)) for row in reader]


def same_application(left: dict[str, str], right: dict[str, str]) -> bool:
    left_url = canonical_url(left.get("官网入口", ""))
    right_url = canonical_url(right.get("官网入口", ""))
    same_url = bool(left_url and right_url and left_url == right_url)
    if same_url:
        return True
    same_company = normalized_text(left.get("公司", "")) == normalized_text(right.get("公司", ""))
    same_role = normalized_text(left.get("岗位", "")) == normalized_text(right.get("岗位", ""))
    return same_company and same_role


def validate_transition(old_status: str, new_status: str, allow_reopen: bool) -> None:
    old_status = normalize_status(old_status)
    new_status = normalize_status(new_status)
    if old_status == "结果待确认" and allow_reopen and new_status in {"填写中", "待检查", "待提交"}:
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
    parser.add_argument("--base-location", default="")
    parser.add_argument("--job-url", default="")
    parser.add_argument("--submitted-at")
    parser.add_argument("--last-updated-at")
    parser.add_argument("--allow-reopen-after-no-application", action="store_true")

    # Accept the legacy CLI surface so existing callers do not fail. These values are
    # intentionally not persisted in the compact user-facing timeline.
    for option in [
        "company-id",
        "requisition-id",
        "application-mode",
        "resume-variant",
        "started-at",
        "application-id",
        "assessment-deadline",
        "follow-up-date",
        "notes",
    ]:
        parser.add_argument(f"--{option}")
    return parser.parse_args()


def build_candidate(args: argparse.Namespace) -> dict[str, str]:
    status = normalize_status(args.status)
    timestamp = args.submitted_at or args.last_updated_at or local_iso_now()
    return {
        "公司": args.company.strip(),
        "岗位": args.role_title.strip(),
        "地点": normalize_locations(args.base_location),
        "官网入口": canonical_url(args.job_url),
        "是否已投递": "是" if status in SUBMITTED_STATUSES else "否",
        "投递日期": date_only(timestamp) if status in SUBMITTED_STATUSES else "",
        "当前状态": status,
    }


def upsert(path: Path, candidate: dict[str, str], *, allow_reopen: bool = False) -> tuple[str, dict[str, str]]:
    rows = read_timeline(path)
    action = "created"
    for index, row in enumerate(rows):
        if same_application(row, candidate):
            validate_transition(row["当前状态"], candidate["当前状态"], allow_reopen)
            merged = dict(row)
            if not merged.get("公司") and candidate.get("公司"):
                merged["公司"] = candidate["公司"]
            for key in ["岗位", "地点", "官网入口"]:
                if candidate.get(key):
                    merged[key] = candidate[key]
            merged["当前状态"] = candidate["当前状态"]
            merged["是否已投递"] = candidate["是否已投递"]
            merged["投递日期"] = candidate["投递日期"] or row.get("投递日期", "")
            rows[index] = merged
            candidate = merged
            action = "updated"
            break
    else:
        rows.append(candidate)

    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temporary_name = tempfile.mkstemp(prefix=f".{path.name}.", dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8-sig", newline="") as handle:
            writer = csv.DictWriter(handle, fieldnames=COLUMNS, extrasaction="ignore")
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
    candidate = build_candidate(args)
    action, row = upsert(
        args.timeline,
        candidate,
        allow_reopen=args.allow_reopen_after_no_application,
    )
    print(f"{action}: {row['公司']} | {row['岗位']} | {row['当前状态']}")


if __name__ == "__main__":
    main()

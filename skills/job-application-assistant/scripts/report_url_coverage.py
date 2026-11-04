#!/usr/bin/env python3
"""Print an auditable URL-cache coverage summary by status and company category."""

from __future__ import annotations

import argparse
import json
from collections import Counter, defaultdict
from pathlib import Path


PREFIX_CATEGORY = {
    "CL": "chinese_listed",
    "MF": "multinational_foreign",
    "UH": "unicorn_high_growth",
    "SO": "state_owned_enterprise",
}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("--json", action="store_true", dest="as_json")
    args = parser.parse_args()

    rows = json.loads(args.cache.read_text(encoding="utf-8"))
    status_counts = Counter(row.get("url_status", "") for row in rows)
    by_category: dict[str, Counter[str]] = defaultdict(Counter)
    for row in rows:
        prefix = str(row.get("company_id", "")).split("-", 1)[0]
        category = PREFIX_CATEGORY.get(prefix, "unknown")
        by_category[category][row.get("url_status", "")] += 1

    summary = {
        "total": len(rows),
        "status_counts": dict(sorted(status_counts.items())),
        "by_category": {
            category: dict(sorted(counts.items()))
            for category, counts in sorted(by_category.items())
        },
    }
    if args.as_json:
        print(json.dumps(summary, ensure_ascii=False, indent=2))
        return

    print(f"total: {summary['total']}")
    for status, count in summary["status_counts"].items():
        print(f"{status}: {count}")
    print("by category:")
    for category, counts in summary["by_category"].items():
        print(f"  {category}: {dict(counts)}")


if __name__ == "__main__":
    main()

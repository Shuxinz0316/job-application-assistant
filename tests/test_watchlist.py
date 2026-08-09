from __future__ import annotations

import csv
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "skill/job-application-assistant/scripts/build_company_watchlist.py"
COLUMNS = [
    "company_id", "company", "company_aliases", "company_category", "opening_status",
    "active_flag", "hard_eligibility", "source_confidence",
    "evidence_checked_at", "next_check_date", "resume_fit_score", "timing_score",
]


def write_csv(path: Path, columns: list[str], rows: list[dict[str, str]]) -> None:
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=columns)
        writer.writeheader()
        writer.writerows(rows)


class WatchlistTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp = tempfile.TemporaryDirectory()
        self.directory = Path(self.temp.name)
        self.timeline = self.directory / "timeline.csv"
        self.candidates = self.directory / "candidates.csv"
        self.output = self.directory / "watchlist.csv"
        write_csv(self.timeline, ["company", "status"], [])
        base = {
            "company_id": "CL-001",
            "company_aliases": "",
            "company_category": "chinese_listed",
            "active_flag": "true",
            "hard_eligibility": "pass",
            "source_confidence": "official_current",
            "evidence_checked_at": "2026-08-01",
            "next_check_date": "2026-08-10",
            "resume_fit_score": "8",
            "timing_score": "5",
        }
        rows = [
            {**base, "company": "Open Co", "opening_status": "open"},
            {**base, "company_id": "CL-002", "company": "Closed Co", "opening_status": "closed"},
            {**base, "company_id": "CL-003", "company": "Stale Co", "opening_status": "open", "next_check_date": "2026-08-07"},
            {**base, "company_id": "CL-004", "company": "Ineligible Co", "opening_status": "open", "hard_eligibility": "fail"},
            {**base, "company_id": "CL-005", "company": "Watch Co", "opening_status": "unknown", "source_confidence": "official_historical"},
        ]
        write_csv(self.candidates, COLUMNS, rows)

    def tearDown(self) -> None:
        self.temp.cleanup()

    def run_script(self, *extra: str) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            [sys.executable, str(SCRIPT), str(self.timeline), str(self.candidates), str(self.output), "--today", "2026-08-08", *extra],
            text=True,
            capture_output=True,
            check=False,
        )

    def read_companies(self) -> list[str]:
        with self.output.open("r", encoding="utf-8", newline="") as handle:
            return [row["company"] for row in csv.DictReader(handle)]

    def test_apply_now_excludes_closed_stale_ineligible_and_watch(self) -> None:
        result = self.run_script()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.read_companies(), ["Open Co"])

    def test_watch_candidates_require_explicit_flag(self) -> None:
        result = self.run_script("--include-watch-candidates")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(set(self.read_companies()), {"Open Co", "Watch Co"})

    def test_submitted_company_is_not_recommended(self) -> None:
        write_csv(self.timeline, ["company", "status"], [{"company": "Open Co", "status": "submitted"}])
        result = self.run_script()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.read_companies(), [])

    def test_stable_company_id_blocks_renamed_duplicate(self) -> None:
        write_csv(
            self.timeline,
            ["company", "company_id", "status"],
            [{"company": "Former Brand Name", "company_id": "CL-001", "status": "submitted"}],
        )
        result = self.run_script()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.read_companies(), [])


if __name__ == "__main__":
    unittest.main()

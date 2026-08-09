from __future__ import annotations

import csv
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "skill/job-application-assistant/scripts/upsert_timeline.py"


class TimelineTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp = tempfile.TemporaryDirectory()
        self.timeline = Path(self.temp.name) / "timeline.csv"

    def tearDown(self) -> None:
        self.temp.cleanup()

    def run_upsert(self, *, company: str = "Example Co", role: str = "Analyst", req: str = "REQ-1", status: str, extra: list[str] | None = None) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            [
                sys.executable, str(SCRIPT), str(self.timeline),
                "--company", company, "--company-id", "CL-999",
                "--role-title", role, "--requisition-id", req,
                "--job-url", f"https://careers.example.test/jobs/{req}?source=test",
                "--status", status, *(extra or []),
            ],
            text=True,
            capture_output=True,
            check=False,
        )

    def rows(self) -> list[dict[str, str]]:
        with self.timeline.open("r", encoding="utf-8", newline="") as handle:
            return list(csv.DictReader(handle))

    def test_submitted_cannot_downgrade_to_draft(self) -> None:
        self.assertEqual(self.run_upsert(status="submitted").returncode, 0)
        result = self.run_upsert(status="draft")
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(self.rows()[0]["status"], "submitted")

    def test_invalid_status_is_rejected(self) -> None:
        result = self.run_upsert(status="clicked_submit_again")
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(self.timeline.exists())

    def test_uncertain_reopen_requires_conclusive_no_application_flag(self) -> None:
        self.assertEqual(self.run_upsert(status="submission_uncertain").returncode, 0)
        self.assertNotEqual(self.run_upsert(status="draft").returncode, 0)
        result = self.run_upsert(status="draft", extra=["--allow-reopen-after-no-application"])
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.rows()[0]["status"], "draft")

    def test_user_confirmed_can_advance_to_officially_verified(self) -> None:
        self.assertEqual(self.run_upsert(status="submitted_user_confirmed").returncode, 0)
        result = self.run_upsert(status="submitted")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.rows()[0]["status"], "submitted")


if __name__ == "__main__":
    unittest.main()

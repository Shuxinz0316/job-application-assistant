from __future__ import annotations

import json
import re
import unittest
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit


ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "skill/job-application-assistant"


class RepositorySafetyTests(unittest.TestCase):
    def test_skill_frontmatter_is_small_and_has_only_supported_keys(self) -> None:
        text = (SKILL / "SKILL.md").read_text(encoding="utf-8")
        match = re.match(r"\A---\n(.*?)\n---\n", text, re.DOTALL)
        self.assertIsNotNone(match)
        frontmatter = match.group(1)
        self.assertLessEqual(len(frontmatter.encode("utf-8")), 1024)
        keys = {line.split(":", 1)[0] for line in frontmatter.splitlines() if ":" in line}
        self.assertEqual(keys, {"name", "description"})
        self.assertFalse((SKILL / "README.md").exists())

    def test_url_cache_has_no_session_parameters_and_no_overclaimed_ats(self) -> None:
        rows = json.loads((SKILL / "assets/company-url-cache.json").read_text(encoding="utf-8"))
        self.assertEqual(len(rows), 400)
        forbidden = {"userid", "session", "sessionid", "sourcetoken", "referral", "invite", "tracking", "poc_token"}
        for row in rows:
            if row.get("url_status") == "official_ats_verified":
                self.assertTrue(row.get("official_backlink_url"), row.get("company_id"))
            for field in ("official_domain", "official_careers_url", "official_campus_url", "current_cycle_url", "canonical_final_url", "redirect_target", "official_backlink_url"):
                value = row.get(field) or ""
                keys = {key.casefold() for key, _ in parse_qsl(urlsplit(value).query)}
                self.assertFalse(keys & forbidden, f"{row.get('company_id')} {field}")

    def test_no_candidate_sensitive_fixture_is_bundled(self) -> None:
        national_id_pattern = re.compile(r"(?<!\d)\d{17}[\dXx](?!\d)")
        for file_path in SKILL.rglob("*"):
            if not file_path.is_file() or file_path.suffix in {".xlsx", ".png", ".pdf"}:
                continue
            text = file_path.read_text(encoding="utf-8", errors="ignore")
            self.assertIsNone(national_id_pattern.search(text), str(file_path))
            self.assertNotIn("/Users/", text, str(file_path))
            self.assertNotIn("Desktop/", text, str(file_path))


if __name__ == "__main__":
    unittest.main()

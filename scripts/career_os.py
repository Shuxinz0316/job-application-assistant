#!/usr/bin/env python3
"""Dependency-free local data engine for the Career OS plugin."""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import sqlite3
import unicodedata
import uuid
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any


DB_NAME = "career-os.sqlite3"
DEFAULT_OPPORTUNITY_WEIGHTS = {
    "resume_fit": 25,
    "growth": 15,
    "business_ownership": 10,
    "business_exposure": 10,
    "exit_opportunities": 10,
    "ai_resilience": 10,
    "location_fit": 8,
    "preference_fit": 7,
    "timing": 5,
}
DEFAULT_OFFER_WEIGHTS = {
    "growth": 20,
    "business_ownership": 15,
    "compensation": 15,
    "exit_opportunities": 15,
    "location": 10,
    "work_life_balance": 10,
    "manager_team": 10,
    "ai_resilience": 5,
}
CONFIDENCE_VALUES = {
    "official": 1.0,
    "user_confirmed": 1.0,
    "corroborated": 0.9,
    "historical": 0.75,
    "inference": 0.65,
    "unknown": 0.4,
}
APPLICATION_STATUSES = {
    "not_started",
    "draft",
    "ready_for_review",
    "ready_to_submit",
    "submission_uncertain",
    "submitted",
    "submitted_user_confirmed",
    "withdrawn",
}
RECRUITING_STAGES = {
    "discovered",
    "shortlisted",
    "applied",
    "oa",
    "interview_1",
    "interview_2",
    "hr",
    "offer",
    "rejected",
    "withdrawn",
    "archived",
}
OPENING_STATUSES = {"open", "upcoming_confirmed", "expected", "closed", "unknown"}
BUCKETS = {"dream", "core", "safety", "applied", "archived", "unclassified"}
ELIGIBILITY = {"pass", "fail", "review_required"}
APPLICATION_TRANSITIONS = {
    "not_started": APPLICATION_STATUSES,
    "draft": APPLICATION_STATUSES,
    "ready_for_review": APPLICATION_STATUSES,
    "ready_to_submit": APPLICATION_STATUSES,
    "submission_uncertain": {
        "submission_uncertain",
        "submitted",
        "submitted_user_confirmed",
        "withdrawn",
    },
    "submitted_user_confirmed": {"submitted_user_confirmed", "submitted"},
    "submitted": {"submitted"},
    "withdrawn": {"withdrawn"},
}
LEARNING_STAGE_VALUES = {
    "applied": 0.0,
    "oa": 0.35,
    "interview_1": 0.65,
    "interview_2": 0.8,
    "hr": 0.9,
    "offer": 1.0,
    "rejected": 0.0,
    "archived": 0.0,
}
TERMINAL_OR_PROGRESS_STAGES = set(LEARNING_STAGE_VALUES) - {"applied"}


def utc_now() -> str:
    return datetime.now().astimezone().replace(microsecond=0).isoformat()


def normalize(value: str) -> str:
    value = unicodedata.normalize("NFKC", value or "").casefold()
    return "".join(character for character in value if character.isalnum())


def stable_id(prefix: str, *parts: str) -> str:
    digest = hashlib.sha256("\x1f".join(normalize(part) for part in parts).encode()).hexdigest()[:16]
    return f"{prefix}_{digest}"


def parse_json(value: str | None, *, fallback: Any) -> Any:
    if not value:
        return fallback
    if value.startswith("@"):
        return json.loads(Path(value[1:]).read_text(encoding="utf-8"))
    return json.loads(value)


def json_text(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False, sort_keys=True)


def parse_iso_date(value: str | None) -> str | None:
    if not value:
        return None
    return date.fromisoformat(value[:10]).isoformat()


def runtime_paths(root: Path) -> tuple[Path, Path]:
    root = root.expanduser().resolve()
    root.mkdir(parents=True, exist_ok=True)
    return root, root / DB_NAME


SCHEMA = """
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS strategy_profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  target_portfolio_json TEXT NOT NULL,
  opportunity_weights_json TEXT NOT NULL,
  offer_weights_json TEXT NOT NULL,
  constraints_json TEXT NOT NULL,
  preferences_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS resume_versions (
  resume_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_sha256 TEXT NOT NULL,
  role_families_json TEXT NOT NULL,
  language TEXT NOT NULL,
  notes TEXT NOT NULL,
  verified_at TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  UNIQUE(file_sha256, name)
);
CREATE TABLE IF NOT EXISTS companies (
  company_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  normalized_name TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL DEFAULT '',
  official_careers_url TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS opportunities (
  opportunity_id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES companies(company_id),
  requisition_id TEXT NOT NULL DEFAULT '',
  business_unit TEXT NOT NULL DEFAULT '',
  role_title TEXT NOT NULL,
  role_family TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  employment_type TEXT NOT NULL DEFAULT '',
  graduation_window TEXT NOT NULL DEFAULT '',
  job_url TEXT NOT NULL DEFAULT '',
  deadline TEXT,
  opening_status TEXT NOT NULL DEFAULT 'unknown',
  bucket TEXT NOT NULL DEFAULT 'unclassified',
  eligibility TEXT NOT NULL DEFAULT 'review_required',
  source_url TEXT NOT NULL DEFAULT '',
  source_confidence TEXT NOT NULL DEFAULT 'unknown',
  evidence_checked_at TEXT,
  score_json TEXT NOT NULL DEFAULT '{}',
  overall_score REAL,
  confidence_score REAL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS applications (
  application_id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL UNIQUE REFERENCES opportunities(opportunity_id),
  resume_id TEXT REFERENCES resume_versions(resume_id),
  application_status TEXT NOT NULL DEFAULT 'not_started',
  recruiting_stage TEXT NOT NULL DEFAULT 'discovered',
  submitted_at TEXT,
  next_action TEXT NOT NULL DEFAULT '',
  next_action_due TEXT,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS application_events (
  event_id INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id TEXT NOT NULL REFERENCES applications(application_id),
  event_type TEXT NOT NULL,
  event_at TEXT NOT NULL,
  source TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS interviews (
  interview_id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES applications(application_id),
  round_name TEXT NOT NULL,
  scheduled_at TEXT,
  format TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'scheduled',
  preparation_json TEXT NOT NULL DEFAULT '{}',
  reflection TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS offers (
  offer_id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL UNIQUE REFERENCES applications(application_id),
  decision_deadline TEXT,
  terms_json TEXT NOT NULL DEFAULT '{}',
  dimensions_json TEXT NOT NULL DEFAULT '{}',
  weights_json TEXT NOT NULL DEFAULT '{}',
  overall_score REAL,
  status TEXT NOT NULL DEFAULT 'active',
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_opportunities_deadline ON opportunities(deadline);
CREATE INDEX IF NOT EXISTS idx_events_at ON application_events(event_at);
CREATE INDEX IF NOT EXISTS idx_applications_stage ON applications(recruiting_stage);
"""


def connect(root: Path) -> tuple[Path, sqlite3.Connection]:
    resolved_root, db_path = runtime_paths(root)
    connection = sqlite3.connect(db_path)
    connection.row_factory = sqlite3.Row
    connection.executescript(SCHEMA)
    connection.execute(
        "INSERT OR IGNORE INTO meta(key, value) VALUES('schema_version', '1')"
    )
    connection.execute(
        """INSERT OR IGNORE INTO strategy_profile(
        id, target_portfolio_json, opportunity_weights_json, offer_weights_json,
        constraints_json, preferences_json, updated_at
        ) VALUES(1, '{}', ?, ?, '{}', '{}', ?)""",
        (json_text(DEFAULT_OPPORTUNITY_WEIGHTS), json_text(DEFAULT_OFFER_WEIGHTS), utc_now()),
    )
    connection.commit()
    return resolved_root, connection


def fetch_one(connection: sqlite3.Connection, query: str, params: tuple[Any, ...]) -> sqlite3.Row:
    row = connection.execute(query, params).fetchone()
    if row is None:
        raise ValueError("Requested Career OS record was not found")
    return row


def print_json(payload: Any) -> None:
    print(json.dumps(payload, ensure_ascii=False, indent=2, sort_keys=True))


def cmd_init(args: argparse.Namespace) -> None:
    root, connection = connect(args.root)
    connection.close()
    print_json({"status": "initialized", "root": str(root), "database": str(root / DB_NAME), "schema_version": 1})


def cmd_set_strategy(args: argparse.Namespace) -> None:
    _, connection = connect(args.root)
    current = fetch_one(connection, "SELECT * FROM strategy_profile WHERE id = 1", ())
    target = parse_json(args.target_portfolio, fallback=json.loads(current["target_portfolio_json"]))
    opportunity_weights = parse_json(args.opportunity_weights, fallback=json.loads(current["opportunity_weights_json"]))
    offer_weights = parse_json(args.offer_weights, fallback=json.loads(current["offer_weights_json"]))
    constraints = parse_json(args.constraints, fallback=json.loads(current["constraints_json"]))
    preferences = parse_json(args.preferences, fallback=json.loads(current["preferences_json"]))
    for label, weights in (("opportunity", opportunity_weights), ("offer", offer_weights)):
        if not isinstance(weights, dict) or not weights or any(float(value) < 0 for value in weights.values()):
            raise ValueError(f"{label} weights must be a non-empty JSON object with non-negative values")
    connection.execute(
        """UPDATE strategy_profile SET target_portfolio_json=?, opportunity_weights_json=?,
        offer_weights_json=?, constraints_json=?, preferences_json=?, updated_at=? WHERE id=1""",
        (json_text(target), json_text(opportunity_weights), json_text(offer_weights), json_text(constraints), json_text(preferences), utc_now()),
    )
    connection.commit()
    connection.close()
    print_json({"status": "strategy_updated", "target_portfolio": target, "constraints": constraints, "preferences": preferences})


def cmd_register_resume(args: argparse.Namespace) -> None:
    file_path = args.file.expanduser().resolve()
    if not file_path.is_file():
        raise ValueError(f"Resume file does not exist: {file_path}")
    digest = hashlib.sha256(file_path.read_bytes()).hexdigest()
    resume_id = args.resume_id or f"resume_{digest[:16]}"
    roles = [item.strip() for item in args.role_family if item.strip()]
    _, connection = connect(args.root)
    connection.execute(
        """INSERT INTO resume_versions(
        resume_id, name, file_path, file_sha256, role_families_json, language, notes, verified_at, active
        ) VALUES(?, ?, ?, ?, ?, ?, ?, ?, 1)
        ON CONFLICT(resume_id) DO UPDATE SET name=excluded.name, file_path=excluded.file_path,
        file_sha256=excluded.file_sha256, role_families_json=excluded.role_families_json,
        language=excluded.language, notes=excluded.notes, verified_at=excluded.verified_at, active=1""",
        (resume_id, args.name, str(file_path), digest, json_text(roles), args.language, args.notes or "", utc_now()),
    )
    connection.commit()
    connection.close()
    print_json({"status": "resume_registered", "resume_id": resume_id, "name": args.name, "sha256": digest, "role_families": roles})


def cmd_recommend_resume(args: argparse.Namespace) -> None:
    _, connection = connect(args.root)
    rows = connection.execute("SELECT * FROM resume_versions WHERE active=1 ORDER BY verified_at DESC").fetchall()
    connection.close()
    ranked = []
    wanted_role = normalize(args.role_family or "")
    wanted_language = normalize(args.language or "")
    for row in rows:
        roles = json.loads(row["role_families_json"])
        role_match = 1.0 if wanted_role and any(normalize(role) == wanted_role for role in roles) else 0.0
        language_match = 1.0 if wanted_language and normalize(row["language"]) == wanted_language else 0.0
        score = round(role_match * 80 + language_match * 20, 2)
        reasons = []
        if role_match:
            reasons.append("role_family_match")
        if language_match:
            reasons.append("language_match")
        ranked.append({
            "resume_id": row["resume_id"],
            "name": row["name"],
            "role_families": roles,
            "language": row["language"],
            "verified_at": row["verified_at"],
            "match_score": score,
            "reasons": reasons,
            "requires_upload_confirmation": True,
        })
    ranked.sort(key=lambda item: (-item["match_score"], item["name"]))
    print_json({"status": "resume_recommendations", "recommendations": ranked})


def cmd_upsert_opportunity(args: argparse.Namespace) -> None:
    if args.opening_status not in OPENING_STATUSES:
        raise ValueError(f"Invalid opening status: {args.opening_status}")
    if args.bucket not in BUCKETS:
        raise ValueError(f"Invalid bucket: {args.bucket}")
    if args.eligibility not in ELIGIBILITY:
        raise ValueError(f"Invalid eligibility: {args.eligibility}")
    company_id = args.company_id or stable_id("company", args.company)
    identity = args.requisition_id or args.job_url or f"{args.role}|{args.location}"
    opportunity_id = args.opportunity_id or stable_id("opp", company_id, identity)
    now = utc_now()
    _, connection = connect(args.root)
    connection.execute(
        """INSERT INTO companies(company_id, name, normalized_name, category, official_careers_url, updated_at)
        VALUES(?, ?, ?, ?, ?, ?)
        ON CONFLICT(company_id) DO UPDATE SET name=excluded.name, category=excluded.category,
        official_careers_url=CASE WHEN excluded.official_careers_url='' THEN companies.official_careers_url ELSE excluded.official_careers_url END,
        updated_at=excluded.updated_at""",
        (company_id, args.company, normalize(args.company), args.company_category or "", args.official_careers_url or "", now),
    )
    connection.execute(
        """INSERT INTO opportunities(
        opportunity_id, company_id, requisition_id, business_unit, role_title, role_family,
        location, employment_type, graduation_window, job_url, deadline, opening_status,
        bucket, eligibility, source_url, source_confidence, evidence_checked_at, created_at, updated_at
        ) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(opportunity_id) DO UPDATE SET requisition_id=excluded.requisition_id,
        business_unit=excluded.business_unit, role_title=excluded.role_title,
        role_family=excluded.role_family, location=excluded.location,
        employment_type=excluded.employment_type, graduation_window=excluded.graduation_window,
        job_url=excluded.job_url, deadline=excluded.deadline, opening_status=excluded.opening_status,
        bucket=excluded.bucket, eligibility=excluded.eligibility, source_url=excluded.source_url,
        source_confidence=excluded.source_confidence, evidence_checked_at=excluded.evidence_checked_at,
        updated_at=excluded.updated_at""",
        (
            opportunity_id, company_id, args.requisition_id or "", args.business_unit or "",
            args.role, args.role_family or "", args.location or "", args.employment_type or "",
            args.graduation_window or "", args.job_url or "", parse_iso_date(args.deadline),
            args.opening_status, args.bucket, args.eligibility, args.source_url or "",
            args.source_confidence, parse_iso_date(args.evidence_checked_at), now, now,
        ),
    )
    connection.commit()
    connection.close()
    print_json({"status": "opportunity_upserted", "opportunity_id": opportunity_id, "company_id": company_id})


def score_components(components: dict[str, Any], weights: dict[str, Any]) -> tuple[float, float, dict[str, Any]]:
    used_weight = 0.0
    weighted_value = 0.0
    weighted_confidence = 0.0
    normalized: dict[str, Any] = {}
    for name, weight_value in weights.items():
        if name not in components:
            continue
        raw = components[name]
        item = {"value": raw} if isinstance(raw, (int, float)) else dict(raw)
        value = float(item.get("value"))
        if not 0 <= value <= 5:
            raise ValueError(f"Component {name} must be between 0 and 5")
        confidence_name = item.get("confidence", "unknown")
        if confidence_name not in CONFIDENCE_VALUES:
            raise ValueError(f"Unknown confidence label for {name}: {confidence_name}")
        weight = float(weight_value)
        used_weight += weight
        weighted_value += value / 5 * weight
        weighted_confidence += CONFIDENCE_VALUES[confidence_name] * weight
        normalized[name] = {
            "value": value,
            "confidence": confidence_name,
            "evidence": item.get("evidence", ""),
            "weight": weight,
        }
    if used_weight <= 0:
        raise ValueError("No scored component matches the active weight profile")
    return round(weighted_value / used_weight * 100, 2), round(weighted_confidence / used_weight * 100, 2), normalized


def cmd_score_opportunity(args: argparse.Namespace) -> None:
    components = parse_json(args.components, fallback={})
    _, connection = connect(args.root)
    opportunity = fetch_one(connection, "SELECT * FROM opportunities WHERE opportunity_id=?", (args.opportunity_id,))
    strategy = fetch_one(connection, "SELECT opportunity_weights_json FROM strategy_profile WHERE id=1", ())
    weights = parse_json(args.weights, fallback=json.loads(strategy["opportunity_weights_json"]))
    overall, confidence, normalized_components = score_components(components, weights)
    payload = {"components": normalized_components, "weights": weights, "explanation": args.explanation or ""}
    connection.execute(
        "UPDATE opportunities SET score_json=?, overall_score=?, confidence_score=?, updated_at=? WHERE opportunity_id=?",
        (json_text(payload), overall, confidence, utc_now(), args.opportunity_id),
    )
    connection.commit()
    connection.close()
    print_json({"status": "opportunity_scored", "opportunity_id": opportunity["opportunity_id"], "overall_score": overall, "confidence_score": confidence, "components": normalized_components})


def cmd_start_application(args: argparse.Namespace) -> None:
    if args.application_status not in APPLICATION_STATUSES:
        raise ValueError(f"Invalid application status: {args.application_status}")
    if args.recruiting_stage not in RECRUITING_STAGES:
        raise ValueError(f"Invalid recruiting stage: {args.recruiting_stage}")
    _, connection = connect(args.root)
    fetch_one(connection, "SELECT opportunity_id FROM opportunities WHERE opportunity_id=?", (args.opportunity_id,))
    if args.resume_id:
        fetch_one(connection, "SELECT resume_id FROM resume_versions WHERE resume_id=?", (args.resume_id,))
    application_id = stable_id("app", args.opportunity_id)
    now = utc_now()
    connection.execute(
        """INSERT INTO applications(
        application_id, opportunity_id, resume_id, application_status, recruiting_stage,
        next_action, next_action_due, updated_at
        ) VALUES(?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(opportunity_id) DO UPDATE SET
        resume_id=COALESCE(excluded.resume_id, applications.resume_id),
        application_status=excluded.application_status, recruiting_stage=excluded.recruiting_stage,
        next_action=excluded.next_action, next_action_due=excluded.next_action_due, updated_at=excluded.updated_at""",
        (application_id, args.opportunity_id, args.resume_id, args.application_status, args.recruiting_stage, args.next_action or "", parse_iso_date(args.next_action_due), now),
    )
    connection.execute(
        "INSERT INTO application_events(application_id, event_type, event_at, source, note) VALUES(?, 'application_started', ?, 'user', '')",
        (application_id, now),
    )
    connection.commit()
    connection.close()
    print_json({"status": "application_started", "application_id": application_id})


def cmd_record_event(args: argparse.Namespace) -> None:
    _, connection = connect(args.root)
    application = fetch_one(connection, "SELECT * FROM applications WHERE application_id=?", (args.application_id,))
    new_application_status = args.application_status or application["application_status"]
    new_stage = args.recruiting_stage or application["recruiting_stage"]
    if new_application_status not in APPLICATION_STATUSES:
        raise ValueError(f"Invalid application status: {new_application_status}")
    if new_stage not in RECRUITING_STAGES:
        raise ValueError(f"Invalid recruiting stage: {new_stage}")
    if new_application_status not in APPLICATION_TRANSITIONS[application["application_status"]]:
        raise ValueError(f"Unsafe application transition: {application['application_status']} -> {new_application_status}")
    event_at = args.event_at or utc_now()
    submitted_at = application["submitted_at"]
    if new_application_status in {"submitted", "submitted_user_confirmed"} and not submitted_at:
        submitted_at = event_at
    connection.execute(
        """UPDATE applications SET application_status=?, recruiting_stage=?, submitted_at=?,
        next_action=?, next_action_due=?, updated_at=? WHERE application_id=?""",
        (new_application_status, new_stage, submitted_at, args.next_action if args.next_action is not None else application["next_action"], parse_iso_date(args.next_action_due) if args.next_action_due else application["next_action_due"], utc_now(), args.application_id),
    )
    connection.execute(
        "INSERT INTO application_events(application_id, event_type, event_at, source, note) VALUES(?, ?, ?, ?, ?)",
        (args.application_id, args.event_type, event_at, args.source, args.note or ""),
    )
    connection.commit()
    connection.close()
    print_json({"status": "event_recorded", "application_id": args.application_id, "application_status": new_application_status, "recruiting_stage": new_stage})


def cmd_record_interview(args: argparse.Namespace) -> None:
    preparation = parse_json(args.preparation, fallback={})
    _, connection = connect(args.root)
    fetch_one(connection, "SELECT application_id FROM applications WHERE application_id=?", (args.application_id,))
    interview_id = args.interview_id or f"interview_{uuid.uuid4().hex[:16]}"
    now = utc_now()
    connection.execute(
        """INSERT INTO interviews(interview_id, application_id, round_name, scheduled_at, format,
        status, preparation_json, reflection, created_at, updated_at)
        VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(interview_id) DO UPDATE SET scheduled_at=excluded.scheduled_at,
        format=excluded.format, status=excluded.status, preparation_json=excluded.preparation_json,
        reflection=excluded.reflection, updated_at=excluded.updated_at""",
        (interview_id, args.application_id, args.round_name, args.scheduled_at, args.format or "", args.status, json_text(preparation), args.reflection or "", now, now),
    )
    connection.commit()
    connection.close()
    print_json({"status": "interview_recorded", "interview_id": interview_id, "round": args.round_name})


def cmd_interview_brief(args: argparse.Namespace) -> None:
    _, connection = connect(args.root)
    target = fetch_one(
        connection,
        """SELECT a.application_id, o.company_id, o.role_family, o.role_title, c.name AS company
        FROM applications a JOIN opportunities o ON o.opportunity_id=a.opportunity_id
        JOIN companies c ON c.company_id=o.company_id WHERE a.application_id=?""",
        (args.application_id,),
    )
    current = [dict(row) for row in connection.execute(
        """SELECT interview_id, round_name, scheduled_at, format, status, preparation_json, reflection
        FROM interviews WHERE application_id=? ORDER BY COALESCE(scheduled_at, created_at)""",
        (args.application_id,),
    ).fetchall()]
    related = [dict(row) for row in connection.execute(
        """SELECT c.name AS company, o.role_title, o.role_family, i.round_name,
        i.format, i.reflection, i.preparation_json, i.updated_at
        FROM interviews i JOIN applications a ON a.application_id=i.application_id
        JOIN opportunities o ON o.opportunity_id=a.opportunity_id
        JOIN companies c ON c.company_id=o.company_id
        WHERE i.application_id<>? AND i.status='completed' AND i.reflection<>''
        AND (o.company_id=? OR (o.role_family<>'' AND o.role_family=?))
        ORDER BY i.updated_at DESC LIMIT 20""",
        (args.application_id, target["company_id"], target["role_family"]),
    ).fetchall()]
    connection.close()
    for item in current:
        item["preparation"] = json.loads(item.pop("preparation_json"))
    for item in related:
        item["preparation"] = json.loads(item.pop("preparation_json"))
    print_json({
        "status": "interview_brief",
        "target": {"company": target["company"], "role_title": target["role_title"], "role_family": target["role_family"]},
        "current_rounds": current,
        "related_private_reflections": related,
    })


def cmd_record_offer(args: argparse.Namespace) -> None:
    terms = parse_json(args.terms, fallback={})
    dimensions = parse_json(args.dimensions, fallback={})
    _, connection = connect(args.root)
    fetch_one(connection, "SELECT application_id FROM applications WHERE application_id=?", (args.application_id,))
    strategy = fetch_one(connection, "SELECT offer_weights_json FROM strategy_profile WHERE id=1", ())
    weights = parse_json(args.weights, fallback=json.loads(strategy["offer_weights_json"]))
    overall, confidence, normalized_dimensions = score_components(dimensions, weights)
    offer_id = args.offer_id or stable_id("offer", args.application_id)
    connection.execute(
        """INSERT INTO offers(offer_id, application_id, decision_deadline, terms_json,
        dimensions_json, weights_json, overall_score, status, updated_at)
        VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(application_id) DO UPDATE SET decision_deadline=excluded.decision_deadline,
        terms_json=excluded.terms_json, dimensions_json=excluded.dimensions_json,
        weights_json=excluded.weights_json, overall_score=excluded.overall_score,
        status=excluded.status, updated_at=excluded.updated_at""",
        (offer_id, args.application_id, parse_iso_date(args.decision_deadline), json_text(terms), json_text(normalized_dimensions), json_text(weights), overall, args.status, utc_now()),
    )
    event_at = utc_now()
    connection.execute(
        "UPDATE applications SET recruiting_stage='offer', updated_at=? WHERE application_id=?",
        (event_at, args.application_id),
    )
    connection.execute(
        "INSERT INTO application_events(application_id, event_type, event_at, source, note) VALUES(?, 'offer_recorded', ?, 'user', '')",
        (args.application_id, event_at),
    )
    connection.commit()
    connection.close()
    print_json({"status": "offer_recorded", "offer_id": offer_id, "overall_score": overall, "confidence_score": confidence, "dimensions": normalized_dimensions})


def cmd_compare_offers(args: argparse.Namespace) -> None:
    _, connection = connect(args.root)
    strategy = fetch_one(connection, "SELECT offer_weights_json FROM strategy_profile WHERE id=1", ())
    override_weights = parse_json(args.weights, fallback=json.loads(strategy["offer_weights_json"]))
    rows = connection.execute(
        """SELECT f.*, c.name AS company, o.role_title, o.location
        FROM offers f JOIN applications a ON a.application_id=f.application_id
        JOIN opportunities o ON o.opportunity_id=a.opportunity_id
        JOIN companies c ON c.company_id=o.company_id
        WHERE f.status IN ('active','accepted')"""
    ).fetchall()
    connection.close()
    ranked = []
    for row in rows:
        dimensions = json.loads(row["dimensions_json"])
        overall, confidence, normalized_dimensions = score_components(dimensions, override_weights)
        item = {
            "offer_id": row["offer_id"],
            "company": row["company"],
            "role_title": row["role_title"],
            "location": row["location"],
            "decision_deadline": row["decision_deadline"],
            "status": row["status"],
            "overall_score": overall,
            "confidence_score": confidence,
            "dimensions": normalized_dimensions,
        }
        if args.include_terms:
            item["terms"] = json.loads(row["terms_json"])
        ranked.append(item)
    ranked.sort(key=lambda item: (-item["overall_score"], -item["confidence_score"], item["company"]))
    for index, item in enumerate(ranked, start=1):
        item["rank"] = index
    print_json({"status": "offer_comparison", "weights": override_weights, "offers": ranked})


def dashboard_payload(connection: sqlite3.Connection, *, today: date) -> dict[str, Any]:
    applications = connection.execute(
        """SELECT a.*, o.role_family, o.deadline, o.bucket, o.overall_score,
        c.name AS company, o.role_title FROM applications a
        JOIN opportunities o ON o.opportunity_id=a.opportunity_id
        JOIN companies c ON c.company_id=o.company_id"""
    ).fetchall()
    stages = Counter(row["recruiting_stage"] for row in applications)
    application_statuses = Counter(row["application_status"] for row in applications)
    applied = sum(1 for row in applications if row["application_status"] in {"submitted", "submitted_user_confirmed"})
    interviewed = sum(1 for row in applications if row["recruiting_stage"] in {"interview_1", "interview_2", "hr", "offer"})
    offered = sum(1 for row in applications if row["recruiting_stage"] == "offer")
    due = connection.execute(
        """SELECT o.opportunity_id, c.name AS company, o.role_title, o.deadline, o.overall_score
        FROM opportunities o JOIN companies c ON c.company_id=o.company_id
        WHERE o.deadline IS NOT NULL AND o.deadline>=? AND o.deadline<=?
        AND o.opening_status IN ('open','upcoming_confirmed')
        ORDER BY o.deadline, o.overall_score DESC""",
        (today.isoformat(), (today + timedelta(days=14)).isoformat()),
    ).fetchall()
    role_mix = Counter((row["role_family"] or "unclassified") for row in applications if row["application_status"] in {"submitted", "submitted_user_confirmed"})
    return {
        "as_of": today.isoformat(),
        "applications": len(applications),
        "application_statuses": dict(application_statuses),
        "recruiting_stages": dict(stages),
        "conversion": {
            "submitted": applied,
            "interviewed": interviewed,
            "offers": offered,
            "interview_rate": round(interviewed / applied, 4) if applied else None,
            "offer_rate": round(offered / applied, 4) if applied else None,
        },
        "submitted_role_mix": dict(role_mix),
        "deadlines_next_14_days": [dict(row) for row in due],
    }


def cmd_portfolio_analysis(args: argparse.Namespace) -> None:
    _, connection = connect(args.root)
    strategy = fetch_one(connection, "SELECT target_portfolio_json FROM strategy_profile WHERE id=1", ())
    target = json.loads(strategy["target_portfolio_json"])
    rows = connection.execute(
        """SELECT COALESCE(NULLIF(o.role_family,''),'unclassified') AS role_family,
        a.application_status, a.recruiting_stage
        FROM applications a JOIN opportunities o ON o.opportunity_id=a.opportunity_id"""
    ).fetchall()
    connection.close()
    submitted = [row for row in rows if row["application_status"] in {"submitted", "submitted_user_confirmed"}]
    counts = Counter(row["role_family"] for row in submitted)
    total = len(submitted)
    actual = {name: round(count / total, 4) for name, count in counts.items()} if total else {}
    gaps = []
    for family, target_share in target.items():
        target_value = float(target_share)
        actual_value = actual.get(family, 0.0)
        gaps.append({
            "role_family": family,
            "target_share": target_value,
            "actual_share": actual_value,
            "gap": round(target_value - actual_value, 4),
            "signal": "underweight" if actual_value + 0.05 < target_value else "overweight" if actual_value - 0.05 > target_value else "balanced",
        })
    gaps.sort(key=lambda item: (-item["gap"], item["role_family"]))
    print_json({"status": "portfolio_analysis", "submitted_total": total, "counts": dict(counts), "actual_mix": actual, "target_mix": target, "gaps": gaps})


def learning_group_stats(
    rows: list[sqlite3.Row],
    *,
    key: str,
    today: date,
    observation_days: int,
    min_sample: int,
    prior_strength: float,
    global_mean: float,
) -> dict[str, dict[str, Any]]:
    cutoff = today - timedelta(days=observation_days)
    groups: dict[str, list[sqlite3.Row]] = {}
    for row in rows:
        group_name = row[key] or "unclassified"
        groups.setdefault(group_name, []).append(row)

    result: dict[str, dict[str, Any]] = {}
    for group_name, group_rows in sorted(groups.items()):
        stage_counts = Counter(row["recruiting_stage"] for row in group_rows)
        matured: list[sqlite3.Row] = []
        pending = 0
        excluded = 0
        for row in group_rows:
            stage = row["recruiting_stage"]
            if stage == "withdrawn" or stage not in LEARNING_STAGE_VALUES:
                excluded += 1
                continue
            submitted_at = row["submitted_at"]
            submitted_date = date.fromisoformat(submitted_at[:10]) if submitted_at else None
            is_mature = stage in TERMINAL_OR_PROGRESS_STAGES or (
                stage == "applied" and submitted_date is not None and submitted_date <= cutoff
            )
            if is_mature:
                matured.append(row)
            else:
                pending += 1

        matured_count = len(matured)
        score_sum = sum(LEARNING_STAGE_VALUES[row["recruiting_stage"]] for row in matured)
        raw_score = score_sum / matured_count if matured_count else None
        smoothed_score = (
            (score_sum + prior_strength * global_mean) / (matured_count + prior_strength)
            if matured_count or prior_strength
            else global_mean
        )
        if matured_count < min_sample:
            confidence = "insufficient_sample"
        elif matured_count < min_sample * 2:
            confidence = "low"
        elif matured_count < min_sample * 4:
            confidence = "medium"
        else:
            confidence = "high"
        result[group_name] = {
            "submitted_n": len(group_rows),
            "matured_n": matured_count,
            "pending_n": pending,
            "excluded_n": excluded,
            "stage_counts": dict(sorted(stage_counts.items())),
            "raw_outcome_score": round(raw_score, 4) if raw_score is not None else None,
            "smoothed_outcome_score": round(smoothed_score, 4),
            "confidence": confidence,
            "eligible_for_adjustment": matured_count >= min_sample,
        }
    return result


def bounded_weight_proposal(
    baseline: dict[str, float],
    signals: dict[str, dict[str, Any]],
    *,
    global_mean: float,
    max_shift: float,
    exploration_floor: float,
) -> tuple[dict[str, float], float]:
    multipliers: dict[str, float] = {}
    for family in baseline:
        signal = signals.get(family)
        if not signal or not signal["eligible_for_adjustment"] or global_mean <= 0:
            multipliers[family] = 1.0
            continue
        relative = signal["smoothed_outcome_score"] / global_mean
        multipliers[family] = min(1.25, max(0.75, relative))

    weighted = {family: baseline[family] * multipliers[family] for family in baseline}
    weighted_total = sum(weighted.values())
    raw = {family: value / weighted_total for family, value in weighted.items()}

    alpha = 1.0
    for family, base in baseline.items():
        delta = raw[family] - base
        if delta:
            alpha = min(alpha, max_shift / abs(delta))
        lower_bound = min(base, exploration_floor)
        if delta < 0 and raw[family] < lower_bound:
            alpha = min(alpha, (base - lower_bound) / (-delta))
    alpha = max(0.0, min(1.0, alpha))
    proposed = {
        family: round(base + alpha * (raw[family] - base), 4)
        for family, base in baseline.items()
    }
    rounding_gap = round(1.0 - sum(proposed.values()), 4)
    if proposed and rounding_gap:
        anchor = max(proposed, key=proposed.get)
        proposed[anchor] = round(proposed[anchor] + rounding_gap, 4)
    return proposed, round(alpha, 4)


def cmd_learn_strategy(args: argparse.Namespace) -> None:
    if args.min_sample < 2:
        raise ValueError("min-sample must be at least 2")
    if args.observation_days < 1:
        raise ValueError("observation-days must be positive")
    if args.prior_strength < 0:
        raise ValueError("prior-strength must be non-negative")
    if not 0 < args.max_shift <= 0.25:
        raise ValueError("max-shift must be greater than 0 and at most 0.25")
    if not 0 <= args.exploration_floor < 0.5:
        raise ValueError("exploration-floor must be between 0 and 0.5")

    today = date.fromisoformat(args.today) if args.today else date.today()
    _, connection = connect(args.root)
    strategy = fetch_one(connection, "SELECT target_portfolio_json FROM strategy_profile WHERE id=1", ())
    target = json.loads(strategy["target_portfolio_json"])
    rows = connection.execute(
        """SELECT a.application_id, a.resume_id, a.application_status, a.recruiting_stage,
        a.submitted_at, COALESCE(NULLIF(o.role_family,''),'unclassified') AS role_family,
        COALESCE(r.name, a.resume_id, 'unregistered') AS resume_version
        FROM applications a
        JOIN opportunities o ON o.opportunity_id=a.opportunity_id
        LEFT JOIN resume_versions r ON r.resume_id=a.resume_id
        WHERE a.application_status IN ('submitted','submitted_user_confirmed')"""
    ).fetchall()
    connection.close()

    learnable_rows = [
        row for row in rows
        if row["recruiting_stage"] in LEARNING_STAGE_VALUES
        and row["recruiting_stage"] != "withdrawn"
    ]
    cutoff = today - timedelta(days=args.observation_days)
    matured_rows = []
    for row in learnable_rows:
        stage = row["recruiting_stage"]
        submitted_at = row["submitted_at"]
        submitted_date = date.fromisoformat(submitted_at[:10]) if submitted_at else None
        if stage in TERMINAL_OR_PROGRESS_STAGES or (
            stage == "applied" and submitted_date is not None and submitted_date <= cutoff
        ):
            matured_rows.append(row)
    global_mean = (
        sum(LEARNING_STAGE_VALUES[row["recruiting_stage"]] for row in matured_rows) / len(matured_rows)
        if matured_rows
        else 0.5
    )
    role_stats = learning_group_stats(
        rows,
        key="role_family",
        today=today,
        observation_days=args.observation_days,
        min_sample=args.min_sample,
        prior_strength=args.prior_strength,
        global_mean=global_mean,
    )
    resume_stats = learning_group_stats(
        rows,
        key="resume_version",
        today=today,
        observation_days=args.observation_days,
        min_sample=args.min_sample,
        prior_strength=args.prior_strength,
        global_mean=global_mean,
    )

    warnings = []
    proposed: dict[str, float] = {}
    normalized_baseline: dict[str, float] = {}
    adjustment_scale = 0.0
    if not isinstance(target, dict) or not target:
        warnings.append("strategy_profile_required")
    elif any(float(value) < 0 for value in target.values()) or sum(float(value) for value in target.values()) <= 0:
        warnings.append("invalid_target_portfolio")
    else:
        total = sum(float(value) for value in target.values())
        normalized_baseline = {family: float(value) / total for family, value in target.items()}
        eligible_target_families = [
            family for family in normalized_baseline
            if role_stats.get(family, {}).get("eligible_for_adjustment")
        ]
        if len(eligible_target_families) < 2:
            warnings.append("insufficient_comparison_groups")
            proposed = {family: round(value, 4) for family, value in normalized_baseline.items()}
        else:
            proposed, adjustment_scale = bounded_weight_proposal(
                normalized_baseline,
                role_stats,
                global_mean=global_mean,
                max_shift=args.max_shift,
                exploration_floor=args.exploration_floor,
            )

    for family, stats in role_stats.items():
        if family not in normalized_baseline:
            stats["recommendation"] = "outside_approved_portfolio"
        elif not stats["eligible_for_adjustment"]:
            stats["recommendation"] = "hold_insufficient_sample"
        elif not proposed:
            stats["recommendation"] = "hold"
        else:
            delta = proposed[family] - normalized_baseline[family]
            stats["recommended_weight_change"] = round(delta, 4)
            stats["recommendation"] = "increase" if delta > 0.005 else "decrease" if delta < -0.005 else "hold"

    print_json({
        "status": "strategy_learning_proposal",
        "as_of": today.isoformat(),
        "method": {
            "mature_observation_days": args.observation_days,
            "minimum_mature_sample_per_role": args.min_sample,
            "bayesian_prior_strength": args.prior_strength,
            "maximum_single_review_shift": args.max_shift,
            "exploration_floor": args.exploration_floor,
            "stage_values": LEARNING_STAGE_VALUES,
        },
        "cohort": {
            "submitted_n": len(rows),
            "matured_n": len(matured_rows),
            "global_outcome_score": round(global_mean, 4) if matured_rows else None,
        },
        "baseline_weights": {family: round(value, 4) for family, value in normalized_baseline.items()},
        "proposed_weights": proposed,
        "adjustment_scale": adjustment_scale,
        "by_role_family": role_stats,
        "by_resume_version": resume_stats,
        "warnings": warnings,
        "limitations": [
            "Observed conversion is descriptive, not proof that a role family caused the result.",
            "Company selectivity, application timing, resume version, and role mix can confound comparisons.",
            "Protected traits and demographic data are never used.",
        ],
        "requires_user_approval": True,
        "strategy_was_modified": False,
    })


def cmd_dashboard(args: argparse.Namespace) -> None:
    _, connection = connect(args.root)
    payload = dashboard_payload(connection, today=date.fromisoformat(args.today) if args.today else date.today())
    connection.close()
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print_json(payload)


def cmd_weekly_review(args: argparse.Namespace) -> None:
    today = date.fromisoformat(args.today) if args.today else date.today()
    start = today - timedelta(days=6)
    _, connection = connect(args.root)
    dashboard = dashboard_payload(connection, today=today)
    events = connection.execute(
        """SELECT e.event_type, e.event_at, e.note, c.name AS company, o.role_title
        FROM application_events e
        JOIN applications a ON a.application_id=e.application_id
        JOIN opportunities o ON o.opportunity_id=a.opportunity_id
        JOIN companies c ON c.company_id=o.company_id
        WHERE substr(e.event_at,1,10)>=? AND substr(e.event_at,1,10)<=?
        ORDER BY e.event_at""",
        (start.isoformat(), today.isoformat()),
    ).fetchall()
    next_actions = connection.execute(
        """SELECT c.name AS company, o.role_title, a.next_action, a.next_action_due
        FROM applications a JOIN opportunities o ON o.opportunity_id=a.opportunity_id
        JOIN companies c ON c.company_id=o.company_id
        WHERE a.next_action<>'' ORDER BY COALESCE(a.next_action_due,'9999-12-31')"""
    ).fetchall()
    strategy = fetch_one(connection, "SELECT target_portfolio_json FROM strategy_profile WHERE id=1", ())
    target = json.loads(strategy["target_portfolio_json"])
    connection.close()
    lines = [
        f"# Career OS 周复盘（{start.isoformat()}—{today.isoformat()}）",
        "",
        "## 本周事件",
        "",
    ]
    if events:
        lines.extend(f"- {row['event_at'][:10]}｜{row['company']}｜{row['role_title']}｜{row['event_type']}" for row in events)
    else:
        lines.append("- 本周暂无记录事件。")
    lines.extend(["", "## 当前漏斗", ""])
    conversion = dashboard["conversion"]
    lines.append(f"- 已提交：{conversion['submitted']}；进入面试：{conversion['interviewed']}；Offer：{conversion['offers']}")
    lines.extend(["", "## 投递组合", ""])
    mix = dashboard["submitted_role_mix"]
    lines.append("- " + ("；".join(f"{name}：{count}" for name, count in sorted(mix.items())) if mix else "暂无已提交岗位"))
    if target:
        lines.append(f"- 目标组合：{json_text(target)}")
    lines.extend(["", "## 下一步", ""])
    if next_actions:
        lines.extend(f"- {row['company']}｜{row['role_title']}：{row['next_action']}（{row['next_action_due'] or '未设日期'}）" for row in next_actions)
    else:
        lines.append("- 尚未记录下一步动作。")
    lines.extend(["", "## 近期截止", ""])
    due = dashboard["deadlines_next_14_days"]
    if due:
        lines.extend(f"- {row['deadline']}｜{row['company']}｜{row['role_title']}" for row in due)
    else:
        lines.append("- 未来 14 天没有已核实的开放岗位截止日期。")
    report = "\n".join(lines) + "\n"
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(report, encoding="utf-8")
    print(report, end="")


STAGE_CN = {
    "oa": "OA",
    "interview_1": "一面",
    "interview_2": "二面",
    "hr": "HR",
    "offer": "Offer",
    "rejected": "已拒绝",
    "withdrawn": "已撤回",
    "archived": "已结束",
}
APP_STATUS_CN = {
    "not_started": "未投递",
    "draft": "填写中",
    "ready_for_review": "待检查",
    "ready_to_submit": "待提交",
    "submission_uncertain": "结果待确认",
    "submitted": "已提交",
    "submitted_user_confirmed": "已提交（本人确认）",
    "withdrawn": "已撤回",
}


def cmd_export_timeline(args: argparse.Namespace) -> None:
    _, connection = connect(args.root)
    rows = connection.execute(
        """SELECT c.name AS company, o.role_title, o.location, o.job_url,
        a.application_status, a.recruiting_stage, a.submitted_at
        FROM applications a JOIN opportunities o ON o.opportunity_id=a.opportunity_id
        JOIN companies c ON c.company_id=o.company_id ORDER BY a.updated_at DESC"""
    ).fetchall()
    connection.close()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(["公司", "岗位", "地点", "官网入口", "是否已投递", "投递日期", "当前状态"])
        for row in rows:
            submitted = row["application_status"] in {"submitted", "submitted_user_confirmed"}
            status = STAGE_CN.get(row["recruiting_stage"], APP_STATUS_CN[row["application_status"]]) if submitted else APP_STATUS_CN[row["application_status"]]
            writer.writerow([row["company"], row["role_title"], row["location"], row["job_url"], "是" if submitted else "否", row["submitted_at"][:10] if row["submitted_at"] else "", status])
    print_json({"status": "timeline_exported", "path": str(args.output), "rows": len(rows)})


def cmd_validate(args: argparse.Namespace) -> None:
    _, connection = connect(args.root)
    integrity = connection.execute("PRAGMA integrity_check").fetchone()[0]
    foreign_keys = [dict(row) for row in connection.execute("PRAGMA foreign_key_check").fetchall()]
    stale_open = [dict(row) for row in connection.execute(
        """SELECT opportunity_id, role_title FROM opportunities
        WHERE opening_status IN ('open','upcoming_confirmed')
        AND (source_url='' OR evidence_checked_at IS NULL)"""
    ).fetchall()]
    missing_resume = [dict(row) for row in connection.execute(
        """SELECT application_id FROM applications
        WHERE application_status IN ('draft','ready_for_review','ready_to_submit') AND resume_id IS NULL"""
    ).fetchall()]
    connection.close()
    payload = {
        "status": "valid" if integrity == "ok" and not foreign_keys else "invalid",
        "integrity": integrity,
        "foreign_key_errors": foreign_keys,
        "warnings": {"open_without_current_evidence": stale_open, "active_application_without_resume": missing_resume},
    }
    print_json(payload)
    if payload["status"] != "valid":
        raise SystemExit(1)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    subparsers = parser.add_subparsers(dest="command", required=True)

    def root_command(name: str, help_text: str) -> argparse.ArgumentParser:
        command = subparsers.add_parser(name, help=help_text)
        command.add_argument("root", type=Path, help="User-designated Career OS runtime folder")
        return command

    command = root_command("init", "Initialize a local Career OS runtime")
    command.set_defaults(func=cmd_init)

    command = root_command("set-strategy", "Update career targets, weights, and constraints")
    command.add_argument("--target-portfolio")
    command.add_argument("--opportunity-weights")
    command.add_argument("--offer-weights")
    command.add_argument("--constraints")
    command.add_argument("--preferences")
    command.set_defaults(func=cmd_set_strategy)

    command = root_command("register-resume", "Register a user-designated resume version")
    command.add_argument("file", type=Path)
    command.add_argument("--name", required=True)
    command.add_argument("--resume-id")
    command.add_argument("--role-family", action="append", default=[])
    command.add_argument("--language", default="unknown")
    command.add_argument("--notes")
    command.set_defaults(func=cmd_register_resume)

    command = root_command("recommend-resume", "Recommend registered resume versions without uploading")
    command.add_argument("--role-family")
    command.add_argument("--language")
    command.set_defaults(func=cmd_recommend_resume)

    command = root_command("upsert-opportunity", "Create or update a role-level opportunity")
    command.add_argument("--company", required=True)
    command.add_argument("--role", required=True)
    command.add_argument("--company-id")
    command.add_argument("--opportunity-id")
    command.add_argument("--requisition-id")
    command.add_argument("--business-unit")
    command.add_argument("--role-family")
    command.add_argument("--location")
    command.add_argument("--employment-type")
    command.add_argument("--graduation-window")
    command.add_argument("--job-url")
    command.add_argument("--deadline")
    command.add_argument("--opening-status", default="unknown")
    command.add_argument("--bucket", default="unclassified")
    command.add_argument("--eligibility", default="review_required")
    command.add_argument("--source-url")
    command.add_argument("--source-confidence", default="unknown")
    command.add_argument("--evidence-checked-at")
    command.add_argument("--company-category")
    command.add_argument("--official-careers-url")
    command.set_defaults(func=cmd_upsert_opportunity)

    command = root_command("score-opportunity", "Score an opportunity with evidence and confidence")
    command.add_argument("opportunity_id")
    command.add_argument("--components", required=True)
    command.add_argument("--weights")
    command.add_argument("--explanation")
    command.set_defaults(func=cmd_score_opportunity)

    command = root_command("start-application", "Create an application record for an opportunity")
    command.add_argument("opportunity_id")
    command.add_argument("--resume-id")
    command.add_argument("--application-status", default="not_started")
    command.add_argument("--recruiting-stage", default="discovered")
    command.add_argument("--next-action")
    command.add_argument("--next-action-due")
    command.set_defaults(func=cmd_start_application)

    command = root_command("record-event", "Append an application event and update summary state")
    command.add_argument("application_id")
    command.add_argument("--event-type", required=True)
    command.add_argument("--event-at")
    command.add_argument("--source", choices=["official", "user", "system"], default="user")
    command.add_argument("--note")
    command.add_argument("--application-status")
    command.add_argument("--recruiting-stage")
    command.add_argument("--next-action")
    command.add_argument("--next-action-due")
    command.set_defaults(func=cmd_record_event)

    command = root_command("record-interview", "Record interview preparation or reflection")
    command.add_argument("application_id")
    command.add_argument("--round-name", required=True)
    command.add_argument("--interview-id")
    command.add_argument("--scheduled-at")
    command.add_argument("--format")
    command.add_argument("--status", choices=["scheduled", "completed", "cancelled"], default="scheduled")
    command.add_argument("--preparation")
    command.add_argument("--reflection")
    command.set_defaults(func=cmd_record_interview)

    command = root_command("interview-brief", "Build a brief from current rounds and related private reflections")
    command.add_argument("application_id")
    command.set_defaults(func=cmd_interview_brief)

    command = root_command("record-offer", "Record and score a user-confirmed offer")
    command.add_argument("application_id")
    command.add_argument("--offer-id")
    command.add_argument("--decision-deadline")
    command.add_argument("--terms")
    command.add_argument("--dimensions", required=True)
    command.add_argument("--weights")
    command.add_argument("--status", choices=["active", "accepted", "declined", "expired"], default="active")
    command.set_defaults(func=cmd_record_offer)

    command = root_command("compare-offers", "Compare active offers using explicit weights")
    command.add_argument("--weights")
    command.add_argument("--include-terms", action="store_true")
    command.set_defaults(func=cmd_compare_offers)

    command = root_command("dashboard", "Return current recruiting metrics")
    command.add_argument("--today")
    command.add_argument("--output", type=Path)
    command.set_defaults(func=cmd_dashboard)

    command = root_command("portfolio-analysis", "Compare submitted role mix with the target portfolio")
    command.set_defaults(func=cmd_portfolio_analysis)

    command = root_command("learn-strategy", "Propose bounded target-weight changes from recruiting outcomes")
    command.add_argument("--today")
    command.add_argument("--min-sample", type=int, default=3)
    command.add_argument("--observation-days", type=int, default=14)
    command.add_argument("--prior-strength", type=float, default=3.0)
    command.add_argument("--max-shift", type=float, default=0.10)
    command.add_argument("--exploration-floor", type=float, default=0.10)
    command.set_defaults(func=cmd_learn_strategy)

    command = root_command("weekly-review", "Generate a compact weekly recruiting review")
    command.add_argument("--today")
    command.add_argument("--output", type=Path)
    command.set_defaults(func=cmd_weekly_review)

    command = root_command("export-timeline", "Export a compact Chinese timeline CSV")
    command.add_argument("output", type=Path)
    command.set_defaults(func=cmd_export_timeline)

    command = root_command("validate", "Validate runtime integrity and warnings")
    command.set_defaults(func=cmd_validate)
    return parser


def main() -> None:
    parser = build_parser()
    args = parser.parse_args()
    try:
        args.func(args)
    except (ValueError, sqlite3.Error, json.JSONDecodeError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()

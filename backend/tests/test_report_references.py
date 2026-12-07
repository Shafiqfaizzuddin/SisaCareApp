"""Public references are short, increasing, and allocated with report creation."""

from concurrent.futures import ThreadPoolExecutor
import sqlite3

import pytest

from app.repositories import reports
from app.services.ai.confirmed_report_draft import draft_bilingual_report


def _submission() -> dict[str, object]:
    return {
        "reporter_role": "user", "user_id": "member-1", "title": "Waste report",
        "summary": "Waste was reported.", "category": "Needs Confirmation",
        "confirmed_items": [], "location": "Known place", "latitude": 6.4,
        "longitude": 100.2, "location_source": "map", "site_notes": "",
    }


@pytest.fixture
def reference_db(monkeypatch: pytest.MonkeyPatch, tmp_path):
    monkeypatch.setattr(reports, "DATABASE_PATH", tmp_path / "reports.db")
    monkeypatch.setattr(reports, "REPORT_ASSETS_DIR", tmp_path / "assets")
    reports.initialize_database()
    return tmp_path / "reports.db"


def test_reference_rolls_forward_without_rewriting_older_references(reference_db) -> None:
    first = reports.create_report(_submission())
    assert first["reference"] == "SCAI 0001"
    with sqlite3.connect(reference_db) as db:
        db.execute("UPDATE reports SET reference = 'SCA-LEGACY' WHERE id = ?", (first["id"],))
        db.execute("UPDATE report_reference_counter SET next_number = 9999 WHERE id = 1")
    ninthousand = reports.create_report(_submission())
    ten_thousand = reports.create_report(_submission())
    assert [ninthousand["reference"], ten_thousand["reference"]] == ["SCAI 9999", "SCAI 10000"]
    with sqlite3.connect(reference_db) as db:
        assert db.execute("SELECT reference FROM reports WHERE id = ?", (first["id"],)).fetchone()[0] == "SCA-LEGACY"


def test_counter_initialization_respects_existing_scai_numbers(reference_db) -> None:
    first = reports.create_report(_submission())
    with sqlite3.connect(reference_db) as db:
        db.execute("UPDATE reports SET reference = 'SCAI 0042' WHERE id = ?", (first["id"],))
    reports.initialize_database()
    assert reports.create_report(_submission())["reference"] == "SCAI 0043"


def test_failed_report_does_not_consume_a_reference(reference_db) -> None:
    invalid = _submission()
    del invalid["title"]
    with pytest.raises(KeyError):
        reports.create_report(invalid)
    assert reports.create_report(_submission())["reference"] == "SCAI 0001"


def test_submitted_bilingual_report_stores_actual_reference_and_time(reference_db) -> None:
    payload = _submission()
    payload.update(draft_bilingual_report([]))
    saved = reports.create_report(payload)
    with sqlite3.connect(reference_db) as db:
        stored = db.execute("SELECT summary FROM reports WHERE id = ?", (saved["id"],)).fetchone()[0]
    assert f"Rujukan: {saved['reference']}" in stored
    assert f"Reference: {saved['reference']}" in stored
    assert "Recorded after submission" not in stored


def test_simultaneous_reports_get_distinct_increasing_references(reference_db) -> None:
    with ThreadPoolExecutor(max_workers=4) as workers:
        created = list(workers.map(lambda _: reports.create_report(_submission()), range(8)))
    assert {report["reference"] for report in created} == {f"SCAI {number:04d}" for number in range(1, 9)}

import sqlite3

from app.repositories import education, reports


def test_existing_article_survives_additive_malay_columns_and_old_client_update(monkeypatch, tmp_path):
    database = tmp_path / "education.db"
    monkeypatch.setattr(reports, "DATABASE_PATH", database)
    with sqlite3.connect(database) as db:
        db.execute("""CREATE TABLE education_articles (id TEXT PRIMARY KEY, title TEXT NOT NULL,
            summary TEXT NOT NULL, body TEXT NOT NULL, image_filename TEXT, image_alt TEXT NOT NULL DEFAULT '',
            published INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL, updated_at TEXT NOT NULL)""")
        db.execute("""INSERT INTO education_articles (id, title, summary, body, image_alt,
            published, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            ("historic", "Sorting glass", "Old summary", "Old guidance", "Glass bottle", 1, 0,
             "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z"))
    original = education.list_articles(published_only=True)[0]
    assert original["id"] == "historic"
    assert original["title_ms"] is None
    assert original["body"] == "Old guidance"
    assert education.save_article({"title": "Sorting glass", "summary": "Old summary",
        "body": "Old guidance", "title_ms": "Pengasingan kaca", "summary_ms": "Ringkasan",
        "body_ms": "Panduan", "image_alt_ms": "Botol kaca", "image_alt": "Glass bottle",
        "published": True, "sort_order": 0}, "historic")["title_ms"] == "Pengasingan kaca"
    updated = education.save_article({"title": "Sorting glass", "summary": "Revised English",
        "body": "Old guidance", "image_alt": "Glass bottle", "published": True,
        "sort_order": 0}, "historic")
    assert updated["summary"] == "Revised English"
    assert updated["title_ms"] == "Pengasingan kaca"
    assert updated["body_ms"] == "Panduan"
    with sqlite3.connect(database) as db:
        assert db.execute("SELECT COUNT(*) FROM education_articles WHERE id='historic'").fetchone()[0] == 1

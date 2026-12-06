"""Copy the current SQLite demo into an isolated Docker runtime directory.

Run with the backend virtual environment. The source is read-only; the target
must not exist, so this command cannot overwrite a previous trial or backup.
Stop the old API first when preparing the final live cutover, so media and the
database describe the same moment in time.
"""

from __future__ import annotations

import argparse
import shutil
import sqlite3
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.core.config import get_settings  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("name", help="New directory name, for example docker-trial or docker-live")
    args = parser.parse_args()
    if not args.name.startswith("docker-") or not args.name[7:].replace("-", "").isalnum():
        parser.error("name must start with docker- and contain only letters, numbers, and hyphens")

    settings = get_settings()
    if settings.persistence_backend != "sqlite":
        parser.error("This copy utility supports the configured SQLite backend only")
    source_db = settings.database_path
    if not source_db.is_file():
        parser.error(f"Source database does not exist: {source_db}")

    runtime_root = (ROOT / "backend" / ".runtime").resolve()
    destination = runtime_root / args.name
    if destination.exists():
        parser.error(f"Destination already exists; no files were changed: {destination}")
    destination.mkdir(parents=True)

    try:
        with sqlite3.connect(f"file:{source_db.as_posix()}?mode=ro", uri=True) as source:
            with sqlite3.connect(destination / "sisacare.db") as target:
                source.backup(target)
                result = target.execute("PRAGMA integrity_check").fetchone()[0]
                if result != "ok":
                    raise RuntimeError(f"Copied database integrity check failed: {result}")

        for name, source_dir in (
            ("reports", settings.report_assets_dir),
            ("uploads", settings.upload_dir),
            ("annotated", settings.annotated_output_dir),
        ):
            if source_dir.is_dir():
                shutil.copytree(source_dir, destination / name)
            else:
                (destination / name).mkdir()
    except Exception:
        print(f"Incomplete copy remains at {destination}; inspect it before reusing the name.", file=sys.stderr)
        raise

    print(f"Verified isolated runtime copy: {destination}")
    print("Original database and media were not changed.")


if __name__ == "__main__":
    main()

"""Full data backup of the lifting database to a local JSON file.

Run it with Railway injecting DATABASE_URL, so the connection string is never typed or printed:
    npx @railway/cli run --service Postgres python backend\\backup_db.py
(from the repo root, after `npx @railway/cli login` and `npx @railway/cli link`)

Writes backups/lifting-backup-<UTC timestamp>.json (the folder is git-ignored)
with every row of every table, then prints only the table names and row counts.
Read-only: it never writes to the database.
"""
import datetime
import json
import os
import pathlib

import sqlalchemy as sa

url = os.environ.get("DATABASE_URL")
if not url:
    raise SystemExit("DATABASE_URL is not set. Run this through `railway run`.")
if url.startswith("postgres://"):
    url = url.replace("postgres://", "postgresql://", 1)

engine = sa.create_engine(url)
inspector = sa.inspect(engine)
backup = {"taken_at_utc": datetime.datetime.utcnow().isoformat(timespec="seconds"), "tables": {}}

with engine.connect() as conn:
    conn.exec_driver_sql("SET TRANSACTION READ ONLY") if engine.dialect.name == "postgresql" else None
    for table in sorted(inspector.get_table_names()):
        rows = conn.execute(sa.text(f'SELECT * FROM "{table}"')).mappings().all()
        backup["tables"][table] = [
            {k: (v.isoformat() if isinstance(v, (datetime.date, datetime.datetime)) else v) for k, v in row.items()}
            for row in rows
        ]

out_dir = pathlib.Path(__file__).resolve().parents[1] / "backups"
out_dir.mkdir(exist_ok=True)
stamp = datetime.datetime.utcnow().strftime("%Y%m%d-%H%M%S")
out = out_dir / f"lifting-backup-{stamp}.json"
out.write_text(json.dumps(backup, indent=1), encoding="utf-8")

print(f"Backup written: {out}")
for table, rows in backup["tables"].items():
    print(f"  {table}: {len(rows)} rows")

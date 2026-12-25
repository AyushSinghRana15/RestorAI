"""SQLite storage for jobs and everything the admin dashboard shows."""
import json
import sqlite3
import threading
import time

from backend.config import DB_PATH, TELEMETRY_DAYS

SCHEMA = """
CREATE TABLE IF NOT EXISTS jobs(
  id TEXT PRIMARY KEY, created REAL, queued REAL, started REAL, finished REAL,
  status TEXT, stage TEXT, progress INTEGER DEFAULT 0,
  width INTEGER, height INTEGER, bytes INTEGER, damage REAL,
  options TEXT DEFAULT '{}', warnings TEXT DEFAULT '[]', details TEXT DEFAULT '{}',
  error TEXT, exports INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS jobs_created ON jobs(created);
CREATE TABLE IF NOT EXISTS spans(
  job_id TEXT, name TEXT, started REAL, ms REAL, status TEXT, detail TEXT);
CREATE INDEX IF NOT EXISTS spans_started ON spans(started);
CREATE INDEX IF NOT EXISTS spans_job ON spans(job_id);
CREATE TABLE IF NOT EXISTS requests(ts REAL, method TEXT, route TEXT, status INTEGER, ms REAL);
CREATE INDEX IF NOT EXISTS requests_ts ON requests(ts);
CREATE TABLE IF NOT EXISTS logs(
  id INTEGER PRIMARY KEY, ts REAL, level TEXT, source TEXT, message TEXT, job_id TEXT);
CREATE INDEX IF NOT EXISTS logs_ts ON logs(ts);
CREATE TABLE IF NOT EXISTS samples(
  ts REAL, cpu REAL, memory REAL, app_mb REAL, gpu_mb REAL, disk_free_gb REAL, waiting INTEGER);
CREATE INDEX IF NOT EXISTS samples_ts ON samples(ts);
"""
JSON_FIELDS = ("options", "warnings", "details")

_lock = threading.RLock()
_db = sqlite3.connect(DB_PATH, check_same_thread=False)
_db.row_factory = sqlite3.Row
with _lock:
    _db.execute("PRAGMA journal_mode=WAL")
    _db.executescript(SCHEMA)
    _db.commit()


def query(sql: str, args=()) -> list[dict]:
    with _lock:
        return [dict(r) for r in _db.execute(sql, args).fetchall()]


def execute(sql: str, args=()) -> int:
    with _lock:
        cursor = _db.execute(sql, args)
        _db.commit()
        return cursor.rowcount


def insert(table: str, **values) -> None:
    marks = ",".join("?" * len(values))
    execute(f"INSERT INTO {table}({','.join(values)}) VALUES({marks})", tuple(values.values()))


def _decode(row: dict) -> dict:
    return {k: json.loads(v) if k in JSON_FIELDS else v for k, v in row.items()}


def job(job_id: str) -> dict | None:
    rows = query("SELECT * FROM jobs WHERE id=?", (job_id,))
    return _decode(rows[0]) if rows else None


def jobs(sql_tail: str, args=()) -> list[dict]:
    return [_decode(r) for r in query(f"SELECT * FROM jobs {sql_tail}", args)]


def update_job(job_id: str, **values) -> None:
    values = {k: json.dumps(v) if k in JSON_FIELDS else v for k, v in values.items()}
    execute(f"UPDATE jobs SET {','.join(f'{k}=?' for k in values)} WHERE id=?", (*values.values(), job_id))


def delete_job(job_id: str) -> None:
    for table, column in (("jobs", "id"), ("spans", "job_id"), ("logs", "job_id")):
        execute(f"DELETE FROM {table} WHERE {column}=?", (job_id,))


def prune() -> None:
    """Drop old monitoring records. Photos and jobs are never removed here."""
    cutoff = time.time() - TELEMETRY_DAYS * 86400
    for table, column in (("requests", "ts"), ("logs", "ts"), ("samples", "ts"), ("spans", "started")):
        execute(f"DELETE FROM {table} WHERE {column}<?", (cutoff,))

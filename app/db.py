from __future__ import annotations

import json
import os
from datetime import datetime, timezone

import aiosqlite

DB_PATH = os.environ.get("LLM_BENCH_DB", "data/llm_bench.db")

_SCHEMA = """
CREATE TABLE IF NOT EXISTS runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL,
    task_type TEXT NOT NULL,
    source_text TEXT NOT NULL,
    src_lang TEXT,
    tgt_lang TEXT,
    reference_text TEXT,
    judge_provider TEXT,
    judge_model TEXT
);

CREATE TABLE IF NOT EXISTS results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id INTEGER NOT NULL REFERENCES runs(id),
    provider TEXT NOT NULL,
    model TEXT NOT NULL,
    output_text TEXT,
    latency_s REAL,
    input_tokens INTEGER,
    output_tokens INTEGER,
    error TEXT,
    bleu REAL,
    chrf REAL,
    judge_json TEXT,
    is_best INTEGER NOT NULL DEFAULT 0,
    model_size TEXT,
    cost_usd REAL
);
"""


async def init_db() -> None:
    os.makedirs(os.path.dirname(DB_PATH) or ".", exist_ok=True)
    async with aiosqlite.connect(DB_PATH) as db:
        await db.executescript(_SCHEMA)
        for migration in (
            "ALTER TABLE results ADD COLUMN is_best INTEGER NOT NULL DEFAULT 0",
            "ALTER TABLE results ADD COLUMN model_size TEXT",
            "ALTER TABLE results ADD COLUMN cost_usd REAL",
        ):
            try:
                await db.execute(migration)
            except aiosqlite.OperationalError:
                pass  # already migrated
        await db.commit()


async def create_run(task_type: str, source_text: str, src_lang: str, tgt_lang: str, reference_text: str, judge_provider: str, judge_model: str) -> int:
    async with aiosqlite.connect(DB_PATH) as db:
        cur = await db.execute(
            "INSERT INTO runs (created_at, task_type, source_text, src_lang, tgt_lang, reference_text, judge_provider, judge_model) VALUES (?,?,?,?,?,?,?,?)",
            (datetime.now(timezone.utc).isoformat(), task_type, source_text, src_lang, tgt_lang, reference_text, judge_provider, judge_model),
        )
        await db.commit()
        return cur.lastrowid


async def add_result(run_id: int, provider: str, model: str, output_text: str, latency_s: float, input_tokens, output_tokens, error, bleu, chrf, judge: dict, model_size: str | None = None, cost_usd: float | None = None) -> None:
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            "INSERT INTO results (run_id, provider, model, output_text, latency_s, input_tokens, output_tokens, error, bleu, chrf, judge_json, model_size, cost_usd) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (run_id, provider, model, output_text, latency_s, input_tokens, output_tokens, error, bleu, chrf, json.dumps(judge), model_size, cost_usd),
        )
        await db.commit()


async def get_run(run_id: int) -> dict | None:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        run = await (await db.execute("SELECT * FROM runs WHERE id = ?", (run_id,))).fetchone()
        if not run:
            return None
        results = await (await db.execute("SELECT * FROM results WHERE run_id = ? ORDER BY id", (run_id,))).fetchall()
        run_d = dict(run)
        run_d["results"] = []
        for r in results:
            rd = dict(r)
            rd["judge"] = json.loads(rd.pop("judge_json") or "{}")
            run_d["results"].append(rd)
        return run_d


async def set_best(result_id: int, is_best: bool) -> None:
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("UPDATE results SET is_best = ? WHERE id = ?", (1 if is_best else 0, result_id))
        await db.commit()


async def recent_runs(limit: int = 20) -> list[dict]:
    """Run list with a quick per-run summary (model count, avg judge score, a results
    preview) so you can tell what happened and whether it followed the prompt without
    opening every run individually."""
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        runs = await (await db.execute("SELECT * FROM runs ORDER BY id DESC LIMIT ?", (limit,))).fetchall()
        out = []
        for run in runs:
            run_d = dict(run)
            results = await (
                await db.execute(
                    "SELECT provider, model, output_text, error, judge_json FROM results WHERE run_id = ? ORDER BY id",
                    (run_d["id"],),
                )
            ).fetchall()

            overalls = []
            for rr in results:
                try:
                    jd = json.loads(rr["judge_json"] or "{}")
                except json.JSONDecodeError:
                    jd = {}
                if isinstance(jd.get("overall"), (int, float)):
                    overalls.append(jd["overall"])

            preview_row = next((rr for rr in results if not rr["error"] and rr["output_text"]), None)

            run_d["result_count"] = len(results)
            run_d["error_count"] = sum(1 for rr in results if rr["error"])
            run_d["models"] = [
                {"provider": rr["provider"], "model": rr["model"], "error": bool(rr["error"])} for rr in results
            ]
            run_d["avg_judge_overall"] = round(sum(overalls) / len(overalls), 2) if overalls else None
            run_d["preview_model"] = preview_row["model"] if preview_row else None
            run_d["preview_output"] = preview_row["output_text"] if preview_row else None
            out.append(run_d)
        return out


async def leaderboard(task_type: str) -> list[dict]:
    """Average judge overall score + latency per (provider, model), across all runs of this task type."""
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        rows = await (
            await db.execute(
                """
                SELECT r.provider, r.model, r.judge_json, r.latency_s, r.bleu, r.chrf, r.error, r.is_best
                FROM results r JOIN runs ON r.run_id = runs.id
                WHERE runs.task_type = ?
                """,
                (task_type,),
            )
        ).fetchall()

    agg: dict[tuple[str, str], dict] = {}
    for row in rows:
        key = (row["provider"], row["model"])
        slot = agg.setdefault(key, {"provider": row["provider"], "model": row["model"], "overalls": [], "latencies": [], "bleus": [], "chrfs": [], "errors": 0, "n": 0, "wins": 0})
        slot["n"] += 1
        if row["is_best"]:
            slot["wins"] += 1
        if row["error"]:
            slot["errors"] += 1
            continue
        try:
            jd = json.loads(row["judge_json"] or "{}")
            if isinstance(jd.get("overall"), (int, float)):
                slot["overalls"].append(jd["overall"])
        except json.JSONDecodeError:
            pass
        if row["latency_s"] is not None:
            slot["latencies"].append(row["latency_s"])
        if row["bleu"] is not None:
            slot["bleus"].append(row["bleu"])
        if row["chrf"] is not None:
            slot["chrfs"].append(row["chrf"])

    def avg(xs):
        return round(sum(xs) / len(xs), 2) if xs else None

    out = []
    for slot in agg.values():
        out.append(
            {
                "provider": slot["provider"],
                "model": slot["model"],
                "runs": slot["n"],
                "errors": slot["errors"],
                "wins": slot["wins"],
                "avg_judge_overall": avg(slot["overalls"]),
                "avg_latency_s": avg(slot["latencies"]),
                "avg_bleu": avg(slot["bleus"]),
                "avg_chrf": avg(slot["chrfs"]),
            }
        )
    out.sort(key=lambda x: (x["avg_judge_overall"] is None, -(x["avg_judge_overall"] or 0)))
    return out

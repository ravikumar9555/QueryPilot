import os
from collections import Counter
from statistics import median
from time import perf_counter
import psycopg
from models import Trial


def connect(size):
    db = psycopg.connect(
        os.getenv("DATABASE_URL", "postgresql://qp_demo@127.0.0.1:5432/querypilot"),
        connect_timeout=5,
    )
    try:
        db.execute("SET LOCAL statement_timeout='5s'")
        db.execute("SET LOCAL search_path=pg_temp,pg_catalog")
        db.execute(f"""
          CREATE TEMP TABLE orders AS
          SELECT i AS id, (i*37)%2000 AS customer_id,
            (ARRAY['paid','pending','shipped','cancelled'])[(i/7)%4+1] AS status,
            (i*71)%5000 AS total, DATE '2025-01-01'+(i%365) AS created_at
          FROM generate_series(1,{size}) AS i
        """)
        db.execute("ANALYZE orders")
        return db
    except Exception:
        db.close()
        raise


def measure(db, sql, name, baseline=None, index=""):
    # A savepoint removes the candidate index before the next trial.
    with db.transaction(force_rollback=True):
        build = storage = 0
        if index:
            start = perf_counter()
            db.execute(index)
            build = round((perf_counter() - start) * 1000, 3)
            storage = db.execute("SELECT pg_relation_size('qp_idx')/1024").fetchone()[0]
        cursor = db.execute(sql)
        rows = cursor.fetchall()
        signature = [(c.name, c.type_code) for c in cursor.description]
        matches = True
        if baseline is not None:
            columns, original, ordered = baseline
            matches = columns == signature and (
                rows == original if ordered else Counter(rows) == Counter(original)
            )
        plan = [line[0] for line in db.execute("EXPLAIN " + sql)]
        times = []
        for _ in range(3):
            result = db.execute(
                "EXPLAIN (ANALYZE, FORMAT JSON, TIMING OFF) " + sql
            ).fetchone()
            times.append(result[0][0]["Execution Time"])
        trial = Trial(
            name=name,
            sql=sql,
            ms=median(times),
            matches=matches,
            plan=plan,
            index=index,
            build_ms=build,
            storage_kb=storage,
        )
        return trial, (signature, rows, "ORDER BY" in sql)

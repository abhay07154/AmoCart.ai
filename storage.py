"""One transaction per operation. SQLite locally or private PostgreSQL schema."""

import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path


class Store:
    def __init__(self, app, ddl):
        self.url = os.getenv("AMOCART_DATABASE_URL")
        self.path = Path(
            os.environ.get("AMOCART_DB") or Path(app.instance_path) / "library.sqlite3"
        )
        if not self.url:
            self.path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        else:
            import psycopg

            app.register_error_handler(psycopg.OperationalError, self.busy)
        app.register_error_handler(sqlite3.OperationalError, self.busy)
        with self.transaction() as run:
            if self.url:
                run("CREATE SCHEMA IF NOT EXISTS amocart")
            for sql in ddl.split(";"):
                if sql.strip():
                    run(sql)

    @staticmethod
    def busy(_):
        return {"error": "Storage busy. Retry shortly."}, 503, {"Retry-After": "1"}

    @contextmanager
    def transaction(self, lock=None):
        if self.url:
            import psycopg

            with psycopg.connect(
                self.url, connect_timeout=4, prepare_threshold=None
            ) as pg:
                pg.execute("SET LOCAL search_path TO amocart")
                pg.execute("SET LOCAL statement_timeout = '3000ms'")
                if lock:
                    pg.execute("SELECT pg_advisory_xact_lock(hashtext(%s))", (lock,))

                def execute(sql, args=()):
                    return pg.execute(sql.replace("?", "%s"), args)

                yield execute
        else:
            conn = sqlite3.connect(self.path, timeout=2)
            try:
                with conn:
                    if lock:
                        conn.execute("BEGIN IMMEDIATE")
                    yield conn.execute
            finally:
                conn.close()

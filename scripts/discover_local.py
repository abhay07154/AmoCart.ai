"""Local-only Discover stack. Use the installed project environments."""

import argparse
import hashlib
import http.client
import json
import os
import signal
import socket
import subprocess
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
API = ROOT / "services/api"
WEB = ROOT / "apps/web"
DEMO_ITEMS = 22  # 8 editorial, 6 studio and 8 scene products
SHA = "fccb38c88feb7d28193193b7aa2cc1ea43fea4f76b84f5bee3c999327634beeb"
HOST = "127.0.0.1"


def check_archive(path):
    if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest() != SHA:
        raise SystemExit("Archive differs from the reviewed snapshot or is missing.")


def check_service(name, port, version, total):
    """Compare normalized discovery rows before allowing any browser traffic."""
    items = {}
    conn = http.client.HTTPConnection(HOST, port, timeout=3)
    try:
        for attempt in range(20):
            try:
                conn.connect()
                break
            except ConnectionRefusedError:
                if attempt == 19:
                    raise
                time.sleep(0.25)
        while len(items) < total:
            conn.request("GET", f"/api/v{version}/discover?offset={len(items)}")
            response = conn.getresponse()
            if response.status != 200:
                raise SystemExit(f"{name} on {port} returned HTTP {response.status}")
            data = json.load(response)
            if data.get("total") != total or not data.get("items"):
                raise SystemExit(
                    f"{name} on {port} expected {total} items, got {data.get('total')}"
                )
            for row in data["items"]:
                if row["id"] in items:
                    raise SystemExit(f"Duplicate product from {name}")
                items[row["id"]] = (
                    row["name"],
                    row["kind"],
                    row["source"],
                    row["price_paise" if version == 2 else "price"],
                )
        return items
    except (OSError, http.client.HTTPException, ValueError, KeyError) as exc:
        raise SystemExit(f"{name} on {port} unavailable or malformed: {exc}") from exc
    finally:
        conn.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["demo", "validated"])
    parser.add_argument("archive", type=Path, nargs="?")
    args = parser.parse_args()
    if (args.mode == "validated") != bool(args.archive):
        parser.error("Only validated mode requires an archive path.")
    env = dict(
        os.environ,
        NEXT_TELEMETRY_DISABLED="1",
        AMOCART_FREE_ONLY="1",
        AMOCART_ALLOWED_ORIGINS="http://127.0.0.1:3000,http://localhost:3000",
        AMOCART_CATALOG=str(ROOT / "data/demo_catalog.json"),
        LEGACY_URL=f"http://{HOST}:5314",
        API_URL=f"http://{HOST}:8014",
    )
    env.pop("AMOCART_ARCHIVE", None)
    env.pop("AMOCART_OFFERS", None)
    if args.archive:
        check_archive(args.archive)
        env["AMOCART_ARCHIVE"] = str(args.archive.resolve())

    for port in (3000, 5314, 8014):
        with socket.socket() as listener:
            listener.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                listener.bind((HOST, port))
            except OSError as exc:
                raise SystemExit(f"Port {port} unavailable: {exc}") from exc

    # Next embeds both rewrite destinations during the build.
    children = {}

    def stop(*_):
        raise SystemExit(130)

    signal.signal(signal.SIGTERM, stop)
    try:
        build = subprocess.Popen(
            ["npm", "run", "build"], cwd=WEB, env=env, start_new_session=True
        )
        try:
            if build.wait() != 0:
                raise SystemExit("Next build failed.")
        finally:
            if build.poll() is None:
                os.killpg(build.pid, signal.SIGTERM)
                build.wait(timeout=10)
        children["Flask"] = subprocess.Popen(
            [
                ".venv/bin/waitress-serve",
                f"--listen={HOST}:5314",
                "--call",
                "catalog_app:create_app",
            ],
            cwd=ROOT,
            env=env,
        )
        children["FastAPI"] = subprocess.Popen(
            [
                ".venv/bin/uvicorn",
                "amocart_api.main:app",
                "--factory",
                "--host",
                HOST,
                "--port",
                "8014",
            ],
            cwd=API,
            env=env,
        )
        total = DEMO_ITEMS + (1351 if args.archive else 0)
        legacy = check_service("Flask", 5314, 1, total)
        api = check_service("FastAPI", 8014, 2, total)
        if args.archive:
            check_archive(args.archive)
        historical = sum(row[2] == "Historical INR" for row in api.values())
        if legacy != api or historical != total - DEMO_ITEMS:
            raise SystemExit("Discover sources disagree. Check the catalogue inputs.")
        children["Next"] = subprocess.Popen(
            ["node_modules/.bin/next", "start", "--hostname", HOST, "--port", "3000"],
            cwd=WEB,
            env=env,
        )
        while True:
            for name, proc in children.items():
                if proc.poll() is not None:
                    raise SystemExit(
                        f"{name} exited ({proc.returncode}). Stopping the local stack."
                    )
            time.sleep(0.5)
    except KeyboardInterrupt:
        pass
    finally:
        for proc in children.values():
            if proc.poll() is None:
                proc.terminate()
        for proc in children.values():
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()


if __name__ == "__main__":
    main()

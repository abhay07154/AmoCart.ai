"""Optional accounts. No email, third-party identity or persistent plain tokens."""

import hashlib
import re
import secrets
import time

from flask import g, request
from werkzeug.security import check_password_hash, generate_password_hash

from shopping import limiter


def install_identity(api, db, ttl):
    allow = limiter(8)
    dummy = generate_password_hash(secrets.token_hex(32))

    @api.route("/account", methods=["GET", "POST"])
    def account():
        if request.method == "GET":
            return {"handle": getattr(g, "handle", None)}
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return {"error": "Invalid request"}, 400
        action = data.get("action")
        if action == "logout":
            with db.transaction(g.digest) as run:
                run("DELETE FROM sessions WHERE digest=?", (g.digest,))
            g.issue = secrets.token_urlsafe(32)
            g.pop("handle", None)
            return {"handle": None}
        if not allow(request.remote_addr):
            return {"error": "Slow down. Try again in a minute."}, 429
        handle, password = data.get("handle"), data.get("password")
        if (
            action not in ("register", "login")
            or not isinstance(handle, str)
            or not re.fullmatch("[a-zA-Z0-9_]{3,32}", handle)
            or not isinstance(password, str)
            or not 12 <= len(password) <= 128
        ):
            return {
                "error": "Use 3–32 letters, numbers or underscores and a 12–128 character password."
            }, 400
        handle = handle.lower()
        # Addresses can be shared or spoofed behind proxies, so guesses are also limited per account.
        if not allow("handle:" + handle):
            return {"error": "Slow down. Try again in a minute."}, 429
        now = int(time.time())
        with db.transaction(handle) as run:
            if action == "register":
                owner = secrets.token_hex(32)
                if not run(
                    "INSERT INTO accounts VALUES(?,?,?) ON CONFLICT DO NOTHING",
                    (handle, generate_password_hash(password), owner),
                ).rowcount:
                    return {"error": "Choose another handle."}, 409
            else:
                row = run(
                    "SELECT owner,password_hash FROM accounts WHERE handle=?", (handle,)
                ).fetchone()
                if (
                    not check_password_hash(row[1] if row else dummy, password)
                    or not row
                ):
                    return {"error": "Invalid credentials."}, 401
                owner = row[0]
            token = secrets.token_urlsafe(32)
            run("DELETE FROM sessions WHERE digest=? OR expires<=?", (g.digest, now))
            run(
                "INSERT INTO sessions VALUES(?,?,?)",
                (hashlib.sha256(token.encode()).hexdigest(), owner, now + ttl),
            )
        g.issue = token
        g.handle = handle
        return {"handle": handle}

"""Small server-owned workspace. Media, file names and provider URLs are never accepted."""

import json
import time

from flask import g, request

from product_catalog import comparable


def valid_text(value):
    return isinstance(value, str) and len(value) <= 120 and value.isprintable()


def valid_ids(value, pool, limit):
    return (
        isinstance(value, list)
        and len(value) <= limit
        and all(isinstance(x, str) and x in pool for x in value)
        and len(set(value)) == len(value)
    )


def apply(state, patch, products, studio):
    if (
        not isinstance(patch, dict)
        or not patch
        or set(patch) - {"q", "sort", "compare", "event", "clear", "mix", "remove"}
    ):
        return False
    for key, value in patch.items():
        if key == "q" and valid_text(value):
            state[key] = value.strip()
        elif (
            key == "sort"
            and value in ("best", "low", "high")
            or key == "compare"
            and valid_ids(value, products, 2)
        ):
            state[key] = value
        elif key == "clear" and value is True:
            state["history"] = []
        elif (
            key == "event"
            and isinstance(value, dict)
            and set(value) == {"q", "mode"}
            and valid_text(value["q"])
            and value["q"].strip()
            and value["mode"] in ("video", "image", "studio", "photo", "discover")
        ):
            state["history"] = [value] + [e for e in state["history"] if e != value][
                :11
            ]
        elif key in ("mix", "remove") and value and valid_ids(value, studio, 18):
            records = [m for m in state["mixes"] if sorted(m["ids"]) != sorted(value)]
            if key == "mix":
                if len(records) >= 50:
                    return False
                records.insert(0, {"ids": value, "date": int(time.time() * 1000)})
            state["mixes"] = records
        else:
            return False
    return True


def install_workspace(api, db, products, studio, ttl):
    @api.route("/workspace", methods=["GET", "PATCH"])
    def workspace():
        write = request.method == "PATCH"
        now = int(time.time())
        with db.transaction(g.owner if write else None) as run:
            row = run(
                "SELECT payload FROM workspaces WHERE owner=? AND updated>?",
                (g.owner, now - ttl),
            ).fetchone()
            state = (
                json.loads(row[0])
                if row
                else {
                    "q": "",
                    "sort": "best",
                    "history": [],
                    "compare": [],
                    "mixes": [],
                }
            )
            if write:
                if not apply(state, request.get_json(silent=True), products, studio):
                    return {
                        "error": "Invalid workspace update or selection limit reached."
                    }, 400
                run("DELETE FROM workspaces WHERE updated<=?", (now - ttl,))
                run(
                    "INSERT INTO workspaces VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET payload=excluded.payload,updated=excluded.updated",
                    (g.owner, json.dumps(state), now),
                )
        state["pair"] = [products[k] for k in state["compare"] if k in products]
        state["comparable"] = comparable(state["pair"])
        state["generation"] = g.generation
        state["handle"] = getattr(g, "handle", None)
        return state

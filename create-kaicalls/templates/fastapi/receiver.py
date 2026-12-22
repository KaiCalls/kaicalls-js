import hashlib
import hmac
import json
import re
import sqlite3
import time
from contextlib import closing


def receive(body, header, business, secret, path="inbox.sqlite"):
    if not secret or not business:
        return 503
    if len(body) > 1048576:
        return 413
    fields = re.fullmatch(r"t=([0-9]{10}),v1=([0-9a-f]{64})", header or "")
    if not fields or abs(int(time.time()) - int(fields[1])) > 300:
        return 401
    digest = hmac.new(secret.encode(), fields[1].encode()+b"."+body, hashlib.sha256)
    if not hmac.compare_digest(digest.hexdigest(), fields[2]):
        return 401
    try:
        event = json.loads(body.decode())
    except (ValueError, RecursionError):
        return 400
    if not isinstance(event, dict) or event.get("business_id") != business:
        return 403
    if event.get("event") != "call.completed":
        return 204
    data = event.get("data")
    if not isinstance(data, dict) or not isinstance(data.get("call_id"), str):
        return 400
    if not re.fullmatch(r"[a-zA-Z0-9_-]{1,128}", data["call_id"]):
        return 400
    if data.get("business_id", business) != business:
        return 403
    try:
        with closing(sqlite3.connect(path,timeout=2)) as db, db:
            db.execute("CREATE TABLE IF NOT EXISTS inbox (business_id TEXT, call_id TEXT, state TEXT, PRIMARY KEY(business_id, call_id))")
            row = db.execute("INSERT OR IGNORE INTO inbox VALUES (?, ?, 'review')", (business,data["call_id"]))
            return 201 if row.rowcount else 200
    except sqlite3.Error:
        return 503

"""Reads a CAS PDF the Gmail script found and saves it for review.

The script proves who it is with the email key (the same one card alerts
use). The PDF password comes from the CAS_PASSWORDS environment variable
(comma separated, tried in order), so it is never in the script or the
database. Only the fund-level result from _casreader is saved, as a pending
statement the owner reviews in the app. The PDF is never stored.
"""

from __future__ import annotations

import base64
import binascii
import json
import os
import urllib.error
import urllib.request
from typing import Any, Callable, Optional

from _casreader import MAX_PDF_BYTES, ReadError, read_statement

# Codes that mean "this email will never read": the script labels it done.
FINAL_CODES = {"not_pdf", "not_a_statement", "empty_statement", "too_large", "empty"}


class BadKey(Exception):
    """The email key is missing or wrong."""


def passwords() -> list[str]:
    raw = os.environ.get("CAS_PASSWORDS", "")
    return [p.strip() for p in raw.split(",") if p.strip()]


def _rpc(name: str, args: dict) -> Any:
    url = os.environ.get("NEXT_PUBLIC_SUPABASE_URL", "").rstrip("/")
    key = os.environ.get("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY") or os.environ.get(
        "NEXT_PUBLIC_SUPABASE_ANON_KEY", ""
    )
    if not url or not key:
        raise RuntimeError("Supabase isn't configured.")
    req = urllib.request.Request(
        f"{url}/rest/v1/rpc/{name}",
        data=json.dumps(args).encode(),
        method="POST",
        headers={"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as res:  # noqa: S310 - fixed Supabase URL
            return json.loads(res.read() or b"null")
    except urllib.error.HTTPError as e:
        try:
            body = json.loads(e.read() or b"{}")
        except ValueError:
            body = {}
        if body.get("code") == "28000":
            raise BadKey() from None
        raise RuntimeError(f"Database said {e.code}") from None


def read_with_passwords(pdf: bytes, tries: list[str], reader: Callable[[bytes, str], dict] = read_statement) -> dict:
    """Tries each password; a wrong one moves to the next."""
    last: Optional[ReadError] = None
    for pw in tries or [""]:
        try:
            return reader(pdf, pw)
        except ReadError as e:
            if e.code != "wrong_password":
                raise
            last = e
    raise last or ReadError("wrong_password", "No password opened the statement.")


def handle(key: Optional[str], body: bytes, rpc: Callable[[str, dict], Any] = _rpc, reader: Callable[[bytes, str], dict] = read_statement) -> tuple[int, dict]:
    """Returns (HTTP status, response). Never echoes statement contents."""
    if not key or len(key) < 32:
        return 401, {"ok": False, "code": "unauthorized"}
    try:
        msg = json.loads(body or b"{}")
        email_id = str(msg["id"])[:200]
        received = str(msg["date"])[:60]
        pdf = base64.b64decode(msg["pdf"], validate=True)
    except (ValueError, KeyError, TypeError, binascii.Error):
        return 400, {"ok": False, "code": "bad_request"}
    if not email_id:
        return 400, {"ok": False, "code": "bad_request"}
    try:
        rpc("check_alert_key", {"p_key": key})
    except BadKey:
        return 401, {"ok": False, "code": "unauthorized"}
    if len(pdf) > MAX_PDF_BYTES:
        return 422, {"ok": False, "code": "too_large", "final": True}
    try:
        statement = read_with_passwords(pdf, passwords(), reader)
    except ReadError as e:
        return 422, {"ok": False, "code": e.code, "final": e.code in FINAL_CODES}
    try:
        out = rpc(
            "ingest_cas_statement",
            {"p_key": key, "p_email_id": email_id, "p_received_at": received, "p_statement": statement},
        )
    except BadKey:
        return 401, {"ok": False, "code": "unauthorized"}
    return 200, {
        "ok": True,
        "added": bool((out or {}).get("added")),
        "statementDate": statement.get("statementDate"),
        "funds": len(statement.get("holdings", [])),
    }

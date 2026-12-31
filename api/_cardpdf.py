"""Text from a card statement PDF the Gmail script found (HSBC, 31 Dec 2026).

The script proves who it is with the email key. The PDF passwords come from
the database (card_statement_passwords: date of birth and the card's last 6
digits), tried in order. Only the masked text goes back to the script, which
sends it to Tracker like any statement email. Nothing is stored or logged.
"""

from __future__ import annotations

import base64
import binascii
import json
from typing import Any, Callable, Optional

from _casemail import BadKey, _rpc
from _pdftext import TextError, pdf_text

MAX_PDF_BYTES = 3_300_000  # Base64 of this fits Vercel's 4.5 MB request limit.

# Codes that mean "this PDF will never read": the script stops trying.
FINAL_CODES = {"not_pdf", "unreadable", "no_text", "too_large"}


def read_with_passwords(pdf: bytes, tries: list[str], reader: Callable[[bytes, str], str] = pdf_text) -> str:
    """Tries each password; a wrong one moves to the next."""
    for pw in tries or [""]:
        try:
            return reader(pdf, pw)
        except TextError as e:
            if e.code != "password":
                raise
    raise TextError("password", "No password opened the statement.")


def handle(
    key: Optional[str],
    body: bytes,
    rpc: Callable[[str, dict], Any] = _rpc,
    reader: Callable[[bytes, str], str] = pdf_text,
) -> tuple[int, dict]:
    """Returns (HTTP status, response)."""
    if not key or len(key) < 32:
        return 401, {"ok": False, "code": "unauthorized"}
    try:
        msg = json.loads(body or b"{}")
        pdf = base64.b64decode(msg["pdf"], validate=True)
    except (ValueError, KeyError, TypeError, binascii.Error):
        return 400, {"ok": False, "code": "bad_request"}
    try:
        tries = rpc("card_statement_passwords", {"p_key": key}) or []
    except BadKey:
        return 401, {"ok": False, "code": "unauthorized"}
    if len(pdf) > MAX_PDF_BYTES:
        return 422, {"ok": False, "code": "too_large", "final": True}
    try:
        text = read_with_passwords(pdf, [str(t) for t in tries], reader)
    except TextError as e:
        return 422, {"ok": False, "code": e.code, "final": e.code in FINAL_CODES}
    return 200, {"ok": True, "text": text}

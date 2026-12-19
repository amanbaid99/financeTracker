"""POST /api/cas_email: a CAS PDF from the owner's Gmail script.

Body (JSON): {id, date, pdf} with the PDF as base64.
Header: Authorization: Bearer <email key>.
The statement is read with the password in CAS_PASSWORDS and saved for
review in the app. Nothing is logged; the PDF isn't stored.
"""

import json
import os
import sys
from http.server import BaseHTTPRequestHandler

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from _casemail import handle  # noqa: E402

MAX_BODY = 4_500_000  # Vercel's request limit.


class handler(BaseHTTPRequestHandler):  # noqa: N801 - name required by Vercel
    def _send(self, status: int, payload: dict) -> None:
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self) -> None:  # noqa: N802
        auth = self.headers.get("Authorization", "")
        key = auth[7:] if auth.lower().startswith("bearer ") else None
        length = int(self.headers.get("Content-Length") or 0)
        if length > MAX_BODY:
            return self._send(413, {"ok": False, "code": "too_large", "final": True})
        status, payload = handle(key, self.rfile.read(length))
        return self._send(status, payload)

    def do_GET(self) -> None:  # noqa: N802
        self._send(405, {"ok": False, "code": "method"})

    def log_message(self, *args) -> None:  # never log requests
        return

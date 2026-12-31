"""Tests for card statement PDFs from email: key check, passwords."""

import base64
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "api"))

import _cardpdf as m  # noqa: E402
from _casemail import BadKey  # noqa: E402
from _pdftext import TextError  # noqa: E402

KEY = "k" * 40


def body(pdf=b"%PDF-1.4 x"):
    return json.dumps({"pdf": base64.b64encode(pdf).decode()}).encode()


def rpc_with(passwords, bad=False):
    calls = []

    def rpc(name, args):
        calls.append(name)
        if bad:
            raise BadKey()
        return passwords

    rpc.calls = calls
    return rpc


def reader_for(good):
    def read(pdf, pw):
        if pw != good:
            raise TextError("password", "This PDF needs a password.")
        return "statement text"

    return read


def test_opens_with_the_right_password():
    rpc = rpc_with(["111111000000", "150699123456"])
    status, out = m.handle(KEY, body(), rpc, reader_for("150699123456"))
    assert (status, out) == (200, {"ok": True, "text": "statement text"})
    assert rpc.calls == ["card_statement_passwords"]


def test_no_password_opens_it_is_tried_again_later():
    status, out = m.handle(KEY, body(), rpc_with(["000000000000"]), reader_for("x"))
    assert status == 422 and out["code"] == "password" and out["final"] is False


def test_wrong_key():
    assert m.handle(KEY, body(), rpc_with([], bad=True), reader_for(""))[0] == 401
    assert m.handle("short", body(), rpc_with([]), reader_for(""))[0] == 401


def test_bad_body():
    assert m.handle(KEY, b"{", rpc_with([]), reader_for(""))[0] == 400


def test_unreadable_pdf_is_final():
    def broken(pdf, pw):
        raise TextError("not_pdf", "This isn't a PDF.")

    status, out = m.handle(KEY, body(b"nope"), rpc_with(["1"]), broken)
    assert status == 422 and out["final"] is True

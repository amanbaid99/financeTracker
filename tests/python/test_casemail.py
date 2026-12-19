"""Tests for CAS statements from email: key check, passwords, saving."""

import base64
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "api"))

import _casemail as m  # noqa: E402
from _casreader import ReadError  # noqa: E402

KEY = "k" * 40
STATEMENT = {"source": "CAMS", "detailed": True, "statementDate": "2026-11-18", "holdings": [{"key": "A"}], "warnings": []}


def body(pdf=b"%PDF-1.4 x", **extra):
    return json.dumps({"id": "msg1", "date": "2026-11-18T13:08:44Z", "pdf": base64.b64encode(pdf).decode(), **extra}).encode()


class Rpc:
    def __init__(self, bad_key=False):
        self.calls = []
        self.bad_key = bad_key

    def __call__(self, name, args):
        self.calls.append((name, args))
        if self.bad_key:
            raise m.BadKey()
        return {"added": True} if name == "ingest_cas_statement" else True


def test_saves_a_read_statement(monkeypatch):
    monkeypatch.setenv("CAS_PASSWORDS", "ABCDE1234F")
    rpc = Rpc()
    status, out = m.handle(KEY, body(), rpc, lambda pdf, pw: STATEMENT)
    assert status == 200
    assert out == {"ok": True, "added": True, "statementDate": "2026-11-18", "funds": 1}
    assert [c[0] for c in rpc.calls] == ["check_alert_key", "ingest_cas_statement"]
    saved = rpc.calls[1][1]
    assert saved["p_email_id"] == "msg1"
    assert saved["p_statement"] == STATEMENT


def test_wrong_key_stops_before_reading():
    read = []
    status, out = m.handle(KEY, body(), Rpc(bad_key=True), lambda pdf, pw: read.append(1) or STATEMENT)
    assert status == 401 and out["code"] == "unauthorized"
    assert read == []


def test_missing_key():
    assert m.handle(None, body(), Rpc())[0] == 401
    assert m.handle("short", body(), Rpc())[0] == 401


def test_bad_body():
    assert m.handle(KEY, b"not json", Rpc())[0] == 400
    assert m.handle(KEY, json.dumps({"id": "x", "date": "d", "pdf": "!!"}).encode(), Rpc())[0] == 400


def test_tries_each_password(monkeypatch):
    monkeypatch.setenv("CAS_PASSWORDS", "first, second ,")
    tried = []

    def reader(pdf, pw):
        tried.append(pw)
        if pw != "second":
            raise ReadError("wrong_password", "no")
        return STATEMENT

    status, _ = m.handle(KEY, body(), Rpc(), reader)
    assert status == 200
    assert tried == ["first", "second"]


def test_wrong_password_is_not_final(monkeypatch):
    monkeypatch.setenv("CAS_PASSWORDS", "nope")

    def reader(pdf, pw):
        raise ReadError("wrong_password", "no")

    status, out = m.handle(KEY, body(), Rpc(), reader)
    assert status == 422
    assert out == {"ok": False, "code": "wrong_password", "final": False}


def test_not_a_statement_is_final(monkeypatch):
    monkeypatch.setenv("CAS_PASSWORDS", "x")

    def reader(pdf, pw):
        raise ReadError("not_a_statement", "no")

    status, out = m.handle(KEY, body(), Rpc(), reader)
    assert status == 422 and out["final"] is True


def test_response_has_no_holdings(monkeypatch):
    monkeypatch.setenv("CAS_PASSWORDS", "x")
    _, out = m.handle(KEY, body(), Rpc(), lambda pdf, pw: STATEMENT)
    assert "holdings" not in out

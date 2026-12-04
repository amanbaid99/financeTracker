import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { gmailScript } from "@/lib/gmail-script";
import {
  isScriptUrl,
  readSyncReply,
  syncResultText,
  unmatchedNote,
} from "@/lib/sync-now";

const good =
  "https://script.google.com/macros/s/AKfycbx1234567890abcdefghij_-XYZ/exec";

describe("isScriptUrl", () => {
  it("takes only Apps Script web app links", () => {
    expect(isScriptUrl(good)).toBe(true);
    expect(isScriptUrl(good.replace("/exec", "/dev"))).toBe(false);
    expect(isScriptUrl(good.replace("https", "http"))).toBe(false);
    expect(
      isScriptUrl(
        "https://script.google.com.evil.test/macros/s/AKfycbx1234567890abcdefghij/exec",
      ),
    ).toBe(false);
    expect(isScriptUrl("https://example.com/exec")).toBe(false);
  });
});

describe("readSyncReply", () => {
  it("reads the counts", () => {
    expect(
      readSyncReply(200, '{"added":2,"repeats":1,"unmatched":["1234"]}'),
    ).toEqual({
      ok: true,
      added: 2,
      unmatched: ["1234"],
    });
  });
  it("explains a wrong deployment, an old key and a busy script", () => {
    expect(readSyncReply(200, "<html>Sign in</html>")).toMatchObject({
      ok: false,
      error: expect.stringContaining("web app with access for Anyone"),
    });
    expect(readSyncReply(200, '{"error":"Wrong token"}')).toMatchObject({
      ok: false,
      error: expect.stringContaining("old key"),
    });
    expect(readSyncReply(200, '{"error":"Busy"}')).toMatchObject({
      ok: false,
      error: expect.stringContaining("already checking"),
    });
    expect(readSyncReply(404, '{"added":1}')).toMatchObject({ ok: false });
  });
});

describe("sync result text", () => {
  it("says how many spends came in", () => {
    expect(syncResultText(0)).toBe("No new spends.");
    expect(syncResultText(1)).toBe("1 new spend added.");
    expect(syncResultText(3) + unmatchedNote(["1234"])).toBe(
      "3 new spends added. Card ending 1234 matched no card.",
    );
  });
});

describe("gmail script", () => {
  const script = gmailScript(
    "https://tracker.test/sync/card-alerts",
    "k".repeat(43),
  );
  it("answers Sync now and runs every 4 hours", () => {
    expect(script).toContain("function doPost(e)");
    expect(script).toContain("everyHours(4)");
    expect(script).toContain("LockService.getScriptLock()");
  });
  it("checks the same token Tracker sends: the SHA-256 hex of the key", () => {
    // Apps Script's computeDigest gives signed bytes; the script turns them into hex.
    const key = "abc-key-0123456789";
    const signed = Array.from(
      new Int8Array(createHash("sha256").update(key, "utf8").digest()),
    );
    const hex = signed
      .map((b) => ((b + 256) % 256).toString(16).padStart(2, "0"))
      .join("");
    expect(hex).toBe(createHash("sha256").update(key, "utf8").digest("hex"));
    expect(script).toContain('((b + 256) % 256).toString(16).padStart(2, "0")');
  });
});

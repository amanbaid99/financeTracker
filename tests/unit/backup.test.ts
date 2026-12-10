import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  backupDue,
  backupFileName,
  crc32,
  toCsv,
  zipFiles,
} from "@/lib/backup";

describe("backup CSV", () => {
  it("quotes commas, quotes and new lines, and writes JSON for objects", () => {
    const csv = toCsv([
      { name: "Rent, flat", amount: 20000, note: 'say "hi"', plan: { a: 1 } },
      { name: "Gym", amount: null, extra: "x\ny" },
    ]);
    expect(csv).toBe(
      "﻿name,amount,note,plan,extra\r\n" +
        '"Rent, flat",20000,"say ""hi""","{""a"":1}",\r\n' +
        'Gym,,,,"x\ny"\r\n',
    );
  });

  it("keeps spreadsheet formulas from running, but not negative numbers", () => {
    expect(toCsv([{ m: "=HYPERLINK(1)", n: -500, s: "-5" }])).toContain(
      "'=HYPERLINK(1),-500,-5",
    );
  });

  it("is empty for an empty table", () => {
    expect(toCsv([])).toBe("");
  });

  it("names files plainly", () => {
    expect(backupFileName("runway_items")).toBe("debit-and-credit.csv");
    expect(backupFileName("card_bills")).toBe("card-bills.csv");
  });
});

describe("backup zip", () => {
  it("matches the standard CRC-32", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  it("opens with a normal unzip tool, ₹ and all", () => {
    const zip = zipFiles(
      [
        { name: "goals.csv", text: "name,target\r\nHouse,₹1\r\n" },
        { name: "empty.csv", text: "" },
      ],
      "2026-12-10",
    );
    const dir = mkdtempSync(join(tmpdir(), "zip-"));
    writeFileSync(join(dir, "b.zip"), zip);
    const listing = execFileSync("python3", [
      "-c",
      "import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);print(z.testzip());print(z.read('goals.csv').decode());print(z.getinfo('goals.csv').date_time[:3])",
      join(dir, "b.zip"),
    ]).toString();
    expect(listing).toContain("None"); // no bad files
    expect(listing).toContain("House,₹1");
    expect(listing).toContain("(2026, 12, 10)");
    expect(readFileSync(join(dir, "b.zip")).length).toBe(zip.length);
  });
});

describe("backup due", () => {
  it("is due with no backup, or a month after the last", () => {
    expect(backupDue(null, "2026-12-10")).toBe(true);
    expect(backupDue("2026-11-11", "2026-12-10")).toBe(false);
    expect(backupDue("2026-11-10", "2026-12-10")).toBe(true);
  });
});

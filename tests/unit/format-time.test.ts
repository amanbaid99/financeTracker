import { describe, expect, it } from "vitest";
import { timeIST, updatedWhen } from "@/lib/format";

describe("timeIST", () => {
  it("shows the time of day in India", () => {
    expect(timeIST("2026-12-06T06:13:00Z")).toBe("11:43 am");
    expect(timeIST("2026-12-06T18:35:00Z")).toBe("12:05 am");
    expect(timeIST("2026-12-06T06:30:00.000Z")).toBe("12:00 pm");
    expect(timeIST("2026-12-06T10:45:00Z")).toBe("4:15 pm");
  });
});

describe("updatedWhen", () => {
  const today = "2026-12-06";
  it("shows the time for an update today", () => {
    expect(updatedWhen(today, "2026-12-06T06:13:00Z", today)).toBe("11:43 am");
  });
  it("shows the date for an older update", () => {
    expect(updatedWhen("2026-12-04", "2026-12-04T06:13:00Z", today)).toBe(
      "4 Dec 2026",
    );
    expect(updatedWhen("2026-12-04", "2026-12-04T06:13:00Z", today, true)).toBe(
      "4 Dec",
    );
  });
  it("shows the date when the time isn't known", () => {
    expect(updatedWhen(today, null, today, true)).toBe("6 Dec");
  });
});

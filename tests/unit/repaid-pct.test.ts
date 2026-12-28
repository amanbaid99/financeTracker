import { describe, expect, it } from "vitest";
import { repaidPct } from "@/components/owe-list";

describe("repaidPct", () => {
  it("is a whole percent, rounded down", () => {
    expect(repaidPct(55365, 230000)).toBe("24%");
    expect(repaidPct(74206, 385000)).toBe("19%");
    expect(repaidPct(0, 25000)).toBe("0%");
    expect(repaidPct(25000, 25000)).toBe("100%");
  });

  it("says under 1% once anything is paid", () => {
    expect(repaidPct(1000, 176000)).toBe("Under 1%");
  });
});

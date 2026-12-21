import { describe, expect, it } from "vitest";
import { planPoints } from "@/lib/plan";

describe("planPoints", () => {
  it("makes each line a point, without list marks or blank lines", () => {
    expect(
      planPoints("- Pay cards in full\n\n2. No new EMIs\n• Check once a day  "),
    ).toEqual(["Pay cards in full", "No new EMIs", "Check once a day"]);
  });

  it("is empty with no plan", () => {
    expect(planPoints(null)).toEqual([]);
    expect(planPoints("  \n ")).toEqual([]);
  });
});

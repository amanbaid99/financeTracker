import { describe, expect, it } from "vitest";
import { goalGroup, groupGoals } from "@/lib/goal-groups";

describe("goal groups", () => {
  it("groups by type", () => {
    expect(goalGroup({ type: "emergency_fund", name: "x" })).toBe("safety");
    expect(goalGroup({ type: "vehicle", name: "x" })).toBe("home");
    expect(goalGroup({ type: "travel", name: "x" })).toBe("life");
    expect(goalGroup({ type: "retirement", name: "x" })).toBe("later");
    expect(goalGroup({ type: "savings_fund", name: "Trip" })).toBe("other");
  });

  it("places custom goals by words in the name", () => {
    expect(goalGroup({ type: "custom", name: "New laptop" })).toBe("home");
    expect(goalGroup({ type: "custom", name: "Goa trip" })).toBe("life");
    expect(goalGroup({ type: "custom", name: "Health cover" })).toBe("safety");
    expect(goalGroup({ type: "custom", name: "Something" })).toBe("other");
  });

  it("keeps the goals order, groups by their first goal", () => {
    const goals = [
      { type: "emergency_fund", name: "a" },
      { type: "travel", name: "b" },
      { type: "bills_fund", name: "c" },
      { type: "custom", name: "d" },
    ];
    const out = groupGoals(goals);
    expect(out.map((g) => g.id)).toEqual(["safety", "life", "other"]);
    expect(out[0].goals.map((g) => g.name)).toEqual(["a", "c"]);
  });
});

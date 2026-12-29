import { describe, expect, it } from "vitest";
import {
  ON_GOAL,
  pinKey,
  saveKindOf,
  saveKinds,
  splitSave,
  type SplitGoalInput,
} from "@/lib/save-split";

const goals: SplitGoalInput[] = [
  {
    id: "em",
    name: "Emergency fund",
    type: "emergency_fund",
    required: 21000,
    holdings: [{ id: "liquid", name: "Liquid fund" }],
  },
  {
    id: "travel",
    name: "Travel",
    type: "travel",
    required: 8500,
    holdings: [
      { id: "fd", name: "Travel FD" },
      { id: "idx", name: "Index fund" },
    ],
  },
  {
    id: "retire",
    name: "Retirement",
    type: "retirement",
    required: 89000,
    holdings: [
      { id: "nps", name: "NPS" },
      { id: "flexi", name: "Flexi cap" },
    ],
  },
];
const amounts = (r: ReturnType<typeof splitSave>) =>
  r.goals.flatMap((g) => g.leaves.map((l) => [l.name, l.amount]));
const sum = (r: ReturnType<typeof splitSave>) =>
  r.goals.reduce((s, g) => s + g.amount, 0);

describe("Save and invest split by goal", () => {
  it("shows investments left out of Budget under the goal, with no money", () => {
    const r = splitSave(
      59476,
      goals.map((g) =>
        g.id === "retire"
          ? {
              ...g,
              outside: [
                {
                  id: "epf",
                  name: "EPF",
                  note: "₹4,500 a month from your employer",
                },
              ],
            }
          : g,
      ),
      new Map(),
    );
    const retire = r.goals.find((g) => g.id === "retire")!;
    expect(retire.outside).toEqual([
      { id: "epf", name: "EPF", note: "₹4,500 a month from your employer" },
    ]);
    expect(retire.leaves.map((l) => l.name)).toEqual(["NPS", "Flexi cap"]);
    expect(sum(r)).toBe(59476);
  });

  it("fills goals in order, rounds to ₹100, the last takes the rest", () => {
    const r = splitSave(59476, goals, new Map());
    expect(amounts(r)).toEqual([
      ["Liquid fund", 21000],
      ["Travel FD", 4300],
      ["Index fund", 4200],
      ["NPS", 15000],
      ["Flexi cap", 14976],
    ]);
    expect(sum(r)).toBe(59476);
    expect(r.goals.map((g) => g.amount)).toEqual([21000, 8500, 29976]);
  });

  it("keeps amounts you set and fills around them", () => {
    const r = splitSave(
      59476,
      goals,
      new Map([[pinKey("travel", "fd"), 8500]]),
    );
    const travel = r.goals[1].leaves;
    expect(travel).toEqual([
      expect.objectContaining({
        name: "Travel FD",
        amount: 8500,
        pinned: true,
      }),
      expect.objectContaining({ name: "Index fund", amount: 0, pinned: false }),
    ]);
    expect(sum(r)).toBe(59476);
  });

  it("gives what's left after every goal to the last goal", () => {
    const small = goals.map((g) => ({ ...g, required: 1000 }));
    const r = splitSave(10000, small, new Map());
    expect(r.goals.map((g) => g.amount)).toEqual([1000, 1000, 8000]);
  });

  it("puts money on a goal with no holding yet", () => {
    const r = splitSave(5000, [{ ...goals[0], holdings: [] }], new Map());
    expect(r.goals[0].leaves).toEqual([
      expect.objectContaining({ holdingId: null, amount: 5000 }),
    ]);
  });

  it("cuts amounts you set to fit when Save and invest drops", () => {
    const r = splitSave(5000, goals, new Map([[pinKey("em", "liquid"), 7000]]));
    expect(r.over).toBe(2000);
    expect(sum(r)).toBe(5000);
    expect(r.goals[0].leaves[0]).toEqual(
      expect.objectContaining({ amount: 5000, pinned: true }),
    );
    const two = splitSave(
      9000,
      goals,
      new Map([
        [pinKey("em", "liquid"), 7000],
        [pinKey("retire", "nps"), 5000],
      ]),
    );
    // The last goal's amount is cut first.
    expect(two.goals[0].amount).toBe(7000);
    expect(two.goals[2].leaves[0].amount).toBe(2000);
    expect(sum(two)).toBe(9000);
  });
});

describe("amounts set on a goal with no holding", () => {
  it("keeps an amount you set on the goal itself", () => {
    const r = splitSave(
      30000,
      [
        { id: "a", name: "A", type: "car", required: 20000, holdings: [] },
        {
          id: "b",
          name: "B",
          type: "travel",
          required: 20000,
          holdings: [{ id: "h", name: "H" }],
        },
      ],
      new Map([[pinKey("a", ON_GOAL), 5000]]),
    );
    expect(r.goals.map((g) => [g.amount, g.pinned])).toEqual([
      [5000, true],
      [25000, false],
    ]);
  });
});

describe("at least ₹100 anywhere", () => {
  it("moves a small remainder to the investment before it", () => {
    // ₹21,076: Emergency takes ₹21,000, ₹76 would be left for Retirement.
    const r = splitSave(21076, [goals[0], goals[2]], new Map());
    expect(amounts(r)).toEqual([
      ["Liquid fund", 21076],
      ["NPS", 0],
      ["Flexi cap", 0],
    ]);
    expect(sum(r)).toBe(21076);
  });
});

describe("savings or investments", () => {
  it("puts travel, emergency, bills, loans and bank money in savings", () => {
    expect(saveKindOf("travel", "mid_small_cap")).toBe("savings");
    expect(saveKindOf("emergency_fund", "liquid_fund")).toBe("savings");
    expect(saveKindOf("bills_fund", null)).toBe("savings");
    expect(saveKindOf("loan", null)).toBe("savings");
    expect(saveKindOf("house_down_payment", "fd_rd")).toBe("savings");
    expect(saveKindOf("retirement", "savings_account")).toBe("savings");
    // Liquid and overnight funds are savings (owner, 29 Dec 2026).
    expect(saveKindOf("", "liquid_fund")).toBe("savings");
    expect(saveKindOf("wedding", "overnight_fund")).toBe("savings");
  });

  it("puts funds, ETFs, PF and NPS in investments", () => {
    expect(saveKindOf("retirement", "nps")).toBe("investments");
    expect(saveKindOf("retirement", "epf_vpf")).toBe("investments");
    expect(saveKindOf("wedding", "flexi_cap")).toBe("investments");
    expect(saveKindOf("house_down_payment", "gold")).toBe("investments");
  });

  it("adds up a split with whole percents", () => {
    const inputs = [
      { id: "t", name: "Trip", type: "travel", required: 3000, holdings: [] },
      {
        id: "r",
        name: "Later",
        type: "retirement",
        required: 7000,
        holdings: [{ id: "h", name: "Index", category: "equity_index" }],
      },
    ];
    const split = splitSave(10000, inputs, new Map());
    expect(saveKinds(split.goals, inputs)).toEqual({
      savings: 3000,
      investments: 7000,
      savingsPct: 30,
    });
  });
});

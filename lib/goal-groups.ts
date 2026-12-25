// Goals sorted into a few groups on their own, by goal type (owner, 25 Dec
// 2026). A "Something else" goal goes by words in its name, else Other.

export type GoalGroupId = "safety" | "home" | "life" | "later" | "other";

export const GOAL_GROUPS: Record<
  GoalGroupId,
  { label: string; colour: string }
> = {
  safety: { label: "Safety net", colour: "var(--series-3)" },
  home: { label: "Home and big buys", colour: "var(--series-1)" },
  life: { label: "Life and experiences", colour: "var(--series-4)" },
  later: { label: "Retirement", colour: "var(--series-7)" },
  other: { label: "Other", colour: "var(--series-5)" },
};

const BY_TYPE: Record<string, GoalGroupId> = {
  emergency_fund: "safety",
  bills_fund: "safety",
  house_down_payment: "home",
  vehicle: "home",
  education: "life",
  wedding: "life",
  travel: "life",
  retirement: "later",
};

/** Words in a custom goal's name that place it. First match wins. */
const BY_WORD: [RegExp, GoalGroupId][] = [
  [/\b(emergency|insurance|medical|health|safety|buffer)\b/i, "safety"],
  [/\b(retire\w*|pension|old age)\b/i, "later"],
  [
    /\b(house|home|flat|apartment|plot|land|car|bike|scooter|vehicle|laptop|phone|iphone|tv|furniture|sofa|ac|fridge|renovation|interiors?)\b/i,
    "home",
  ],
  [
    /\b(trip|travel|holiday|vacation|tour|wedding|marriage|course|degree|mba|education|study|studies|school|college|gift|concert)\b/i,
    "life",
  ],
];

export function goalGroup(g: { type: string; name: string }): GoalGroupId {
  const byType = BY_TYPE[g.type];
  if (byType) return byType;
  if (g.type === "custom")
    for (const [re, id] of BY_WORD) if (re.test(g.name)) return id;
  return "other";
}

/**
 * Split goals into groups, keeping their order inside each group. Groups
 * come in the order of their first goal, so the Goals order still leads.
 */
export function groupGoals<T extends { type: string; name: string }>(
  goals: T[],
): { id: GoalGroupId; label: string; colour: string; goals: T[] }[] {
  const groups = new Map<GoalGroupId, T[]>();
  for (const g of goals) {
    const id = goalGroup(g);
    const list = groups.get(id);
    if (list) list.push(g);
    else groups.set(id, [g]);
  }
  return [...groups].map(([id, list]) => ({
    id,
    ...GOAL_GROUPS[id],
    goals: list,
  }));
}

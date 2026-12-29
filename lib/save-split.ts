// Save and invest, split by goal (owner, 14 Dec 2026). Pure.
//
// Each goal, in the Goals order, gets up to what it needs a month, shared
// equally by the holdings linked to it. Amounts you set by hand on a holding
// stay as they are and count toward that goal first. Anything left goes to
// the last goal (never a fund: it takes its set amount). Every amount is rounded to the nearest ₹100; the last one
// takes the remaining digits, so the total is exactly Save and invest. No
// amount is under ₹100: one that would be goes to the one before it.

export interface SplitGoalInput {
  /** How it does on its locked SIP (lib/locked-sip.ts). */
  status?: import("./locked-sip").LockStatus;
  id: string;
  name: string;
  type: string;
  /** Required a month. */
  required: number;
  /** Holdings linked to this goal that can take new money, in order. */
  holdings: { id: string; name: string; category?: string | null }[];
  /** A fund: takes exactly what it needs, never what's left over. */
  fixed?: boolean;
  /**
   * Holdings on this goal that Budget leaves out (Don't count in Budget, or
   * paid by your employer): shown under the goal, never given money.
   */
  outside?: OutsideHolding[];
}

export interface OutsideHolding {
  id: string;
  name: string;
  /** "₹4,500 a month from your employer", "Not counted in Budget". */
  note: string;
}

export interface SplitLeaf {
  goalId: string;
  /** Null when the goal has no holding yet: the money sits on the goal. */
  holdingId: string | null;
  name: string;
  amount: number;
  /** Set by you; the app fills around it. */
  pinned: boolean;
}

export interface SplitGoal {
  status?: import("./locked-sip").LockStatus;
  id: string;
  name: string;
  type: string;
  required: number;
  amount: number;
  /** Any amount here was set by you. */
  pinned: boolean;
  leaves: SplitLeaf[];
  outside: OutsideHolding[];
}

/** Key of an amount you set: the goal and the holding under it. */
export const pinKey = (goalId: string, holdingId: string) =>
  `${goalId}:${holdingId}`;

/** Pin key part for a goal with no holding: the amount sits on the goal. */
export const ON_GOAL = "goal";

/**
 * Locked SIPs (owner, 29 Dec 2026): each goal gets exactly the amounts you
 * set on it, ₹0 where you set none. Nothing is filled in by the app, so
 * the amounts only change when you change them.
 */
export function lockedSplit(
  goals: SplitGoalInput[],
  pins: Map<string, number>,
): SplitGoal[] {
  return goals.map((g) => {
    const leaves: SplitLeaf[] = (
      g.holdings.length
        ? g.holdings.map((h) => ({ key: h.id, holdingId: h.id, name: h.name }))
        : [{ key: ON_GOAL, holdingId: null, name: g.name }]
    ).map(({ key, holdingId, name }) => {
      const pin = pins.get(pinKey(g.id, key));
      return {
        goalId: g.id,
        holdingId,
        name,
        amount: pin ?? 0,
        pinned: pin !== undefined,
      };
    });
    return {
      id: g.id,
      name: g.name,
      type: g.type,
      required: g.required,
      amount: leaves.reduce((s, l) => s + l.amount, 0),
      pinned: leaves.some((l) => l.pinned),
      leaves,
      outside: g.outside ?? [],
      ...(g.status ? { status: g.status } : {}),
    };
  });
}

const round100 = (n: number) => Math.round(n / 100) * 100;

export function splitSave(
  save: number,
  goals: SplitGoalInput[],
  pins: Map<string, number>,
): {
  goals: SplitGoal[];
  /** How much the amounts you set were cut to fit Save and invest. */
  over: number;
} {
  const total = Math.max(0, save);
  // Leaves in order, with what each would get before rounding.
  const leaves = goals.flatMap((g): (SplitLeaf & { raw: number })[] =>
    g.holdings.length
      ? g.holdings.map((h) => {
          const pin = pins.get(pinKey(g.id, h.id));
          return {
            goalId: g.id,
            holdingId: h.id,
            name: h.name,
            amount: pin ?? 0,
            raw: pin ?? 0,
            pinned: pin !== undefined,
          };
        })
      : (() => {
          const pin = pins.get(pinKey(g.id, ON_GOAL));
          return [
            {
              goalId: g.id,
              holdingId: null,
              name: g.name,
              amount: pin ?? 0,
              raw: pin ?? 0,
              pinned: pin !== undefined,
            },
          ];
        })(),
  );
  // Amounts you set never add up to more than Save and invest: when the
  // salary drops, they're cut from the last goal backwards until they fit.
  let pinned = leaves.filter((l) => l.pinned).reduce((s, l) => s + l.amount, 0);
  const over = Math.max(0, pinned - total);
  let cut = over;
  for (const l of [...leaves].reverse()) {
    if (cut <= 0) break;
    if (!l.pinned) continue;
    const take = Math.min(l.amount, cut);
    l.amount -= take;
    l.raw -= take;
    cut -= take;
  }
  pinned -= over;
  let left = Math.max(0, total - pinned);
  const open = (goalId: string) =>
    leaves.filter((l) => l.goalId === goalId && !l.pinned);
  for (const g of goals) {
    const mine = open(g.id);
    if (!mine.length) continue;
    const pinnedHere = leaves
      .filter((l) => l.goalId === g.id && l.pinned)
      .reduce((s, l) => s + l.amount, 0);
    const give = Math.min(Math.max(0, g.required - pinnedHere), left);
    left -= give;
    for (const l of mine) l.raw += give / mine.length;
  }
  // What's left goes to the last goal that the app fills.
  const last = [...goals].reverse().find((g) => !g.fixed && open(g.id).length);
  if (left > 0 && last) {
    const mine = open(last.id);
    for (const l of mine) l.raw += left / mine.length;
  }
  // Round to ₹100, first each goal, then each holding inside it. At both
  // levels the last one takes the remaining digits.
  const spread = (items: { raw: number }[], target: number) => {
    const set = (step: (n: number) => number) => {
      let used = 0;
      return items.map((it, i) => {
        const n = i === items.length - 1 ? target - used : step(it.raw);
        used += n;
        return n;
      });
    };
    const out = set(round100);
    return out.length && out[out.length - 1] < 0
      ? set((n) => Math.floor(n / 100) * 100)
      : out;
  };
  const filled = goals
    .map((g) => ({ g, mine: open(g.id) }))
    .filter((x) => x.mine.length)
    .map((x) => ({ ...x, raw: x.mine.reduce((s, l) => s + l.raw, 0) }));
  const goalAmounts = spread(
    filled,
    Math.round(filled.reduce((s, x) => s + x.raw, 0)),
  );
  filled.forEach((x, i) =>
    spread(x.mine, goalAmounts[i]).forEach((n, j) => {
      x.mine[j].amount = n;
    }),
  );
  // At least ₹100 anywhere (owner): a smaller amount goes to the one before.
  const free = filled.flatMap((x) => x.mine);
  free.forEach((l, i) => {
    if (l.amount <= 0 || l.amount >= 100) return;
    const prev = free
      .slice(0, i)
      .reverse()
      .find((p) => p.amount > 0);
    if (!prev) return;
    prev.amount += l.amount;
    l.amount = 0;
  });
  return {
    goals: goals.map((g) => {
      const mine = leaves
        .filter((l) => l.goalId === g.id)
        .map((l) => ({
          goalId: l.goalId,
          holdingId: l.holdingId,
          name: l.name,
          amount: l.amount,
          pinned: l.pinned,
        }));
      return {
        id: g.id,
        name: g.name,
        type: g.type,
        required: g.required,
        amount: mine.reduce((s, l) => s + l.amount, 0),
        pinned: mine.some((l) => l.pinned),
        leaves: mine,
        outside: g.outside ?? [],
      };
    }),
    over,
  };
}

/**
 * Savings or investments (owner, 28 Dec 2026). Savings: money for travel,
 * the emergency fund, bills, a set-aside fund or closing a loan, and money
 * in the bank (savings account, sweep FD, FD or RD) or a liquid or overnight
 * fund (owner, 29 Dec 2026). Everything else (other funds,
 * ETFs, shares, PF, NPS, gold) is investments. Money on a goal with no
 * holding goes by the goal.
 */
export type SaveKind = "savings" | "investments";

const SAVING_GOALS = new Set([
  "travel",
  "emergency_fund",
  "bills_fund",
  "savings_fund",
  "loan",
]);
const BANK = new Set([
  "savings_account",
  "sweep_fd",
  "fd_rd",
  "liquid_fund",
  "overnight_fund",
]);

export function saveKindOf(
  goalType: string,
  category: string | null | undefined,
): SaveKind {
  if (SAVING_GOALS.has(goalType)) return "savings";
  if (category && BANK.has(category)) return "savings";
  return "investments";
}

/** Save and invest split into savings and investments, with whole percents. */
export function saveKinds(
  split: SplitGoal[],
  inputs: SplitGoalInput[],
): { savings: number; investments: number; savingsPct: number } {
  let savings = 0;
  let investments = 0;
  for (const g of split)
    for (const l of g.leaves) {
      const category = inputs
        .find((i) => i.id === g.id)
        ?.holdings.find((h) => h.id === l.holdingId)?.category;
      if (saveKindOf(g.type, l.holdingId ? category : null) === "savings")
        savings += l.amount;
      else investments += l.amount;
    }
  const total = savings + investments;
  return {
    savings,
    investments,
    savingsPct: total > 0 ? Math.round((savings / total) * 100) : 0,
  };
}

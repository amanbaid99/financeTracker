// Spare money as a hedge (owner, 19 Dec 2026): easy-to-reach money that's on
// no goal (savings accounts, FDs, liquid-type funds), the same holdings as
// Goals' "Not linked to a goal". Status shows it only when the big number
// is short, and never adds it to Overall. Pure.

import { poolOf } from "./auto-allocate";
import type { Investment, Link } from "./tracker";
import { unallocatedHoldings } from "./unallocated";

const OUT_OF_REACH = new Set(["locked", "pledged", "unavailable"]);

export function spareCash(investments: Investment[], links: Link[]): number {
  return unallocatedHoldings(investments, links)
    .filter(
      (r) =>
        r.freePercent >= 100 &&
        poolOf(r.investment) === "cash" &&
        !OUT_OF_REACH.has(r.investment.availability ?? "available"),
    )
    .reduce((s, r) => s + r.value, 0);
}

// Your monthly SIPs, set by hand on the Budget page: each row is a fund or
// account, a monthly amount and the goal it's for. Rows live in the saved
// budget. When Save & invest changes, unlocked rows scale with it. Pure.

import { z } from "zod";

export const sipRowSchema = z
  .object({
    id: z.string().min(1).max(100),
    /** One of your holdings, or null for one you haven't added yet. */
    investmentId: z.string().uuid().nullable(),
    label: z.string().trim().min(1, "Name the fund or account.").max(80),
    amount: z.number().int().min(0).max(1e9),
    goalId: z.string().uuid().nullable(),
    /** Keeps its amount when Save & invest changes. */
    locked: z.boolean().optional(),
    /** Exact chosen fund amounts; untouched funds share the remainder. */
    vehicleAmounts: z
      .record(z.string().uuid(), z.number().int().min(0).max(1e9))
      .refine(
        (v) => Object.keys(v).length <= 50,
        "Too many funds in one split.",
      )
      .optional(),
  })
  .refine(
    (r) =>
      Object.values(r.vehicleAmounts ?? {}).reduce((s, n) => s + n, 0) <=
      r.amount,
    "Chosen fund amounts exceed the goal total.",
  );
export type SipRow = z.infer<typeof sipRowSchema>;

export const sipTotal = (rows: SipRow[]) =>
  rows.reduce((s, r) => s + r.amount, 0);

/** Monthly SIP amount planned for each goal. */
export function sipsByGoal(rows: SipRow[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of rows)
    if (r.goalId && r.amount > 0)
      out.set(r.goalId, (out.get(r.goalId) ?? 0) + r.amount);
  return out;
}

/** Legacy plans stay included unless the owner explicitly parks them as a draft. */
export function includedSipRows(
  plan: { sips?: SipRow[]; sipsIncluded?: boolean } | null | undefined,
): SipRow[] {
  return plan?.sipsIncluded === false ? [] : (plan?.sips ?? []);
}

import { z } from "zod";
import type { TrackedGoal } from "./tracker";

const percent = z
  .number()
  .min(0)
  .max(100)
  .refine(
    (n) => Math.abs(n * 100 - Math.round(n * 100)) < 0.000001,
    "Use up to two decimal places.",
  );
const label = z.string().trim().min(1, "Give each bucket a name.").max(60);
const childSchema = z.object({
  id: z.string().min(1).max(80),
  label,
  percent,
  goalId: z.string().uuid().nullable(),
});
const bucketSchema = z.object({
  id: z.string().min(1).max(80),
  label,
  kind: z.enum(["fixed", "investing", "debt", "savings", "custom"]),
  percent,
  children: z.array(childSchema).max(20),
});
export const ratioPlanSchema = z
  .object({
    version: z.literal(1),
    includedEmiIds: z.array(z.string().uuid()).max(100).default([]),
    salary: z
      .number()
      .int()
      .positive("Enter your monthly take-home salary.")
      .max(1e9),
    buckets: z.array(bucketSchema).min(1).max(12),
  })
  .superRefine((p, ctx) => {
    if (basisTotal(p.buckets) !== 10000)
      ctx.addIssue({
        code: "custom",
        message: "Your main buckets must add up to 100%.",
        path: ["buckets"],
      });
    const ids = new Set<string>();
    const goals = new Set<string>();
    for (const b of p.buckets) {
      if (basisTotal(b.children) > 10000)
        ctx.addIssue({
          code: "custom",
          message: `${b.label}: smaller buckets exceed 100%.`,
          path: ["buckets"],
        });
      for (const item of [b, ...b.children]) {
        if (ids.has(item.id))
          ctx.addIssue({
            code: "custom",
            message: "Each bucket needs its own ID.",
          });
        ids.add(item.id);
      }
      for (const child of b.children)
        if (child.goalId) {
          if (goals.has(child.goalId))
            ctx.addIssue({
              code: "custom",
              message: "Link each goal only once to avoid counting it twice.",
            });
          goals.add(child.goalId);
        }
    }
  });
export type RatioPlan = z.infer<typeof ratioPlanSchema>;
export type RatioBucket = RatioPlan["buckets"][number];
export type RatioChild = RatioBucket["children"][number];
export type RatioContext = {
  costs: { name: string; amount: number }[];
  loanEmis: { id?: string; name: string; emi: number }[];
  sips: number;
  goals: TrackedGoal[];
  today: string;
};
/** Approval is per loan. A new loan never joins an existing selection automatically. */
export const emiKey = (loan: RatioContext["loanEmis"][number]) =>
  loan.id ?? loan.name;
export const approvedEmis = (
  plan: Pick<RatioPlan, "includedEmiIds"> | null,
  context: Pick<RatioContext, "loanEmis">,
) =>
  context.loanEmis.filter((loan) =>
    plan?.includedEmiIds?.includes(emiKey(loan)),
  );
export const basisTotal = (items: { percent: number }[]) =>
  items.reduce(
    (s, i) =>
      s + Math.round((Number.isFinite(i.percent) ? i.percent : 0) * 100),
    0,
  );

/** Largest remainders keep every rupee, including with fractional ratios. Never normalise an invalid over-allocation. */
export function splitRupees(total: number, percentages: number[]): number[] {
  if (
    !Number.isSafeInteger(total) ||
    total < 0 ||
    total > 1e9 ||
    percentages.some((p) => !Number.isFinite(p) || p < 0 || p > 100)
  )
    return percentages.map(() => 0);
  const points = percentages.map((p) => Math.round(p * 100));
  const sum = points.reduce((a, b) => a + b, 0);
  if (sum > 10000) return percentages.map(() => 0);
  const amounts = points.map((p) => Math.floor((total * p) / 10000));
  let left =
    Math.round((total * sum) / 10000) - amounts.reduce((a, b) => a + b, 0);
  const order = points
    .map((p, i) => ({ i, fraction: (total * p) % 10000 }))
    .sort((a, b) => b.fraction - a.fraction || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    amounts[i]++;
    left--;
  }
  return amounts;
}

export function defaultRatioPlan(salary: number): RatioPlan {
  return {
    version: 1,
    includedEmiIds: [],
    salary,
    buckets: [
      {
        id: "fixed",
        label: "Fixed costs",
        kind: "fixed",
        percent: 50,
        children: [],
      },
      {
        id: "investing",
        label: "Investing",
        kind: "investing",
        percent: 30,
        children: [],
      },
      {
        id: "debt",
        label: "Debt repayment",
        kind: "debt",
        percent: 0,
        children: [],
      },
      {
        id: "savings",
        label: "Savings",
        kind: "savings",
        percent: 20,
        children: [],
      },
    ],
  };
}

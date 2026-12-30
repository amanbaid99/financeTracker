import { describe, expect, it } from "vitest";
import {
  benefitDraftSchema,
  emptyBenefits,
  type CardBenefits,
} from "@/lib/card-benefits";

const reward = {
  id: "r",
  category: "online" as const,
  cashbackBps: 500,
  cap: 100,
  conditions: "Selected merchants only; monthly cap",
  evidence: "5% online cashback, capped at ₹100 per month",
};
const details: CardBenefits = {
  ...emptyBenefits(),
  rewardRules: [reward],
  version: 1,
  reviewedAt: "2026-11-25T00:00:00Z",
};
describe("verified card rules", () => {
  it("rejects invalid rates, duplicate benefit IDs and impossible dates", () => {
    expect(
      benefitDraftSchema.safeParse({
        ...details,
        rewardRules: [reward, reward],
      }).success,
    ).toBe(false);
    expect(
      benefitDraftSchema.safeParse({
        ...details,
        rewardRules: [{ ...reward, cashbackBps: 10001 }],
      }).success,
    ).toBe(false);
    expect(
      benefitDraftSchema.safeParse({ ...details, validThrough: "2026-02-30" })
        .success,
    ).toBe(false);
  });
});

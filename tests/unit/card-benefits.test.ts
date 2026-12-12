import { describe, expect, it } from "vitest";
import {
  benefitDraftSchema,
  compareCardRewards,
  emptyBenefits,
  readCardBenefits,
  type CardBenefits,
} from "@/lib/card-benefits";
import { combine, parseExtraction } from "@/lib/card-extract";
import { buildAskContext, codeAskText, restoreNames } from "@/lib/ask/context";
import type { Card } from "@/lib/cards";
const today = "2026-11-25";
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
const card = (
  id = "a",
  featureDetails: CardBenefits | null = details,
): Card => ({
  id,
  label: `Card ${id}`,
  annualFee: 500,
  yearStart: "2026-05-01",
  rewards: null,
  benefits: [],
  bestFor: [],
  milestones: [],
  bills: [],
  featureDetails,
});
describe("verified card rules", () => {
  it("never promotes unreviewed or expired terms", () => {
    expect(readCardBenefits({ ...details, reviewedAt: undefined })).toBeNull();
    expect(readCardBenefits({ ...details, version: 2 })).toBeNull();
    expect(
      compareCardRewards(
        [
          card("a", null),
          card("b", { ...details, validThrough: "2026-11-24" }),
        ],
        "online",
        1000,
        today,
      ),
    ).toEqual([]);
    expect(
      compareCardRewards(
        [card("a", { ...details, validThrough: today })],
        "online",
        1000,
        today,
      ),
    ).toHaveLength(1);
  });
  it("uses exact integer arithmetic, floors rewards and applies the published cap", () => {
    expect(
      compareCardRewards([card()], "online", 1999, today)[0].upperReward,
    ).toBe(99);
    expect(
      compareCardRewards([card()], "online", 10000, today)[0].upperReward,
    ).toBe(100);
    expect(
      compareCardRewards([card()], "online", -100, today)[0].upperReward,
    ).toBe(0);
    expect(
      compareCardRewards([card()], "online", NaN, today)[0].upperReward,
    ).toBe(0);
  });
  it("does not stack general and specific rates or invent a points value", () => {
    const c = card("a", {
      ...details,
      rewardRules: [
        {
          ...reward,
          id: "base",
          category: "general",
          cashbackBps: 1000,
          cap: null,
        },
        reward,
      ],
    });
    expect(
      compareCardRewards([c], "online", 1000, today).map((r) => r.upperReward),
    ).toEqual([50]);
    expect(compareCardRewards([c], "dining", 1000, today)[0].upperReward).toBe(
      100,
    );
    expect(
      compareCardRewards(
        [
          card("p", {
            ...details,
            rewardRules: [],
            details: "4 reward points per ₹100",
          }),
        ],
        "online",
        1000,
        today,
      ),
    ).toEqual([]);
  });
  it("is independent of retrieval order and keeps unknown terms visible", () => {
    const a = card("a"),
      b = card("b");
    expect(compareCardRewards([b, a], "online", 1000, today)).toEqual(
      compareCardRewards([a, b], "online", 1000, today),
    );
    expect(
      compareCardRewards([a], "online", 1000, today)[0].rule.conditions,
    ).toContain("Selected merchants");
  });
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
  it("extracts structured drafts without marking them human reviewed", () => {
    const parsed = parseExtraction(JSON.stringify({ feature_draft: details }));
    expect(parsed?.featureDraft?.rewardRules[0].cashbackBps).toBe(500);
    const review = combine([parsed!, parsed!], reward.evidence);
    expect(review.featureDraft?.rewardRules).toHaveLength(1);
    expect(readCardBenefits(review.featureDraft)).toBeNull();
    expect(parseExtraction("{}")?.featureDraft).toBeUndefined();
  });
});
it("Ask uses coded human-reviewed card terms, without private labels", () => {
  const c = card();
  c.label = "Private card label";
  c.featureDetails = {
    ...details,
    details: "Private card label gives 4 points. Email a@b.test for support.",
  };
  const ctx = buildAskContext({
    goals: [],
    investments: [],
    links: [],
    plan: null,
    todayISO: today,
    cards: [c, card("b", null)],
  });
  expect(ctx.facts).not.toContain("Private card label");
  expect(ctx.facts).not.toContain("a@b.test");
  expect(ctx.facts).toContain('"cashbackPercent":5');
  expect(ctx.facts).toContain("no current human-reviewed terms");
  expect(codeAskText("Use Private card label?", ctx.names)).toBe("Use [C1]?");
  expect(restoreNames("Use [C1]", ctx.names)).toContain("Private card label");
});

it("does not suggest a general reward rule for an explicitly excluded category", () => {
  const c = card("a", {
    ...details,
    rewardRules: [
      { ...reward, category: "general", excludedCategories: ["fuel", "bills"] },
    ],
  });
  expect(compareCardRewards([c], "fuel", 1000, today)).toEqual([]);
  expect(compareCardRewards([c], "online", 1000, today)).toHaveLength(1);
});

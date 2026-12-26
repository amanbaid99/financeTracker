import { expect, it } from "vitest";
import {
  emergencyMonthlyCost,
  withEmergencyTarget,
} from "@/lib/emergency-progress";
it("works out a month of fixed costs, rounded up to the next ₹10,000", () => {
  expect(emergencyMonthlyCost(68015)).toBe(70000);
  expect(emergencyMonthlyCost(70000)).toBe(70000);
  expect(emergencyMonthlyCost(0)).toBeNull();
});
it("takes any number of months, not just set steps", () => {
  expect(
    withEmergencyTarget(
      { type: "emergency_fund", target: 0, emergencyTargetMonths: 9 },
      68015,
    ).target,
  ).toBe(630000);
});
it("updates the linked main target when fixed expenses rise or fall without altering manual goals", () => {
  const goal = {
    type: "emergency_fund",
    target: 450000,
    emergencyTargetMonths: 6,
  };
  expect(withEmergencyTarget(goal, 68015).target).toBe(420000);
  expect(withEmergencyTarget(goal, 71000).target).toBe(480000);
  expect(withEmergencyTarget(goal, 53000).target).toBe(360000);
  expect(withEmergencyTarget(goal, 0).target).toBe(450000);
  expect(
    withEmergencyTarget({ type: "emergency_fund", target: 450000 }, 68015)
      .target,
  ).toBe(450000);
  expect(goal.target).toBe(450000);
});

import { describe, it, expect } from "vitest";
import { buildReward, formatTimeBonus } from "./reward";

describe("buildReward", () => {
  it("totals base + first-try + speed + zen and lists badges in order", () => {
    const r = buildReward({ stepTitle: "SCAFFOLD", stepIndex: 0, totalSteps: 2, base: 40, firstTry: true, speedXP: 12, zenXP: 5 });
    expect(r.breakdown).toEqual({ base: 40, firstTry: 20, speed: 12, combo: 0, zen: 5, total: 77 });
    expect(r.badges).toEqual(["FIRST TRY +20", "SPEED +12", "ZEN +5"]);
    expect(r.title).toBe("STEP CLEAR");
    expect(r.subtitle).toBe("SCAFFOLD · 1/2");
    expect(r.chapterClear).toBe(false);
  });

  it("marks the last step as a chapter clear and omits empty badges", () => {
    const r = buildReward({ stepTitle: "TRANSMIT", stepIndex: 1, totalSteps: 2, base: 60, firstTry: false, speedXP: 0, zenXP: 0 });
    expect(r.title).toBe("CHAPTER CLEAR");
    expect(r.chapterClear).toBe(true);
    expect(r.badges).toEqual([]);
    expect(r.breakdown.total).toBe(60);
  });

  it("carries a time-bonus reward without turning it into a badge", () => {
    const r = buildReward({ stepTitle: "SCAFFOLD", stepIndex: 0, totalSteps: 2, base: 40, firstTry: false, speedXP: 0, zenXP: 0, timeBonusSeconds: 45 });
    expect(r.timeBonusSeconds).toBe(45);
    // The card shows time on its own "ON THE CLOCK" line, not as a badge.
    expect(r.badges).toEqual([]);
  });

  it("defaults the time bonus to zero and never goes negative", () => {
    expect(buildReward({ stepTitle: "S", stepIndex: 0, totalSteps: 2, base: 10, firstTry: false, speedXP: 0, zenXP: 0 }).timeBonusSeconds).toBe(0);
    expect(buildReward({ stepTitle: "S", stepIndex: 0, totalSteps: 2, base: 10, firstTry: false, speedXP: 0, zenXP: 0, timeBonusSeconds: -30 }).timeBonusSeconds).toBe(0);
  });
});

describe("formatTimeBonus", () => {
  it("renders sub-minute bonuses in seconds", () => {
    expect(formatTimeBonus(30)).toBe("+30s");
    expect(formatTimeBonus(45)).toBe("+45s");
  });

  it("renders minute-or-more bonuses as a clock", () => {
    expect(formatTimeBonus(60)).toBe("+1:00");
    expect(formatTimeBonus(75)).toBe("+1:15");
    expect(formatTimeBonus(125)).toBe("+2:05");
  });

  it("rounds fractional seconds", () => {
    expect(formatTimeBonus(29.6)).toBe("+30s");
  });
});

describe("buildReward · combo and stars", () => {
  it("adds the combo multiplier on base + first try + speed, matching calculateTotalXP", async () => {
    const { calculateTotalXP } = await import("./xp");
    const r = buildReward({ stepTitle: "LOOP", stepIndex: 1, totalSteps: 4, base: 60, firstTry: true, speedXP: 7, zenXP: 10, comboMultiplier: 1.4 });
    expect(r.breakdown.total).toBe(calculateTotalXP(60, true, 7, 1.4) + 10);
    expect(r.breakdown.combo).toBe(calculateTotalXP(60, true, 7, 1.4) - 97);
    expect(r.badges).toContain(`COMBO ×1.4 +${r.breakdown.combo}`);
  });

  it("carries the step's stars", () => {
    const stars = { stars: 2, earned: [true, true, false] as [boolean, boolean, boolean] };
    expect(buildReward({ stepTitle: "A", stepIndex: 0, totalSteps: 2, base: 10, firstTry: true, speedXP: 0, zenXP: 0, stars }).stars).toEqual(stars);
  });
});

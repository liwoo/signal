import { describe, expect, it } from "vitest";
import { comboBonus, formatMultiplier, nextCombo } from "./combo";

describe("combo", () => {
  it("grows on a clear and breaks on a miss", () => {
    expect(nextCombo(0, "clear")).toBe(1);
    expect(nextCombo(3, "clear")).toBe(4);
    expect(nextCombo(3, "miss")).toBe(0);
  });

  it("multiplies XP from two clean transmits in a row", () => {
    expect(comboBonus(1)).toEqual({ multiplier: 1, label: null });
    expect(comboBonus(2).multiplier).toBe(1.2);
    expect(comboBonus(3).label).toBe("ON FIRE");
    expect(comboBonus(9).multiplier).toBe(2);
  });

  it("formats the multiplier for the HUD", () => {
    expect(formatMultiplier(1.2)).toBe("×1.2");
    expect(formatMultiplier(2)).toBe("×2");
  });
});

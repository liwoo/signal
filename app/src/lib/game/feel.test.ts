import { describe, expect, it } from "vitest";
import { comboPitch, HAPTIC_PATTERNS, hapticFor } from "./feel";

describe("feel vocabulary", () => {
  it("gives every cue a short vibration", () => {
    for (const pattern of Object.values(HAPTIC_PATTERNS)) {
      expect(pattern.length).toBeGreaterThan(0);
      expect(pattern.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(400);
    }
  });

  it("stays still when turned off or for reduced motion", () => {
    expect(hapticFor("snap", { enabled: true, reducedMotion: false })).toEqual(HAPTIC_PATTERNS.snap);
    expect(hapticFor("snap", { enabled: false, reducedMotion: false })).toBeNull();
    expect(hapticFor("snap", { enabled: true, reducedMotion: true })).toBeNull();
  });

  it("climbs the scale with the combo, capped at an octave", () => {
    expect(comboPitch(0)).toBe(0);
    expect(comboPitch(3)).toBe(5);
    expect(comboPitch(40)).toBe(12);
  });
});

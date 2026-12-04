import { describe, expect, it } from "vitest";
import { chapterStars, mergeStepStars, starString, starsFor } from "./stars";

describe("three-star steps", () => {
  it("awards a star for clearing, the first try, and clean code", () => {
    expect(starsFor({ firstTry: false, cleanCode: false }).stars).toBe(1);
    expect(starsFor({ firstTry: true, cleanCode: false }).earned).toEqual([true, true, false]);
    expect(starsFor({ firstTry: true, cleanCode: true }).stars).toBe(3);
  });

  it("keeps the best result per step", () => {
    const once = mergeStepStars(undefined, "a", 2);
    expect(once).toEqual({ a: 2 });
    expect(mergeStepStars(once, "a", 1)).toBe(once);
    expect(mergeStepStars(once, "a", 3)).toEqual({ a: 3 });
    expect(mergeStepStars(once, "b", 9)).toEqual({ a: 2, b: 3 });
  });

  it("totals a chapter out of three per step", () => {
    expect(chapterStars({ a: 3, b: 1 }, ["a", "b", "c"])).toEqual({ earned: 4, max: 9 });
    expect(chapterStars(undefined, ["a"])).toEqual({ earned: 0, max: 3 });
  });

  it("draws the stars", () => {
    expect(starString(2)).toBe("★★☆");
    expect(starString(0)).toBe("☆☆☆");
  });
});

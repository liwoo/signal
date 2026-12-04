import { describe, expect, it } from "vitest";
import { applyStoryBranch, effectiveBranch } from "./branch";
import { chapter10 } from "@/data/challenges/chapter-10";
import { chapter09 } from "@/data/challenges/chapter-09";

describe("applyStoryBranch", () => {
  it("passes chapters without branch content through untouched", () => {
    expect(applyStoryBranch(chapter09, "a")).toBe(chapter09);
  });

  it("keeps Kira's beats and the looser clock on the trusted path", () => {
    const c = applyStoryBranch(chapter10, "a");
    expect(c.timer.timeLimitSeconds).toBe(480);
    const all = c.steps.flatMap((s) => s.events);
    expect(all.some((e) => e.speaker === "KIRA")).toBe(true);
    expect(all.some((e) => e.message.includes("LOCKDOWN"))).toBe(false);
    expect(all.every((e) => e.branch === undefined)).toBe(true);
    const sweep = c.steps.find((s) => s.id === "chapter-10:sweep")!;
    expect(sweep.rushMode!.durationSeconds).toBe(80);
  });

  it("tightens the clock and drops Kira on the rejected path", () => {
    const c = applyStoryBranch(chapter10, "b");
    expect(c.timer.timeLimitSeconds).toBe(450);
    const all = c.steps.flatMap((s) => s.events);
    expect(all.some((e) => e.speaker === "KIRA")).toBe(false);
    expect(c.steps.find((s) => s.id === "chapter-10:pulse")!.rushMode!.durationSeconds).toBe(45);
  });

  it("without a verdict, plays the rejected beats on the base clock", () => {
    const c = applyStoryBranch(chapter10, null);
    expect(c.timer.timeLimitSeconds).toBe(chapter10.timer.timeLimitSeconds);
    expect(c.steps.flatMap((s) => s.events).some((e) => e.speaker === "KIRA")).toBe(false);
    expect(effectiveBranch(undefined)).toBe("b");
  });

  it("never fires two versions of the same beat", () => {
    for (const b of ["a", "b"] as const) {
      for (const s of applyStoryBranch(chapter10, b).steps) {
        const times = s.events.filter((e) => e.type === "story").map((e) => e.triggerAtSeconds);
        expect(new Set(times).size, `${s.id} on ${b}`).toBe(times.length);
      }
    }
  });
});

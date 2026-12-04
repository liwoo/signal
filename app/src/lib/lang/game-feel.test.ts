// Mobile game-feel contract for Act I (spec/infrastructure/mobile-game-feel.md):
// every step ships code chips in every language, every step's transmit cam
// can read that language's real output, and chapter 1's arrange puzzle
// assembles to a program that runs, prints Hello World and earns all three stars.

import { beforeAll, describe, expect, it } from "vitest";
import { chapter01 } from "@/data/challenges/chapter-01";
import { chapter02 } from "@/data/challenges/chapter-02";
import { chapter03 } from "@/data/challenges/chapter-03";
import { realizeChallenge } from "@/data/challenges/realizations";
import { arrangeSolution, puzzleTiles, solutionOrder, assembleArrangement } from "@/lib/game/arrange";
import { parseChips } from "@/lib/game/chips";
import { buildConsequence } from "@/lib/game/consequence";
import { evaluateZenRules } from "@/lib/game/zen";
import { usePyodideInNode } from "@/lib/python/node-backend";
import { installLocalRustc } from "@/lib/rust/node-backend";
import { LANGUAGE_IDS, type LanguageId } from "@/types/game";
import { getLanguageService } from "./registry";

const ACT_ONE = [chapter01, chapter02, chapter03];
const HAS_RUSTC = installLocalRustc();
const cannotRun = (language: LanguageId) => language === "go" || (language === "rust" && !HAS_RUSTC);

beforeAll(() => {
  usePyodideInNode();
});

describe("act I game feel · spine", () => {
  it("gives every step a transmit-cam consequence", () => {
    for (const c of ACT_ONE) for (const s of c.steps) expect(s.consequence, s.id).toBeDefined();
  });

  it("puts the arrange puzzle on chapter 1's first step only", () => {
    for (const c of ACT_ONE) {
      for (const s of c.steps) expect(Boolean(s.arrange), s.id).toBe(s.id === "chapter-01:scaffold");
    }
  });
});

describe.each(LANGUAGE_IDS)("act I game feel · %s", (language) => {
  const chapters = ACT_ONE.map((c) => realizeChallenge(c, language));

  it("ships one-line, distinct code chips for every step", () => {
    for (const c of chapters) {
      for (const s of c.steps) {
        const chips = parseChips(s.chips);
        expect(chips.length, s.id).toBeGreaterThan(0);
        expect(chips.length, s.id).toBeLessThanOrEqual(12);
        expect(new Set(chips.map((ch) => ch.label)).size, `${s.id} duplicate chip`).toBe(chips.length);
        for (const ch of chips) expect(ch.label, s.id).not.toMatch(/\n/);
      }
    }
  });

  it("only offers chips in this language", () => {
    if (language === "go") return;
    for (const c of chapters) {
      for (const s of c.steps) expect((s.chips ?? []).join(" "), s.id).not.toMatch(/fmt\.|func main|package main/);
    }
  });

  it("plays every step's transmit cam from this language's expected output", () => {
    for (const c of chapters) {
      for (const s of c.steps) {
        const output = s.expectedOutput ?? "Hello World";
        expect(buildConsequence(s.consequence!, output), s.id).not.toBeNull();
      }
    }
  });

  const puzzle = chapters[0].steps[0].arrange!;

  it("has a chapter 1 arrange puzzle whose decoys really are wrong", () => {
    expect(puzzle, "arrange puzzle").toBeDefined();
    const tiles = puzzleTiles(puzzle);
    expect(tiles.filter((t) => t.decoy).length).toBeGreaterThan(0);
    const solved = arrangeSolution(puzzle);
    for (const decoy of tiles.filter((t) => t.decoy)) {
      const swapped = solutionOrder(puzzle).map((id, i) => (i === 0 ? decoy.id : id));
      expect(assembleArrangement(puzzle, swapped)).not.toBe(solved);
    }
  });

  it("assembles the chapter 1 puzzle into code that earns the clean-code star", () => {
    const code = arrangeSolution(puzzle);
    const step = chapters[0].steps[0];
    const outcomes = evaluateZenRules(step.id, code, language).filter((o) => o.relevant);
    expect(outcomes.filter((o) => !o.passed).map((o) => o.rule.id)).toEqual([]);
    expect(getLanguageService(language).diagnose(code).filter((d) => d.severity === "error")).toEqual([]);
  });

  it.skipIf(cannotRun(language))("runs the solved chapter 1 puzzle and prints Hello World", async () => {
    const step = chapters[0].steps[0];
    const res = await getLanguageService(language).run({ code: arrangeSolution(puzzle), harness: step.testHarness, module: step.compileModule });
    expect(res.error).toBe("");
    expect(res.stdout.trim()).toBe(step.expectedOutput);
  }, 30000);
});

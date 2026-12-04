// Act IV's Go spine against the real Go toolchain: every step's reference
// solution, with the step's harness swapped in for main, prints exactly the
// expectedOutput, passes `go vet` (the Playground blocks on a vet warning),
// clears the editor's local diagnostics and uses what requiredCode demands —
// and the shortcut each step exists to catch does not. Skipped when `go`
// isn't installed (CI without a toolchain still runs the other goldens).

import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { chapter10 } from "@/data/challenges/chapter-10";
import { chapter10_2 } from "@/data/challenges/chapter-10.2";
import { chapter11 } from "@/data/challenges/chapter-11";
import { replaceMain } from "@/lib/go/harness";
import { getLanguageService } from "./registry";
import type { ChallengeStep } from "@/types/game";
import { GO_ACT4_SOLUTIONS, GO_ACT4_WRONG } from "./act4.go.fixtures";
import { getBeginnerNotes } from "@/data/beginner-notes";
import { getStepBank } from "@/lib/ai/engine";

const CHAPTERS = [chapter10, chapter10_2, chapter11];
const STEPS = CHAPTERS.flatMap((c) => c.steps);

const hasGo = (() => {
  try {
    execFileSync("go", ["version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

function runGo(code: string): { stdout: string; ok: boolean; vet: string } {
  const dir = mkdtempSync(join(tmpdir(), "signal-go-"));
  try {
    writeFileSync(join(dir, "main.go"), code);
    let vet = "";
    try {
      execFileSync("go", ["vet", "main.go"], { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 60000 });
    } catch (e) {
      vet = String((e as { stderr?: string }).stderr ?? "vet failed");
    }
    try {
      const stdout = execFileSync("go", ["run", "main.go"], { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 60000 });
      return { stdout, ok: true, vet };
    } catch (e) {
      return { stdout: String((e as { stdout?: string }).stdout ?? ""), ok: false, vet };
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const go = getLanguageService("go");
/** `chapter-11:validate#first-only` → `chapter-11:validate`. */
const stepOf = (key: string) => key.split("#")[0];
const bank = (id: string) => getStepBank(id, "go")!;
const withHarness = (step: ChallengeStep, code: string) => (step.testHarness ? replaceMain(code, step.testHarness) : code);
const required = (step: ChallengeStep, code: string) =>
  (step.requiredCode ?? []).every((p) => go.codeForRequiredCheck(code).includes(p));

describe("Act IV Go fixtures cover every step", () => {
  it("has a reference solution per step and only wrongs for real steps", () => {
    for (const step of STEPS) expect(GO_ACT4_SOLUTIONS[step.id], step.id).toBeDefined();
    for (const key of Object.keys(GO_ACT4_WRONG)) expect(STEPS.some((s) => s.id === stepOf(key)), key).toBe(true);
    for (const [key, code] of Object.entries(GO_ACT4_WRONG)) expect(code, `${key} wrong is unchanged`).not.toBe(GO_ACT4_SOLUTIONS[stepOf(key)]);
  });

  it("every reference solution clears the editor's local diagnostics", () => {
    for (const step of STEPS) {
      const errors = go.diagnose(GO_ACT4_SOLUTIONS[step.id]).filter((d) => d.severity === "error");
      expect(errors, step.id).toEqual([]);
    }
  });
});

describe("Act IV Go content", () => {
  it("has a field-manual page for every chapter and the boss, with hotspots that point at real code", () => {
    for (const id of ["chapter-10", "chapter-10.2", "chapter-11", "boss-04"]) {
      const notes = getBeginnerNotes(id, "go");
      expect(notes, id).not.toBeNull();
      expect(notes!.notesBlocks?.length ?? 0, `${id} quick reference`).toBeGreaterThan(0);
      for (const block of [...notes!.blocks, ...(notes!.notesBlocks ?? [])]) {
        for (const h of block.hotspots ?? []) expect(block.content, `${id} hotspot ${h.text}`).toContain(h.text);
      }
    }
  });

  it("every step has a Go bank in maya's voice whose intro leads with the stake", () => {
    for (const step of STEPS) {
      const bank = getStepBank(step.id, "go");
      expect(bank, step.id).toBeDefined();
      expect(bank!.correctResponse, step.id).toContain("||COMPLETE||");
      const lines = [bank!.intro, bank!.correctResponse.replace("||COMPLETE||", ""), ...bank!.conceptFAQ.map((c) => c.response), ...bank!.codePatterns.map((c) => c.response), ...(bank!.outputPatterns ?? []).map((o) => o.response), ...bank!.genericWrong, ...bank!.stuckResponses, ...bank!.rushDialogue, ...bank!.deflections];
      for (const line of lines) {
        const prose = line.replace(/``[\s\S]*?``|`[^`]*`/g, "");
        expect(prose, `${step.id}: ${line.slice(0, 40)}`).not.toMatch(/!/);
        // go identifiers keep their case (Act III precedent: `WaitGroup`, `Done`); maya's sentences don't
        expect(prose.trimStart(), `${step.id}: ${line.slice(0, 40)}`).not.toMatch(/^[A-Z][a-z]+\s+[a-z]/);
        expect(prose, `${step.id}: ${line.slice(0, 40)}`).not.toMatch(/\.\s+(The|It|You|This|That|And|But|No|Now|Then|Check|Write|Use)\b/);
      }
      expect(bank!.intro.startsWith("`"), `${step.id} intro opens with code`).toBe(false);
    }
  });

  it("the Go banks complete the reference solutions offline and catch each shortcut", () => {
    for (const step of STEPS) {
      const verdict = bank(step.id).codePatterns.find((p) => p.match(GO_ACT4_SOLUTIONS[step.id]));
      expect(verdict?.response, `${step.id} reference`).toContain("||COMPLETE||");
    }
    for (const [key, code] of Object.entries(GO_ACT4_WRONG)) {
      const verdict = bank(stepOf(key)).codePatterns.find((p) => p.match(code));
      expect(verdict?.response ?? "", `${key} shortcut`).not.toContain("||COMPLETE||");
    }
  });
});

describe.skipIf(!hasGo)("Act IV in Go (local toolchain)", () => {
  for (const step of STEPS) {
    it(`${step.id}: reference solution passes`, () => {
      const code = GO_ACT4_SOLUTIONS[step.id];
      const res = runGo(withHarness(step, code));
      expect(res.vet, "go vet").toBe("");
      expect(res.ok).toBe(true);
      expect(res.stdout.trim()).toBe(step.expectedOutput);
      expect(required(step, code)).toBe(true);
    }, 60000);
  }

  for (const [key, code] of Object.entries(GO_ACT4_WRONG)) {
    it(`${key}: the shortcut fails`, () => {
      const step = STEPS.find((s) => s.id === stepOf(key))!;
      const res = runGo(withHarness(step, code));
      expect(res.vet === "" && res.ok && res.stdout.trim() === step.expectedOutput && required(step, code)).toBe(false);
    }, 60000);
  }
});

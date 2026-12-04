// ── Transmit cam: what the code did in Maya's world ──
// When a step clears, the transmit cam plays the program's output back as a
// physical event — the keypad lights code by code, the door unlocks, the shaft
// gate opens. Playtests: non-coders could finish a step without knowing what
// it did; showing the effect is the answer. This turns the program's output
// (whatever language printed it) into a scene to animate. Pure.

import type { ConsequenceKind, StepConsequence } from "@/types/game";

export type AccessLevel = "DENY" | "WARN" | "GRANT" | "OVERRIDE";

export type ConsequenceScene =
  /** Maya's terminal comes alive and shows the first line. */
  | { kind: "signal"; caption: string; line: string }
  /** A pin drops on her cell in a cross-section of the facility. */
  | { kind: "locate"; caption: string; cell: string; sublevel: number }
  /** The keypad keys light in the order printed. */
  | { kind: "keypad"; caption: string; codes: number[] }
  /** Each key lights in its access colour; the door opens on an OVERRIDE. */
  | { kind: "door"; caption: string; codes: { code: number; level: AccessLevel }[]; opens: boolean }
  /** Each junction total fills a gauge. */
  | { kind: "shaft"; caption: string; sums: number[] }
  /** Totals measured against the gate's threshold; valid ones open it. */
  | { kind: "gate"; caption: string; threshold: number; checks: { total: number; valid: boolean }[]; opens: boolean };

const ACCESS = /\b(DENY|WARN|GRANT|OVERRIDE)\b/i;

function outputLines(output: string): string[] {
  return output.replace(/\r/g, "").split("\n").map((l) => l.trim()).filter(Boolean);
}

function firstInt(line: string): number | null {
  const m = line.match(/-?\d+/);
  return m ? Number(m[0]) : null;
}

/** The ch3 gate opens for totals over this. */
export const GATE_THRESHOLD = 100;

/**
 * Build the scene for `consequence` from what the program printed. Returns
 * null when the output doesn't carry what the scene needs (the cam is a
 * reward, so it simply doesn't play rather than showing something wrong).
 */
export function buildConsequence(consequence: StepConsequence, output: string): ConsequenceScene | null {
  const lines = outputLines(output);
  const { caption } = consequence;
  const kind: ConsequenceKind = consequence.kind;
  switch (kind) {
    case "signal": {
      const line = lines[0];
      return line ? { kind, caption, line: line.slice(0, 40) } : null;
    }
    case "locate": {
      const text = lines.join(" ");
      const cell = text.match(/\b([A-Z]-\d{1,3})\b/i)?.[1]?.toUpperCase();
      const sub = text.match(/SUBLEVEL\D*(\d+)/i)?.[1];
      if (!cell || !sub) return null;
      return { kind, caption, cell, sublevel: Number(sub) };
    }
    case "keypad": {
      const codes = lines.map(firstInt).filter((n): n is number => n !== null).slice(0, 12);
      return codes.length ? { kind, caption, codes } : null;
    }
    case "door": {
      const codes = lines
        .map((l) => {
          const code = firstInt(l);
          const level = l.match(ACCESS)?.[1]?.toUpperCase() as AccessLevel | undefined;
          return code !== null && level ? { code, level } : null;
        })
        .filter((c): c is { code: number; level: AccessLevel } => c !== null)
        .slice(0, 12);
      if (!codes.length) return null;
      return { kind, caption, codes, opens: codes.some((c) => c.level === "OVERRIDE") };
    }
    case "shaft": {
      const sums = lines
        .filter((l) => /sum/i.test(l))
        .map(firstInt)
        .filter((n): n is number => n !== null)
        .slice(0, 6);
      return sums.length ? { kind, caption, sums } : null;
    }
    case "gate": {
      const checks = lines
        .filter((l) => /valid/i.test(l))
        .map((l) => {
          const total = firstInt(l);
          const valid = /\btrue\b/i.test(l) && !/\bfalse\b/i.test(l);
          return total === null ? null : { total, valid };
        })
        .filter((c): c is { total: number; valid: boolean } => c !== null)
        .slice(0, 6);
      if (!checks.length) return null;
      return { kind, caption, threshold: GATE_THRESHOLD, checks, opens: checks.some((c) => c.valid) };
    }
  }
}

/** How long the cam holds a scene, so longer outputs get their beat. */
export function consequenceDurationMs(scene: ConsequenceScene): number {
  const per = 170;
  switch (scene.kind) {
    case "signal":
      return 1900;
    case "locate":
      return 2300;
    case "keypad":
      return 900 + scene.codes.length * per;
    case "door":
      return 1700 + scene.codes.length * per;
    case "shaft":
      return 1200 + scene.sums.length * 380;
    case "gate":
      return 1800 + scene.checks.length * 420;
  }
}

/** The step a key lights on, in ms from the start of the scene. */
export function beatAt(index: number): number {
  return 350 + index * 170;
}

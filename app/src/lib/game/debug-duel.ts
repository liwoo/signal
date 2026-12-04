// ── Boss 4 · the debugging duel — pure rules ──
// Diagnoses each run of the player's copy of Vasik's program bug by bug, runs
// the encounter clock (door seals on idle), and tallies XP. No React, no DOM.
// Content: src/data/challenges/boss-04.ts. Spec: spec/levels/boss-04-vasik-terminal-2.md.

import { DUEL_BUGS, DUEL_EXPECTED_OUTPUT, type DuelBugId, type DuelRealization } from "@/data/challenges/boss-04";

export type BugState = "present" | "fixed" | "unknown";

export interface DuelRun {
  status: "ok" | "error" | "offline";
  stdout: string;
  error: string;
}

export interface DuelDiagnosis {
  bugs: Record<DuelBugId, BugState>;
  /** The run produced the exact route and every bug is confirmed fixed. */
  won: boolean;
  /** The program failed for a reason that isn't bug 1 (a typo, a new crash). */
  otherError: boolean;
  /** The player cut the route logic out (or printed the answer by hand). */
  tampered: boolean;
  offline: boolean;
}

export const DUEL_SECONDS = 140;
export const DOOR_COUNT = 5;
export const SEAL_EVERY_SECONDS = 25;
export const SEAL_PENALTY_SECONDS = 10;
/** Clear with at least this much of the encounter left (i.e. by 1:50) for the bonus. */
export const UNDER_PAR_SECONDS = 110;
export const UNDER_PAR_XP = 250;
export const DUEL_TOKENS = 2;
/** A retry restarts the clock lower: the code is the same, and so is what you learned. */
export const RETRY_SECONDS = 100;

const EXPECTED_NAMES = ["SERVICE-TUNNEL", "LOADING-DOCK", "PIER-GATE"];

function stripComments(code: string, lineComment: string): string {
  return code
    .split("\n")
    .map((l) => {
      const i = l.indexOf(lineComment);
      return i === -1 ? l : l.slice(0, i);
    })
    .join("\n");
}

/** Bugs judged from what the program printed. `unknown` when the output can't tell. */
function fromOutput(stdout: string): Omit<Record<DuelBugId, BugState>, "crash"> {
  const lines = stdout.replace(/\r/g, "").split("\n");
  const hopLines = lines.filter((l) => /^hop \d+: /.test(l));
  const hopsLine = lines.find((l) => /^hops: /.test(l));

  const missing: BugState = hopLines.length >= EXPECTED_NAMES.length ? "fixed" : "present";

  let clone: BugState = "unknown";
  if (hopLines.length > 0) {
    const names = hopLines.map((l) => l.replace(/^hop \d+: /, "").replace(/ weight \d+$/, ""));
    const distinct = new Set(names).size === names.length;
    const right = names.every((n, i) => {
      const idx = Number(/^hop (\d+):/.exec(hopLines[i])?.[1]);
      return EXPECTED_NAMES[idx] === n;
    });
    clone = distinct && right ? "fixed" : "present";
  }

  let hops: BugState = "unknown";
  if (hopsLine) hops = hopsLine.trim() === `hops: ${EXPECTED_NAMES.length}` ? "fixed" : "present";

  return { hops, clone, missing };
}

/** Diagnose one run of the player's code. */
export function diagnoseRun(r: DuelRealization, code: string, run: DuelRun, lineComment: string): DuelDiagnosis {
  const unknown: Record<DuelBugId, BugState> = { crash: "unknown", hops: "unknown", clone: "unknown", missing: "unknown" };
  if (run.status === "offline") {
    return { bugs: unknown, won: false, otherError: false, tampered: false, offline: true };
  }

  const bare = stripComments(code, lineComment);
  const tampered = r.mustKeep.some((k) => !bare.includes(k));

  if (run.status === "error") {
    const isCrash = r.crashPattern.test(run.error);
    return {
      bugs: { ...unknown, crash: isCrash ? "present" : "unknown" },
      won: false,
      otherError: !isCrash,
      tampered,
      offline: false,
    };
  }

  const out = fromOutput(run.stdout);
  const bugs: Record<DuelBugId, BugState> = { crash: "fixed", ...out };
  // A race a lucky run hid, or a hardcoded line, doesn't count as a fix.
  for (const [id, check] of Object.entries(r.confirm) as [DuelBugId, (c: string) => boolean][]) {
    if (bugs[id] === "fixed" && !check(code)) bugs[id] = "present";
  }
  if (tampered) {
    for (const id of Object.keys(bugs) as DuelBugId[]) if (id !== "crash" && bugs[id] === "fixed") bugs[id] = "unknown";
  }
  const won =
    !tampered &&
    run.stdout.trim() === DUEL_EXPECTED_OUTPUT &&
    DUEL_BUGS.every((b) => bugs[b.id] === "fixed");
  return { bugs, won, otherError: false, tampered, offline: false };
}

/** Fold a run into what the player has seen so far: fixed stays fixed unless a run shows it back. */
export function mergeBugStates(prev: Record<DuelBugId, BugState>, next: Record<DuelBugId, BugState>): Record<DuelBugId, BugState> {
  const out = { ...prev };
  for (const id of Object.keys(next) as DuelBugId[]) {
    if (next[id] !== "unknown") out[id] = next[id];
  }
  return out;
}

export function fixedCount(bugs: Record<DuelBugId, BugState>): number {
  return DUEL_BUGS.filter((b) => bugs[b.id] === "fixed").length;
}

/** The first bug still standing, in the spec's pacing order — the tracker's "BUG n/4". */
export function currentBug(bugs: Record<DuelBugId, BugState>): DuelBugId | null {
  return DUEL_BUGS.find((b) => bugs[b.id] !== "fixed")?.id ?? null;
}

// ── The clock ──

export interface DuelClock {
  /** Seconds left on the encounter. */
  remaining: number;
  /** Seconds since the last progress (a newly fixed bug) or the start. */
  idle: number;
  /** Doors sealed on the route minimap. */
  sealed: number;
  /** Seconds since the duel began. */
  elapsed: number;
}

export function startClock(seconds = DUEL_SECONDS): DuelClock {
  return { remaining: seconds, idle: 0, sealed: 0, elapsed: 0 };
}

/** Advance the clock by dt seconds. Every SEAL_EVERY_SECONDS idle seals a door and costs time. */
export function tickClock(c: DuelClock, dt: number): { clock: DuelClock; sealedNow: number } {
  let idle = c.idle + dt;
  let sealed = c.sealed;
  let remaining = c.remaining - dt;
  let sealedNow = 0;
  while (idle >= SEAL_EVERY_SECONDS && sealed < DOOR_COUNT) {
    idle -= SEAL_EVERY_SECONDS;
    sealed += 1;
    sealedNow += 1;
    remaining -= SEAL_PENALTY_SECONDS;
  }
  return { clock: { remaining: Math.max(0, remaining), idle, sealed, elapsed: c.elapsed + dt }, sealedNow };
}

/** A newly fixed bug resets the idle timer. */
export function markProgress(c: DuelClock): DuelClock {
  return { ...c, idle: 0 };
}

export function isRouteDead(c: DuelClock): boolean {
  return c.remaining <= 0 || c.sealed >= DOOR_COUNT;
}

// ── XP ──

export interface DuelTally {
  bugs: number;
  underPar: number;
  total: number;
  tokens: number;
}

/** XP for the bugs fixed, plus the under-par bonus on a win cleared by 1:50. */
export function tallyDuel(bugs: Record<DuelBugId, BugState>, won: boolean, elapsedSeconds: number): DuelTally {
  const bugXP = DUEL_BUGS.reduce((sum, b) => sum + (bugs[b.id] === "fixed" ? b.xp : 0), 0);
  const underPar = won && elapsedSeconds <= UNDER_PAR_SECONDS ? UNDER_PAR_XP : 0;
  return { bugs: bugXP, underPar, total: bugXP + underPar, tokens: won ? DUEL_TOKENS : 0 };
}

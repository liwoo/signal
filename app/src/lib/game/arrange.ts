// ── Arrange puzzles (Parsons problems) ──
// On a phone the first program is built from its shuffled pieces instead of
// typed: lines dragged into order, or tokens tapped into one line. The
// arrangement IS the player's code — it is assembled to a string and graded by
// the same pipeline as anything typed. Pure.

import type { ArrangePuzzle } from "@/types/game";

export interface ArrangeTile {
  /** Stable id within the puzzle. */
  id: string;
  /** What the tile reads (and contributes to the code). */
  text: string;
  /** Line mode: a blank line follows this piece in the reference program. */
  blankAfter: boolean;
  /** Not part of the program. */
  decoy: boolean;
}

/** The puzzle's tiles in their correct order, decoys last. */
export function puzzleTiles(puzzle: ArrangePuzzle): ArrangeTile[] {
  const tiles: ArrangeTile[] = [];
  for (const piece of puzzle.pieces) {
    if (puzzle.unit === "line" && piece === "") {
      const last = tiles[tiles.length - 1];
      if (last) last.blankAfter = true;
      continue;
    }
    tiles.push({ id: `p${tiles.length}`, text: piece, blankAfter: false, decoy: false });
  }
  (puzzle.decoys ?? []).forEach((text, i) => {
    tiles.push({ id: `d${i}`, text, blankAfter: false, decoy: true });
  });
  return tiles;
}

/** The ids of the program's pieces, in the correct order. */
export function solutionOrder(puzzle: ArrangePuzzle): string[] {
  return puzzleTiles(puzzle).filter((t) => !t.decoy).map((t) => t.id);
}

/** A small seeded PRNG so a puzzle's shuffle is stable for a given seed. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The tray order: every tile, shuffled by `seed`, never already in the solved
 * order (a puzzle that starts solved teaches nothing).
 */
export function shuffledTiles(puzzle: ArrangePuzzle, seed: number): ArrangeTile[] {
  const tiles = puzzleTiles(puzzle);
  if (tiles.length < 2) return tiles;
  const rand = mulberry32(seed);
  const out = [...tiles];
  for (let attempt = 0; attempt < 8; attempt++) {
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    if (out.some((t, i) => t.id !== tiles[i].id)) return out;
  }
  // Fall back to a rotation, which is never the identity for 2+ tiles.
  return [...tiles.slice(1), tiles[0]];
}

/** Assemble placed tiles (in the player's order) into code. */
export function assembleArrangement(puzzle: ArrangePuzzle, placedIds: string[]): string {
  const byId = new Map(puzzleTiles(puzzle).map((t) => [t.id, t]));
  const placed = placedIds.map((id) => byId.get(id)).filter((t): t is ArrangeTile => Boolean(t));
  if (puzzle.unit === "token") return placed.map((t) => t.text).join("");
  const lines: string[] = [];
  placed.forEach((t, i) => {
    lines.push(t.text);
    if (t.blankAfter && i < placed.length - 1) lines.push("");
  });
  return lines.join("\n");
}

/** The reference program the puzzle assembles to when solved. */
export function arrangeSolution(puzzle: ArrangePuzzle): string {
  return assembleArrangement(puzzle, solutionOrder(puzzle));
}

/** Placed exactly the program's pieces, in order, with no decoys. */
export function isArrangementSolved(puzzle: ArrangePuzzle, placedIds: string[]): boolean {
  const want = solutionOrder(puzzle);
  return placedIds.length === want.length && placedIds.every((id, i) => id === want[i]);
}

/**
 * Per placed tile: is it the right piece in the right place? Lights lines
 * green as they land — on the first program ever, guidance beats mystery.
 */
export function placementStatus(puzzle: ArrangePuzzle, placedIds: string[]): boolean[] {
  const want = solutionOrder(puzzle);
  return placedIds.map((id, i) => want[i] === id);
}

/** Move the tile at `from` to `to` (a drag-reorder), returning a new order. */
export function moveTile(placedIds: string[], from: number, to: number): string[] {
  if (from === to || from < 0 || from >= placedIds.length) return placedIds;
  const next = [...placedIds];
  const [moved] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(next.length, to)), 0, moved);
  return next;
}

import { describe, expect, it } from "vitest";
import type { ArrangePuzzle } from "@/types/game";
import {
  arrangeSolution,
  assembleArrangement,
  isArrangementSolved,
  moveTile,
  placementStatus,
  puzzleTiles,
  shuffledTiles,
  solutionOrder,
} from "./arrange";

const GO: ArrangePuzzle = {
  unit: "line",
  pieces: ["package main", "", 'import "fmt"', "", "func main() {", '\tfmt.Println("Hello World")', "}"],
  decoys: ["import fmt"],
};
const PY: ArrangePuzzle = { unit: "token", pieces: ["print", "(", '"Hello World"', ")"], decoys: ["echo"] };

describe("arrange puzzles", () => {
  it("turns blank lines into spacing, not tiles", () => {
    const tiles = puzzleTiles(GO);
    expect(tiles.filter((t) => !t.decoy).map((t) => t.text)).toEqual([
      "package main",
      'import "fmt"',
      "func main() {",
      '\tfmt.Println("Hello World")',
      "}",
    ]);
    expect(tiles.filter((t) => t.blankAfter).map((t) => t.text)).toEqual(["package main", 'import "fmt"']);
    expect(tiles.filter((t) => t.decoy).map((t) => t.text)).toEqual(["import fmt"]);
  });

  it("assembles the solved order back into the reference program", () => {
    expect(arrangeSolution(GO)).toBe('package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("Hello World")\n}');
    expect(arrangeSolution(PY)).toBe('print("Hello World")');
  });

  it("never drops a trailing blank line after the last placed piece", () => {
    expect(assembleArrangement(GO, ["p0"])).toBe("package main");
  });

  it("assembles whatever order the player chose, decoys included", () => {
    expect(assembleArrangement(PY, ["d0", "p1", "p2", "p3"])).toBe('echo("Hello World")');
  });

  it("shuffles deterministically and never starts solved", () => {
    for (let seed = 0; seed < 50; seed++) {
      const a = shuffledTiles(GO, seed).map((t) => t.id);
      expect(a).toEqual(shuffledTiles(GO, seed).map((t) => t.id));
      expect(a.sort()).toEqual(puzzleTiles(GO).map((t) => t.id).sort());
      const two: ArrangePuzzle = { unit: "line", pieces: ["a", "b"] };
      expect(shuffledTiles(two, seed).map((t) => t.id)).not.toEqual(["p0", "p1"]);
    }
  });

  it("knows a solved arrangement and lights the pieces that are in place", () => {
    const want = solutionOrder(GO);
    expect(isArrangementSolved(GO, want)).toBe(true);
    expect(isArrangementSolved(GO, [...want, "d0"])).toBe(false);
    expect(isArrangementSolved(GO, moveTile(want, 0, 1))).toBe(false);
    expect(placementStatus(GO, ["p0", "p2", "p1"])).toEqual([true, false, false]);
  });

  it("moves a tile for drag-reorder", () => {
    expect(moveTile(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveTile(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(moveTile(["a", "b"], 5, 0)).toEqual(["a", "b"]);
  });
});

import { describe, expect, it } from "vitest";
import { buildConsequence, consequenceDurationMs } from "./consequence";

const CLASSIFY = "1 DENY\n2 DENY\n3 DENY\n4 WARN\n5 WARN\n6 WARN\n7 GRANT\n8 GRANT\n9 GRANT\n10 OVERRIDE";

describe("transmit cam scenes", () => {
  it("shows the first line on maya's terminal", () => {
    expect(buildConsequence({ kind: "signal", caption: "LINK" }, "Hello World\n")).toEqual({
      kind: "signal",
      caption: "LINK",
      line: "Hello World",
    });
    expect(buildConsequence({ kind: "signal", caption: "LINK" }, "")).toBeNull();
  });

  it("finds the cell and sublevel", () => {
    const scene = buildConsequence({ kind: "locate", caption: "PIN" }, "CELL B-09 - SUBLEVEL 3");
    expect(scene).toMatchObject({ cell: "B-09", sublevel: 3 });
  });

  it("lights the keypad codes in printed order", () => {
    const scene = buildConsequence({ kind: "keypad", caption: "K" }, "1\n2\n3\n4\n5\n6\n7\n8\n9\n10");
    expect(scene).toMatchObject({ codes: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] });
  });

  it("colours each code by access level and opens on override, in any language's casing", () => {
    const scene = buildConsequence({ kind: "door", caption: "D" }, CLASSIFY);
    expect(scene).toMatchObject({ opens: true });
    if (scene?.kind !== "door") throw new Error("door");
    expect(scene.codes.map((c) => c.level).join(" ")).toBe("DENY DENY DENY WARN WARN WARN GRANT GRANT GRANT OVERRIDE");
    expect(buildConsequence({ kind: "door", caption: "D" }, "1 deny")).toMatchObject({ opens: false });
  });

  it("reads junction sums and gate checks (Go's true and Python's True alike)", () => {
    expect(buildConsequence({ kind: "shaft", caption: "S" }, "Sum: 115\nSum: 6\nSum: 100")).toMatchObject({ sums: [115, 6, 100] });
    const gate = buildConsequence(
      { kind: "gate", caption: "G" },
      "Sum: 115\nResult: 115, Valid: True\nResult: 60, Valid: false",
    );
    expect(gate).toMatchObject({ threshold: 100, opens: true, checks: [{ total: 115, valid: true }, { total: 60, valid: false }] });
  });

  it("holds longer outputs a little longer", () => {
    const short = buildConsequence({ kind: "keypad", caption: "K" }, "1")!;
    const long = buildConsequence({ kind: "keypad", caption: "K" }, "1\n2\n3\n4")!;
    expect(consequenceDurationMs(long)).toBeGreaterThan(consequenceDurationMs(short));
  });
});

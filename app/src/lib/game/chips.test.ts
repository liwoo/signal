import { describe, expect, it } from "vitest";
import { parseChip, parseChips } from "./chips";

describe("code chips", () => {
  it("splits at the cursor marker", () => {
    expect(parseChip("fmt.Println(|)")).toEqual({ label: "fmt.Println(…)", before: "fmt.Println(", after: ")" });
    expect(parseChip('"|"')).toEqual({ label: '"…"', before: '"', after: '"' });
    expect(parseChip("print(|")).toEqual({ label: "print(", before: "print(", after: "" });
  });

  it("inserts plain chips whole", () => {
    expect(parseChip(":=")).toEqual({ label: ":=", before: ":=", after: "" });
    expect(parseChip("||")).toEqual({ label: "||", before: "||", after: "" });
    expect(parseChips(undefined)).toEqual([]);
  });
});

describe("chip labels", () => {
  it("read on one line", () => {
    expect(parseChip("func main() {\n    |\n}")).toEqual({ label: "func main() { … }", before: "func main() {\n    ", after: "\n}" });
    expect(parseChip("for |").label).toBe("for");
  });
});

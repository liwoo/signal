// ── Smart code chips ──
// A step's chips are the pieces of code it is built from (authored per
// language). `|` marks where the cursor lands, so a chip can open a pair and
// drop the player inside it: `fmt.Println(|)`. Pure.

export interface CodeChip {
  /** What the chip shows. */
  label: string;
  /** Inserted before the cursor. */
  before: string;
  /** Inserted after the cursor (closes a pair). */
  after: string;
}

export const CHIP_CURSOR = "|";

export function parseChip(source: string): CodeChip {
  const at = source.indexOf(CHIP_CURSOR);
  // A lone "|" (or "||") is code, not a cursor marker.
  if (at === -1 || /^\|+$/.test(source)) return { label: chipLabel(source), before: source, after: "" };
  const before = source.slice(0, at);
  const after = source.slice(at + 1);
  return { label: chipLabel(after ? `${before}…${after}` : before), before, after };
}

/** A chip reads on one line: newlines and indentation collapse to single spaces. */
function chipLabel(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function parseChips(sources: string[] | undefined): CodeChip[] {
  return (sources ?? []).map(parseChip);
}

// ── Go Zen System ──
// Heuristic analysis of player code for idiomatic Go patterns.
// Awards bonus XP and triggers Maya's "memory jolt" narrative.
// Based on: The Zen of Go + Effective Go.
// Pure functions only.

import { tokenize, type Token } from "@/lib/go/tokenizer";
import type { LanguageId } from "@/types/game";
import { JAVASCRIPT_ZEN_RULES } from "./zen-javascript";
import { PYTHON_ZEN_RULES } from "./zen-python";
import { RUST_ZEN_RULES } from "./zen-rust";

// ── Types ──

export interface ZenRule {
  id: string;
  principle: string;       // short name, e.g. "the right import form"
  check: (code: string) => boolean;
  /** If defined, rule is skipped entirely when this returns false.
   *  Prevents irrelevant suggestions (e.g. "use switch" when user has no branching). */
  isRelevant?: (code: string) => boolean;
  bonusXP: number;
  jolt: string;            // Maya's memory returning (when followed)
  suggestion: string;      // Maya's hint (when not followed)
  /** If defined, overrides `suggestion` with a code-aware message. */
  getSuggestion?: (code: string) => string;
}

export interface ZenResult {
  bonusXP: number;
  jolts: string[];         // memory jolts for followed rules
  suggestions: string[];   // tips for unfollowed rules
}

/**
 * A judge's read of one rule against the player's code (from Jev, the
 * decision model): probabilities in [0, 1]. Either may be missing.
 */
export interface ZenVerdict {
  /** P(the rule applies to this code). */
  relevant?: number;
  /** P(the code follows the idiom). */
  follows?: number;
}

export type ZenVerdicts = Record<string, ZenVerdict>;

/** A judge only overrides the heuristic when it is confident either way. */
export const ZEN_JUDGE_CONFIDENT_YES = 0.75;
export const ZEN_JUDGE_CONFIDENT_NO = 0.25;

function judged(p: number | undefined, heuristic: () => boolean): boolean {
  if (p === undefined || Number.isNaN(p)) return heuristic();
  if (p >= ZEN_JUDGE_CONFIDENT_YES) return true;
  if (p <= ZEN_JUDGE_CONFIDENT_NO) return false;
  return heuristic();
}

/** One rule's outcome for a piece of code. */
export interface ZenRuleOutcome {
  rule: ZenRule;
  relevant: boolean;
  passed: boolean;
}

// ── Minify ──
// Strip comments and whitespace for pattern matching that shouldn't
// care about formatting. Does NOT lowercase — type names are case-sensitive.

function minify(code: string): string {
  return code
    .replace(/\/\/[^\n]*/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, "");
}

// ══════════════════════════════════════════════════════════════
//  Structural helpers — analyse code SHAPE, not string patterns
// ══════════════════════════════════════════════════════════════

/**
 * Extract the body of a named function (handles nested braces).
 * Returns null if function not found.
 */
function extractFuncBody(code: string, funcName: string): string | null {
  const pattern = new RegExp(`func\\s+${funcName}\\b`);
  const match = code.match(pattern);
  if (!match || match.index === undefined) return null;

  // Find the opening brace
  const fromMatch = code.indexOf("{", match.index);
  if (fromMatch === -1) return null;

  let depth = 0;
  for (let i = fromMatch; i < code.length; i++) {
    if (code[i] === "{") depth++;
    if (code[i] === "}") {
      depth--;
      if (depth === 0) return code.slice(fromMatch + 1, i);
    }
  }
  return null;
}

/**
 * Collect all variable/const declarations in a code block.
 * Returns the names (not string literal values).
 */
function collectDeclarations(code: string): string[] {
  const tokens = tokenize(code);
  const names: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];

    // const name = ... or var name = ...
    if (t.type === "keyword" && (t.value === "const" || t.value === "var")) {
      // Skip whitespace/paren to find the identifier
      let j = i + 1;
      // Handle const ( block
      if (tokens[j]?.value === "(") {
        j++;
        while (j < tokens.length && tokens[j]?.value !== ")") {
          if (tokens[j]?.type === "identifier") {
            names.push(tokens[j].value);
          }
          j++;
        }
      } else {
        while (j < tokens.length && tokens[j]?.type === "whitespace") j++;
        if (tokens[j]?.type === "identifier") {
          names.push(tokens[j].value);
        }
      }
    }

    // name := value (short declaration)
    if (t.type === "identifier") {
      // Look ahead for := (tokenizer emits := as a single operator token)
      let j = i + 1;
      while (j < tokens.length && tokens[j]?.type === "whitespace") j++;
      if (tokens[j]?.value === ":=") {
        names.push(t.value);
      }
    }
  }

  return names;
}

/**
 * Check if print calls (fmt.Println/Printf/Print) reference variables
 * vs having all arguments as string literals.
 */
function printArgsUseVariables(code: string): boolean {
  const tokens = tokenize(code);

  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].value !== "fmt") continue;
    if (tokens[i + 1]?.value !== ".") continue;
    const method = tokens[i + 2]?.value;
    if (!method || !["Println", "Printf", "Print"].includes(method)) continue;

    // Scan args inside parens
    let j = i + 3;
    while (j < tokens.length && tokens[j]?.type === "whitespace") j++;
    if (tokens[j]?.value !== "(") continue;

    let depth = 0;
    let hasVariable = false;
    for (let k = j; k < tokens.length; k++) {
      if (tokens[k].value === "(") depth++;
      if (tokens[k].value === ")") { depth--; if (depth === 0) break; }
      if (depth >= 1 && tokens[k].type === "identifier" && tokens[k].value !== "fmt") {
        // It's referencing a variable/identifier in the print call
        hasVariable = true;
      }
    }
    if (hasVariable) return true;
  }
  return false;
}

/**
 * Check if code uses Printf with format verbs (separating template from data).
 */
function usesPrintfWithVerbs(code: string): boolean {
  const tokens = tokenize(code);

  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].value !== "fmt") continue;
    if (tokens[i + 1]?.value !== ".") continue;
    if (tokens[i + 2]?.value !== "Printf") continue;

    // Find the first string arg (the format string)
    let j = i + 3;
    while (j < tokens.length && tokens[j]?.type === "whitespace") j++;
    if (tokens[j]?.value !== "(") continue;

    // Look for a string literal containing % verbs
    for (let k = j + 1; k < tokens.length; k++) {
      if (tokens[k].value === ")") break;
      if (tokens[k].type === "string") {
        // Check for format verbs in the string
        const s = tokens[k].value;
        if (/%[sdvftxXoObBeEgGqcp]/.test(s)) return true;
        break; // only check first string arg
      }
    }
  }
  return false;
}

/**
 * Detect whether print calls use string concatenation with +.
 */
function printUsesConcat(code: string): boolean {
  const tokens = tokenize(code);

  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].value !== "fmt") continue;
    if (tokens[i + 1]?.value !== ".") continue;
    const method = tokens[i + 2]?.value;
    if (!method || !["Println", "Print"].includes(method)) continue;

    let j = i + 3;
    while (j < tokens.length && tokens[j]?.type === "whitespace") j++;
    if (tokens[j]?.value !== "(") continue;

    let depth = 0;
    for (let k = j; k < tokens.length; k++) {
      if (tokens[k].value === "(") depth++;
      if (tokens[k].value === ")") { depth--; if (depth === 0) break; }
      if (depth === 1 && tokens[k].value === "+") return true;
    }
  }
  return false;
}

/**
 * Count how many times a string literal appears in the code (outside const blocks).
 */
function countRepeatedStrings(code: string): Map<string, number> {
  const tokens = tokenize(code);
  const counts = new Map<string, number>();
  for (const t of tokens) {
    if (t.type === "string") {
      const v = t.value;
      counts.set(v, (counts.get(v) ?? 0) + 1);
    }
  }
  return counts;
}

/**
 * Check if the code has const declarations that hold string values
 * which are then used elsewhere (extracted magic strings).
 */
function hasExtractedStringConstants(code: string, minCount: number): boolean {
  const tokens = tokenize(code);

  // Find const declarations with string values
  let inConst = false;
  let constStrings = 0;

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type === "keyword" && t.value === "const") {
      inConst = true;
      // Check if next non-whitespace is ( for a const block
      let j = i + 1;
      while (j < tokens.length && tokens[j]?.type === "whitespace") j++;
      if (tokens[j]?.value === "(") {
        // Scan the const block for string assignments
        let depth = 0;
        for (let k = j; k < tokens.length; k++) {
          if (tokens[k].value === "(") depth++;
          if (tokens[k].value === ")") { depth--; if (depth === 0) break; }
          if (tokens[k].type === "string") constStrings++;
        }
      } else {
        // Single const — look for string on the right side
        for (let k = j; k < tokens.length; k++) {
          if (tokens[k].type === "string") { constStrings++; break; }
          if (tokens[k].value === "\n" || k > j + 10) break;
        }
      }
      inConst = false;
    }
  }

  return constStrings >= minCount;
}

/**
 * Detect the shape of a for loop's increment clause.
 * Returns: "postfix" (x++), "compound" (x += 1), "longform" (x = x + 1), or null.
 */
function detectIncrementShape(code: string): "postfix" | "compound" | "longform" | null {
  const tokens = tokenize(code);

  for (let i = 0; i < tokens.length; i++) {
    // Look for a for keyword
    if (tokens[i].type !== "keyword" || tokens[i].value !== "for") continue;

    // Find the opening brace of the for loop body
    let braceIdx = -1;
    for (let j = i + 1; j < tokens.length; j++) {
      if (tokens[j].value === "{") { braceIdx = j; break; }
    }
    if (braceIdx === -1) continue;

    // The increment is the part between the last ; and {
    // Collect tokens between last semicolon and brace
    let lastSemiIdx = -1;
    for (let j = i + 1; j < braceIdx; j++) {
      if (tokens[j].value === ";") lastSemiIdx = j;
    }
    if (lastSemiIdx === -1) {
      // While-style loop — check body for increment
      continue;
    }

    // Extract increment tokens (between last ; and {)
    const incTokens = tokens.slice(lastSemiIdx + 1, braceIdx)
      .filter(t => t.type !== "whitespace");

    if (incTokens.length === 0) continue;

    // x++ pattern: identifier followed by ++
    if (incTokens.length >= 2 &&
        incTokens[0].type === "identifier" &&
        incTokens[1].value === "+" && incTokens[2]?.value === "+") {
      return "postfix";
    }

    // x += 1 pattern
    if (incTokens.length >= 3 &&
        incTokens[0].type === "identifier" &&
        incTokens[1].value === "+" && incTokens[2].value === "=" &&
        incTokens[3]?.value === "1") {
      return "compound";
    }

    // x = x + 1 pattern
    if (incTokens.length >= 4 &&
        incTokens[0].type === "identifier" &&
        incTokens[1].value === "=" &&
        incTokens[2].type === "identifier" &&
        incTokens[0].value === incTokens[2].value &&
        incTokens[3].value === "+") {
      return "longform";
    }
  }

  // Check body for while-style loops with increment statements
  const hasPostfix = /\w+\+\+/.test(code);
  const hasCompound = /\w+\s*\+=\s*1/.test(code);
  const hasLong = /(\w+)\s*=\s*\1\s*\+\s*1/.test(code);

  if (hasPostfix && !hasCompound && !hasLong) return "postfix";
  if (hasCompound) return "compound";
  if (hasLong) return "longform";

  return null;
}

/**
 * Get variable names used in range loop headers.
 * Returns pairs like ["_", "c"] or ["i", "v"].
 */
function getRangeLoopVars(code: string): Array<[string, string]> {
  const tokens = tokenize(code);
  const pairs: Array<[string, string]> = [];

  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].type !== "keyword" || tokens[i].value !== "for") continue;

    // Look for "range" keyword after "for"
    let hasRange = false;
    let rangeIdx = -1;
    for (let j = i + 1; j < tokens.length; j++) {
      if (tokens[j].value === "{") break;
      if (tokens[j].type === "keyword" && tokens[j].value === "range") {
        hasRange = true;
        rangeIdx = j;
        break;
      }
    }
    if (!hasRange) continue;

    // Collect identifiers between "for" and ":=" (the loop variables)
    const loopVars: string[] = [];
    for (let j = i + 1; j < rangeIdx; j++) {
      if (tokens[j].type === "identifier" || tokens[j].value === "_") {
        loopVars.push(tokens[j].value);
      }
    }

    if (loopVars.length === 2) {
      pairs.push([loopVars[0], loopVars[1]]);
    } else if (loopVars.length === 1) {
      pairs.push([loopVars[0], ""]);
    }
  }

  return pairs;
}

/**
 * Check whether a function body contains calls to a specific function.
 */
function funcBodyContainsCall(code: string, funcName: string, calledFunc: string): boolean {
  const body = extractFuncBody(code, funcName);
  if (!body) return false;
  const bodyTokens = tokenize(body);
  return bodyTokens.some(t => t.type === "identifier" && t.value === calledFunc);
}

/**
 * Check whether a function body contains any print/output calls.
 */
function funcBodyContainsPrinting(code: string, funcName: string): boolean {
  const body = extractFuncBody(code, funcName);
  if (!body) return false;
  const bodyTokens = tokenize(body);
  for (let i = 0; i < bodyTokens.length; i++) {
    if (bodyTokens[i].value === "fmt" &&
        bodyTokens[i + 1]?.value === "." &&
        ["Println", "Printf", "Print", "Fprintf", "Sprintf"].includes(bodyTokens[i + 2]?.value ?? "")) {
      return true;
    }
  }
  return false;
}

/**
 * Check if a function uses if/else to construct a boolean return value.
 * This is the anti-pattern for directBoolReturn.
 */
function funcWrapsReturnInIfElse(code: string, funcName: string): boolean {
  const body = extractFuncBody(code, funcName);
  if (!body) return false;
  const bodyTokens = tokenize(body);

  // Look for pattern: if ... { return ..., true } ... return ..., false
  // or any if/else branching that returns true/false literals
  let hasIf = false;
  let returnsTrueFalse = false;

  for (let i = 0; i < bodyTokens.length; i++) {
    if (bodyTokens[i].type === "keyword" && bodyTokens[i].value === "if") {
      hasIf = true;
    }
    if (bodyTokens[i].type === "keyword" && bodyTokens[i].value === "return") {
      // Look at what follows the return
      for (let j = i + 1; j < bodyTokens.length; j++) {
        if (bodyTokens[j].value === "\n" || bodyTokens[j].value === "}") break;
        if (bodyTokens[j].type === "keyword" &&
            (bodyTokens[j].value === "true" || bodyTokens[j].value === "false")) {
          // Actually "true" and "false" are identifiers in our tokenizer, not keywords
          returnsTrueFalse = true;
        }
        if (bodyTokens[j].type === "identifier" &&
            (bodyTokens[j].value === "true" || bodyTokens[j].value === "false")) {
          returnsTrueFalse = true;
        }
      }
    }
  }

  return hasIf && returnsTrueFalse;
}

/**
 * Check if a function contains an early return guard
 * (if <condition> { return ... } near the top).
 */
function hasEarlyReturnGuard(code: string, funcName: string, maxLines: number): boolean {
  const body = extractFuncBody(code, funcName);
  if (!body) return false;

  // Look at the first N lines of the body
  const lines = body.split("\n").slice(0, maxLines);
  const topChunk = lines.join("\n");
  const topTokens = tokenize(topChunk);

  // Shape: if ... { return ... }
  let foundIf = false;
  let foundReturn = false;

  for (const t of topTokens) {
    if (t.type === "keyword" && t.value === "if") foundIf = true;
    if (foundIf && t.type === "keyword" && t.value === "return") foundReturn = true;
  }

  return foundIf && foundReturn;
}

/**
 * Check if code computes differences between consecutive elements of a slice/array.
 * Shape: anySlice[expr] - anySlice[expr] (subtraction of indexed accesses).
 */
function computesConsecutiveDifferences(code: string): boolean {
  const tokens = tokenize(code);

  for (let i = 0; i < tokens.length - 6; i++) {
    // Look for: identifier [ ... ] - identifier [ ... ]
    // where both identifiers are the same (same slice)
    if (tokens[i].type !== "identifier") continue;
    const sliceName = tokens[i].value;

    // Find [ after identifier
    if (tokens[i + 1]?.value !== "[") continue;

    // Find matching ]
    let closeIdx1 = -1;
    let depth = 0;
    for (let j = i + 1; j < tokens.length; j++) {
      if (tokens[j].value === "[") depth++;
      if (tokens[j].value === "]") { depth--; if (depth === 0) { closeIdx1 = j; break; } }
    }
    if (closeIdx1 === -1) continue;

    // Look for - after ]
    let nextIdx = closeIdx1 + 1;
    while (nextIdx < tokens.length && tokens[nextIdx].type === "whitespace") nextIdx++;
    if (tokens[nextIdx]?.value !== "-") continue;

    // Look for same identifier after -
    nextIdx++;
    while (nextIdx < tokens.length && tokens[nextIdx].type === "whitespace") nextIdx++;
    if (tokens[nextIdx]?.type !== "identifier") continue;
    if (tokens[nextIdx].value === sliceName && tokens[nextIdx + 1]?.value === "[") {
      return true;
    }
  }

  return false;
}

// ══════════════════════════════════════════════════════
//  Zen Rules
// ══════════════════════════════════════════════════════

/**
 * How the file spells its imports: every imported path, how many factored
 * `import ( ... )` blocks there are, and how many single-line `import "x"`s.
 */
export function analyzeImports(code: string): { paths: string[]; factoredBlocks: number; singleLines: number } {
  const tokens = tokenize(code).filter((t) => t.type !== "whitespace" && t.type !== "comment");
  const paths: string[] = [];
  let factoredBlocks = 0;
  let singleLines = 0;
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].type !== "keyword" || tokens[i].value !== "import") continue;
    const next = tokens[i + 1];
    if (next?.value === "(") {
      factoredBlocks++;
      for (let j = i + 2; j < tokens.length && tokens[j].value !== ")"; j++) {
        if (tokens[j].type === "string") paths.push(tokens[j].value.slice(1, -1));
      }
    } else if (next?.type === "string") {
      singleLines++;
      paths.push(next.value.slice(1, -1));
    }
  }
  return { paths, factoredBlocks, singleLines };
}

/**
 * gofmt-idiomatic import form: one package is a plain `import "fmt"`; two or
 * more share a single factored `import ( ... )` block.
 */
function usesIdiomaticImportForm(code: string): boolean {
  const { paths, factoredBlocks, singleLines } = analyzeImports(code);
  if (paths.length === 0) return false;
  if (paths.length === 1) return singleLines === 1 && factoredBlocks === 0;
  return factoredBlocks === 1 && singleLines === 0;
}

// Ch01: Scaffold
const importForm: ZenRule = {
  id: "import_form",
  principle: "the right import form",
  check: usesIdiomaticImportForm,
  bonusXP: 10,
  jolt: "...wait. i remember something.\n\nyour import is written exactly the way gofmt writes it. one package gets one plain line — `import \"fmt\"`. when there are two or more, they share one `import ( ... )` block, one path per line. no ceremony the code doesn't need.\n\nmy professor called it... \"write what the code needs, not more.\"",
  suggestion: "use a plain `import \"fmt\"` for one package — no parentheses. the grouped `import ( ... )` block is for two or more.",
  getSuggestion: (code) => {
    const { paths } = analyzeImports(code);
    if (paths.length >= 2) {
      return "you import more than one package — group them in one block: `import (`, then one path per line, then `)`. that's how gofmt lays it out.";
    }
    return "use a plain `import \"fmt\"` for one package — no parentheses. the grouped `import ( ... )` block is for two or more.";
  },
};

const packageImportSep: ZenRule = {
  id: "package_import_sep",
  principle: "blank line after package",
  check: (code) => {
    const lines = code.split("\n");
    for (let i = 0; i < lines.length - 1; i++) {
      if (/^\s*package\s/.test(lines[i])) {
        return i + 1 < lines.length && lines[i + 1].trim() === "";
      }
    }
    return false;
  },
  bonusXP: 3,
  jolt: "blank line after `package main`. go code breathes in sections — package, imports, functions. gofmt enforces it. you already write like someone who knows.",
  suggestion: "add a blank line after `package main`. go code has rhythm — each section gets its own space.",
};

const importFuncSep: ZenRule = {
  id: "import_func_sep",
  principle: "blank line after imports",
  check: (code) => {
    const lines = code.split("\n");
    for (let i = 0; i < lines.length - 1; i++) {
      // after grouped import close or single-line import
      if (/^\s*\)/.test(lines[i]) || /^\s*import\s+"/.test(lines[i])) {
        if (i + 1 < lines.length && lines[i + 1].trim() === "") return true;
      }
    }
    return false;
  },
  bonusXP: 2,
  jolt: "the gap between imports and func — that's not cosmetic. gofmt puts it there. sections breathe.",
  suggestion: "add a blank line between your import block and `func main()`. let the sections breathe.",
};

// Ch01: Transmit
const useNamedValues: ZenRule = {
  id: "use_named_values",
  principle: "named values over hardcoding",
  check: (code) => {
    // Shape: print calls reference variables, not just raw literals.
    // The player declared at least one named value AND their print uses it.
    const decls = collectDeclarations(code);
    if (decls.length === 0) return false;
    return printArgsUseVariables(code);
  },
  bonusXP: 10,
  jolt: "...the gas is clearing.\n\nyou gave things names — variables, not raw strings buried in a print call. that's intent. anyone reading this code knows what \"B-09\" means because you told them.\n\nzen of go: make your intent visible. `const` locks it down at compile time. `:=` is good too — it's short, clear, declared right where it's used.",
  suggestion: "try giving the package values your own names before you print them. `cell := cellblock.Cell` makes a new variable called `cell` and stores the value in it — `:=` means create and fill. then print `cell`. names are documentation.",
  // Dynamic suggestion: if they already declared variables but didn't use them in print,
  // tell them to reference those variables instead of suggesting they declare them again.
  getSuggestion: (code) => {
    const decls = collectDeclarations(code);
    if (decls.length > 0) {
      return "you declared variables — now use them in your print call. `fmt.Println(\"CELL\", cell)` instead of reaching into the package again. the whole point of a name is to use it.";
    }
    return "try giving the package values your own names before you print them. `cell := cellblock.Cell` makes a new variable called `cell` and stores the value in it — `:=` means create and fill. then print `cell`. names are documentation.";
  },
};

const usePrintfFormat: ZenRule = {
  id: "use_printf_format",
  principle: "printf formatting",
  // Only relevant when the player is combining data with text
  // (using concatenation, or already using Printf, or passing variables to print)
  isRelevant: (code) => printUsesConcat(code) || usesPrintfWithVerbs(code) || printArgsUseVariables(code),
  check: (code) => usesPrintfWithVerbs(code),
  bonusXP: 15,
  jolt: "...my thesis notes. i can see them.\n\nyou used Printf with format verbs — `%s`, `%d`. that's how go separates data from presentation. the template is one thing, the values another. when i was writing my encryption library... format strings everywhere. clean. composable.\n\neffective go calls it \"the printer's idiom.\"",
  suggestion: "printing the pieces works, but `fmt.Printf(\"CELL %s - SUBLEVEL %d\\n\", cellblock.Cell, cellblock.Sublevel)` keeps the whole line in one template. `%s` is a blank for text, `%d` a blank for a whole number — filled in order by the values after the comma.",
};

const descriptiveNames: ZenRule = {
  id: "descriptive_names",
  principle: "meaningful names",
  // Only a tip about names the player chose — never push variables on someone
  // who printed the package values directly.
  isRelevant: (code) => {
    const mainBody = extractFuncBody(code, "main");
    return !!mainBody && collectDeclarations(mainBody).length > 0;
  },
  check: (code) => {
    // Shape: declarations in main() use names that are 3+ chars
    // (not single-letter throwaway names like x, a, b).
    // We check that at least one declared name is descriptive (length >= 3)
    // and none are single-letter (unless there are also descriptive ones).
    const mainBody = extractFuncBody(code, "main");
    if (!mainBody) return false;

    const decls = collectDeclarations(mainBody);
    if (decls.length === 0) return false;

    // Filter out loop vars and common short names
    const meaningfulNames = decls.filter(n =>
      n.length >= 3 && n !== "fmt" && n !== "err"
    );

    return meaningfulNames.length > 0;
  },
  bonusXP: 10,
  jolt: "good names. `cell`, `sublevel`... not `x` and `y`. in go, a variable's name is its documentation. no javadoc, no docblocks — just honest names.\n\nmy advisor used to say: \"the length of a name should be proportional to its scope.\" short in a loop. descriptive everywhere else.",
  suggestion: "use a name that says what the value is — `cell := cellblock.Cell` reads better than `x := cellblock.Cell`. in go, names are documentation.",
};

// Ch02: Loop
const simpleIncrement: ZenRule = {
  id: "simple_increment",
  principle: "simple increment",
  // Only relevant when the code has any kind of increment pattern
  isRelevant: (code) => detectIncrementShape(code) !== null,
  check: (code) => detectIncrementShape(code) === "postfix",
  bonusXP: 5,
  jolt: "`i++` — the simplest form. go doesn't have `++i` as an expression. it's a statement. one thing, one way to do it.\n\nzen of go: simplicity matters. fewer ways to write something means fewer ways to misread it.",
  suggestion: "use `i++` — it's the go way. not `i += 1`, not `i = i + 1`. one operation, one form. simplicity matters.",
};

// Ch02: Classify — constants for labels
const useConstantsForLabels: ZenRule = {
  id: "use_constants_labels",
  principle: "constants over magic strings",
  // Only relevant when code has repeated string literals (magic strings)
  isRelevant: (code) => {
    const tokens = tokenize(code);
    return tokens.some(t => t.type === "string" &&
      /^"(DENY|WARN|GRANT|OVERRIDE)"$/.test(t.value));
  },
  check: (code) => hasExtractedStringConstants(code, 2),
  bonusXP: 10,
  jolt: "...something's coming back.\n\nyou named the labels — constants instead of magic strings buried in switch cases. `\"DENY\"` scattered everywhere is invisible intent. a `const` says \"this matters, this has meaning.\"\n\nzen of go: make the important things visible. when you change a label, you change it in one place.",
  suggestion: "try defining constants for your labels: `const deny = \"DENY\"` (or a const block). magic strings in switch cases are fragile — named constants make intent visible and changes safe.",
};

// Ch02: Classify — switch (only jolt if used, never suggest switching approach)
const switchOverIfElse: ZenRule = {
  id: "switch_over_ifelse",
  principle: "switch over if-else chains",
  // Only relevant when user chose switch — reward the choice, never nag about if/else
  isRelevant: (code) => {
    const tokens = tokenize(code);
    return tokens.some(t => t.type === "keyword" && t.value === "switch");
  },
  check: (code) => {
    const tokens = tokenize(code);
    return tokens.some(t => t.type === "keyword" && t.value === "switch");
  },
  bonusXP: 15,
  jolt: "...fragments coming back.\n\nswitch without a variable — `switch { case condition: }` — that's go's secret weapon. it replaces if-else chains and reads like a truth table. each case is a contract.\n\neffective go: \"switch on true replaces if-else chains.\" i wrote that in my notes once. i'm sure of it now.\n\nthe compiler checks completeness. your intent is crystal clear.",
  suggestion: "",
};

const noUnnecessaryBreak: ZenRule = {
  id: "no_unnecessary_break",
  principle: "no fallthrough by default",
  // Only relevant when user actually wrote a switch statement
  isRelevant: (code) => {
    const tokens = tokenize(code);
    return tokens.some(t => t.type === "keyword" && t.value === "switch");
  },
  check: (code) => {
    const tokens = tokenize(code);
    const hasSwitch = tokens.some(t => t.type === "keyword" && t.value === "switch");
    const hasBreak = tokens.some(t => t.type === "keyword" && t.value === "break");
    return hasSwitch && !hasBreak;
  },
  bonusXP: 10,
  jolt: "no `break` statements. good. that's one of go's best decisions.\n\nin C and Java, forgetting break causes fallthrough bugs. go said no — each case exits automatically. if you WANT fallthrough, you say `fallthrough` explicitly.\n\ndefaults should be safe. opt-in to danger, not out.",
  suggestion: "you added `break` in your switch — in go, you don't need it. cases don't fall through by default. that's a safety feature. remove the breaks.",
};

// Ch03: Sum
const shortVarInLoop: ZenRule = {
  id: "short_var_loop",
  principle: "short names in small scope",
  // Only relevant when user wrote a range loop
  isRelevant: (code) => getRangeLoopVars(code).length > 0,
  check: (code) => {
    // Shape: range loop variables are short (1-2 chars).
    // Go convention: shorter scope → shorter name.
    const pairs = getRangeLoopVars(code);
    if (pairs.length === 0) return false;

    return pairs.some(([indexVar, valueVar]) => {
      const indexOk = indexVar === "_" || indexVar.length <= 2;
      const valueOk = valueVar === "" || valueVar.length <= 2;
      return indexOk && valueOk;
    });
  },
  bonusXP: 10,
  jolt: "...short variable names in the loop. `c`, not `codeValue`. in go, a name's length matches its scope.\n\ni remember — effective go says: \"the further from its declaration a name is used, the more descriptive the name should be.\" inside a 3-line loop? single letter is perfect.\n\nmy encryption library... every loop var was one letter. reviewers loved it.",
  suggestion: "try shorter names in small loops — `c` instead of `codeValue`. go convention: shorter scope = shorter name. save long names for long-lived things.",
};

const underscoreUnused: ZenRule = {
  id: "underscore_unused",
  principle: "blank identifier for unused values",
  // Only relevant when user wrote a range loop
  isRelevant: (code) => getRangeLoopVars(code).length > 0,
  check: (code) => {
    // Shape: the index position in a range loop uses _ (blank identifier).
    const pairs = getRangeLoopVars(code);
    return pairs.some(([indexVar]) => indexVar === "_");
  },
  bonusXP: 5,
  jolt: "the blank identifier — `_`. you threw away the index because you don't need it. that's not laziness, that's precision.\n\ngo forces you to use every variable. `_` is how you say \"i acknowledge this exists, but i don't need it.\" intentional discards.",
  suggestion: "you're not using the index from range. use `_` to discard it: `for _, c := range codes`. go demands every variable be used — `_` is the escape hatch.",
};

const singlePurposeFunc: ZenRule = {
  id: "single_purpose",
  principle: "single-purpose function",
  // Only relevant when user wrote the sumCodes function
  isRelevant: (code) => extractFuncBody(code, "sumCodes") !== null,
  check: (code) => {
    // Shape: sumCodes body contains no printing — it only computes.
    return !funcBodyContainsPrinting(code, "sumCodes");
  },
  bonusXP: 10,
  jolt: "sumCodes does one thing — sums. no printing, no validation. just the sum.\n\nzen of go: \"each package fulfils a single purpose.\" same for functions. a function that sums AND prints is two functions pretending to be one.\n\ni remember now... my thesis had a function called `encrypt`. it only encrypted. everything else was someone else's job.",
  suggestion: "try keeping `sumCodes` pure — just the math, no printing. let `main()` handle output. single purpose, single responsibility.",
};

// Ch03: Validate
const directBoolReturn: ZenRule = {
  id: "direct_bool_return",
  principle: "direct boolean returns",
  // Only relevant when user wrote the validateCode function
  isRelevant: (code) => extractFuncBody(code, "validateCode") !== null,
  check: (code) => {
    // Shape: the function does NOT use if/else to wrap a bool return.
    // If it avoids that anti-pattern, they're returning the comparison directly.
    return !funcWrapsReturnInIfElse(code, "validateCode");
  },
  bonusXP: 15,
  jolt: "...the fog is lifting.\n\n`return total, total > 100` — you returned the comparison directly. no if/else wrapping a boolean that's already right there.\n\neffective go: \"don't test a boolean against true.\" and don't build one with if/else when the expression already IS a boolean.\n\nmy advisor circled this pattern in red ink. \"this,\" she said, \"is how you know someone actually thinks in go.\"",
  suggestion: "you're using if/else to return true/false. but `total > 100` already IS a boolean. try: `return total, total > 100`. direct. clean.",
};

const reuseFunctions: ZenRule = {
  id: "reuse_functions",
  principle: "compose by calling existing functions",
  // Only relevant when validateCode exists
  isRelevant: (code) => extractFuncBody(code, "validateCode") !== null,
  check: (code) => funcBodyContainsCall(code, "validateCode", "sumCodes"),
  bonusXP: 10,
  jolt: "you called sumCodes inside validateCode. composition — not duplication.\n\nif you'd rewritten the sum logic... that's two places to fix when something changes. go's standard library is built this way. `io.Copy` calls `Read` and `Write`. layers of simple functions.\n\nmy encryption library had 47 functions. the longest was 12 lines. each one called others.",
  suggestion: "you're re-implementing the sum inside validateCode. call `sumCodes(codes...)` instead — reuse what you already built. composition over duplication.",
};

// Boss01: Predict
const sliceIndexing: ZenRule = {
  id: "slice_indexing",
  principle: "dynamic slice length",
  check: (code) => {
    // Shape: code calls len() on any variable (dynamic length, not hardcoded)
    const tokens = tokenize(code);
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type === "builtin" && tokens[i].value === "len" &&
          tokens[i + 1]?.value === "(") {
        return true;
      }
    }
    return false;
  },
  bonusXP: 5,
  jolt: "...fragments. you used `len(codes)` to find the end. never hardcode a length — the slice knows its own size. my advisor said something about that... \"let the data describe itself.\"",
  suggestion: "use `len(codes)` to find the last element — never hardcode the index. slices know their own length.",
};

const deltaComputation: ZenRule = {
  id: "delta_computation",
  principle: "delta pattern for consecutive differences",
  check: (code) => computesConsecutiveDifferences(code),
  bonusXP: 10,
  jolt: "...the delta pattern. you computed differences between consecutive codes. that's signal analysis — my thesis was about detecting patterns in encrypted streams. this felt... familiar.",
  suggestion: "try computing deltas: `delta := codes[i] - codes[i-1]`. the pattern lives in the differences.",
};

const earlyReturn: ZenRule = {
  id: "early_return",
  principle: "guard clause for edge cases",
  check: (code) => hasEarlyReturnGuard(code, "predictNext", 6),
  bonusXP: 5,
  jolt: "you guarded the edge case. `if len(codes) < 2` — return early, don't process garbage. defensive coding. that's... that's what we did in the lab. validate inputs first, always.",
  suggestion: "add a guard: `if len(codes) < 2 { return 0 }`. handle edge cases before the main logic — go functions should fail fast.",
};

const namedVariables: ZenRule = {
  id: "named_variables",
  principle: "descriptive variable names for domain concepts",
  check: (code) => {
    // Shape: the predictNext body declares variables with 3+ char descriptive names
    // (not single-letter throw-aways for domain concepts).
    const body = extractFuncBody(code, "predictNext");
    if (!body) return false;

    const decls = collectDeclarations(body);
    // Check that at least one variable in the function has a meaningful name
    // (3+ chars, not generic like "val" or "tmp")
    return decls.some(n => n.length >= 4 || /^(delta|diff|step|gap|inc)$/.test(n));
  },
  bonusXP: 5,
  jolt: "you named it `delta`. not `x`, not `d` — a real name. \"a good name is the best documentation\" — that's from effective go. my professor had it on his office door.",
  suggestion: "use descriptive names: `delta` or `diff` instead of `d` or `x`. go values clarity.",
};

// Ch04: Guard Map
const mapCompositeLiteral: ZenRule = {
  id: "map_composite_literal",
  principle: "composite literal initialization",
  check: (code) => {
    // Minify to ignore whitespace/newlines between map type and brace
    const m = minify(code);
    const match = m.match(/map\[string\]string\{(.*?)\}/);
    if (!match) return false;
    return /"/.test(match[1]);
  },
  bonusXP: 10,
  jolt: "...the pattern. composite literals.\n\nyou declared the map with all its data in one expression — `map[string]string{...}`. that's how go does it. one declaration, one place to look. my advisor called it 'declarative intent' — you state what the data IS, not how to build it piece by piece.",
  suggestion: "try declaring all guard entries in one map literal: `return map[string]string{\"Chen\": \"Floor 1\", ...}` — all data in one expression, not assigned line by line.",
};

const descriptiveMapName: ZenRule = {
  id: "descriptive_map_name",
  principle: "meaningful map names",
  check: (code) => {
    // Check both main() and buildRoster() for descriptive map variable names
    const bodies = [extractFuncBody(code, "main"), extractFuncBody(code, "buildRoster")].filter(Boolean) as string[];
    if (bodies.length === 0) return false;
    const allDecls = bodies.flatMap(b => collectDeclarations(b));
    const hasDescriptive = allDecls.some(n => n.length >= 5);
    const m = minify(code);
    const hasMap = m.includes("map[string]");
    // Also accept buildRoster as the function name itself being descriptive
    const hasBuildRoster = m.includes("funcbuildRoster");
    return (hasDescriptive || hasBuildRoster) && hasMap;
  },
  bonusXP: 5,
  jolt: "`guards`... not `m`. not `mp`.\n\nin go, variable names are documentation. your map name tells anyone reading this code exactly what it holds — a guard roster. short names for short scopes. descriptive names for everything else.",
  suggestion: "try naming your map something descriptive — `guards` or `roster` instead of `m`. in go, names are documentation.",
};

const trailingCommaInLiteral: ZenRule = {
  id: "trailing_comma_literal",
  principle: "trailing comma in literals",
  isRelevant: (code) => minify(code).includes("map[string]string{"),
  check: (code) => {
    // Minified: trailing comma before } looks like ",}
    return minify(code).includes('",}');
  },
  bonusXP: 3,
  jolt: "the trailing comma... go requires it when the closing brace is on its own line. but even when it's not required, it's convention — add a new entry later and the diff is one line, not two.\n\nmy encryption library... every struct literal had trailing commas. clean diffs, clean reviews.",
  suggestion: "add a trailing comma after the last map entry — `\"Santos\": \"Floor 1\",` before the closing `}`. go requires it when `}` is on the next line.",
};

// Ch04: Clear Floors
const rangeOverMap: ZenRule = {
  id: "range_over_map",
  principle: "range for map iteration",
  check: (code) => {
    const m = minify(code);
    // for_,var:=rangevar or forkey,val:=rangevar
    return /for[\w_]*,[\w_]+:=range\w+/.test(m);
  },
  bonusXP: 10,
  jolt: "...range over a map. key and value, each iteration.\n\nno index arithmetic. no manual lookups. range walks the structure for you. the go team calls it 'let the language do the bookkeeping.' my thesis was full of these — range over channels, range over slices, range over maps. always range.",
  suggestion: "use `for _, floor := range guards` to iterate the map — range gives you key and value automatically.",
};

const boolMapSetPattern: ZenRule = {
  id: "bool_map_set",
  principle: "bool map as set",
  isRelevant: (code) => minify(code).includes("range"),
  check: (code) => {
    const m = minify(code);
    return m.includes("map[string]bool") || m.includes("map[int]bool");
  },
  bonusXP: 10,
  jolt: "the bool map... go's set pattern.\n\n`map[string]bool{}` — you only care about the keys. checking a missing key returns `false`, which is exactly what you want for 'not present.' no imports, no special types. just a map.\n\nmy advisor would say: 'go gives you maps. use them as sets. it's not a hack, it's the idiom.'",
  suggestion: "try using `occupied := map[string]bool{}` to track which floors have guards — it's go's set pattern. `occupied[floor] = true` to mark, `!occupied[key]` to check.",
};

const sprintfForDynamicKeys: ZenRule = {
  id: "sprintf_dynamic_keys",
  principle: "Sprintf for key construction",
  isRelevant: (code) => {
    const m = minify(code);
    return m.includes("for") && (m.includes("occupied") || m.includes("clear") || m.includes("Floor"));
  },
  check: (code) => minify(code).includes("fmt.Sprintf"),
  bonusXP: 5,
  jolt: "Sprintf to build the key... clean.\n\nyou didn't hardcode `\"Floor 1\"`, `\"Floor 2\"`, `\"Floor 3\"`, `\"Floor 4\"`. you built the string dynamically from the loop counter. if the building adds a fifth floor tomorrow, you change one number.\n\neffective go: 'format strings are the backbone of go's string handling.'",
  suggestion: "try `fmt.Sprintf(\"Floor %d\", i)` to build floor names dynamically — avoids hardcoding each floor string.",
};

// Ch04.2: Reverse Word
const runeConversion: ZenRule = {
  id: "rune_conversion",
  principle: "[]rune for string manipulation",
  check: (code) => minify(code).includes("[]rune"),
  bonusXP: 10,
  jolt: "[]rune... not []byte.\n\nyou converted the string to runes before reversing. in go, a string is bytes under the hood — but a rune is a unicode code point. one character, guaranteed. my professor drilled this: 'bytes for storage, runes for humans.'",
  suggestion: "try `[]rune(s)` before reversing instead of working with raw bytes — it handles unicode correctly.",
};

const swapPattern: ZenRule = {
  id: "swap_pattern",
  principle: "two-pointer swap",
  check: (code) => {
    const m = minify(code);
    // Go multi-assign swap: runes[i],runes[j]=runes[j],runes[i] (with any var names)
    return /\w+\[\w+\],\w+\[\w+\]=\w+\[\w+\],\w+\[\w+\]/.test(m);
  },
  bonusXP: 5,
  jolt: "the swap... `runes[i], runes[j] = runes[j], runes[i]`. go's multi-assign. no temp variable needed. one line, both sides update simultaneously. elegant.",
  suggestion: "try go's multi-assign: `runes[i], runes[j] = runes[j], runes[i]` — swaps both values in one line, no temp variable.",
};

const descriptiveFuncNames042: ZenRule = {
  id: "descriptive_func_names_042",
  principle: "descriptive function names",
  check: (code) => code.includes("reverseWord"),
  bonusXP: 3,
  jolt: "`reverseWord`... says exactly what it does. go convention: function names should read like verbs. reverse what? the word. no ambiguity.",
  suggestion: "try naming your function `reverseWord` instead of something generic — it says exactly what it does. go favors clarity.",
};

// Ch04.2: Encode
const fieldsOverSplit: ZenRule = {
  id: "fields_over_split",
  principle: "strings.Fields for whitespace splitting",
  check: (code) => minify(code).includes("strings.Fields"),
  bonusXP: 10,
  jolt: "strings.Fields... not strings.Split.\n\nFields splits on any whitespace and ignores leading/trailing spaces. Split on \" \" would give you empty strings for double spaces. Fields is what you want 95% of the time.\n\nmy thesis code had both — Fields for human input, Split for structured data.",
  suggestion: "use `strings.Fields(msg)` instead of `strings.Split(msg, \" \")` — Fields handles multiple spaces and trims whitespace automatically.",
};

const joinOverConcat: ZenRule = {
  id: "join_over_concat",
  principle: "strings.Join over manual concatenation",
  isRelevant: (code) => code.includes("encode"),
  check: (code) => minify(code).includes("strings.Join"),
  bonusXP: 5,
  jolt: "strings.Join... clean.\n\nyou didn't build the string by concatenating in a loop. in go, strings are immutable — every `+` creates a new string. Join allocates once. for small slices it doesn't matter, but the habit matters.",
  suggestion: "try `strings.Join(result, \" \")` to combine words — cleaner than building the string with `+` in a loop.",
};

const compositionEncode: ZenRule = {
  id: "composition_encode",
  principle: "function composition",
  isRelevant: (code) => code.includes("func encode"),
  check: (code) => {
    const body = extractFuncBody(code, "encode");
    if (!body) return false;
    return body.includes("reverseWord");
  },
  bonusXP: 5,
  jolt: "you called reverseWord inside encode. composition — small functions that build on each other. this is the go way. one function does one thing. combine them for complex behavior.",
  suggestion: "call `reverseWord(w)` inside your encode loop — compose small functions instead of duplicating the reverse logic.",
};

// Ch04.2: Relay Header
const errorCheckAtoi: ZenRule = {
  id: "error_check_atoi",
  principle: "explicit error checking",
  check: (code) => {
    const m = minify(code);
    return m.includes("err!=nil") || m.includes("err !=nil") || code.includes("err != nil");
  },
  bonusXP: 10,
  jolt: "`if err != nil`... the go error pattern.\n\nno exceptions. no try/catch. every function that can fail returns an error. you check it explicitly. my advisor: 'errors are values in go. treat them like any other value — check them, wrap them, return them.'",
  suggestion: "try checking the error from strconv.Atoi: `c, err := strconv.Atoi(code); if err != nil { ... }` instead of ignoring it — go's error pattern.",
};

const strconvBoth: ZenRule = {
  id: "strconv_both",
  principle: "strconv for type conversion",
  check: (code) => {
    const m = minify(code);
    return m.includes("strconv.Itoa") && m.includes("strconv.Atoi");
  },
  bonusXP: 5,
  jolt: "Itoa and Atoi... the bridge between strings and numbers. every go programmer memorizes these two. int to ASCII, ASCII to int. the names come from C's `atoi()` function — been around since 1972.",
  suggestion: "use both `strconv.Itoa` (int→string) and `strconv.Atoi` (string→int) — go's standard string↔number bridge.",
};

const stringConcatHeader: ZenRule = {
  id: "string_concat_header",
  principle: "string concatenation for simple cases",
  isRelevant: (code) => code.includes("relayHeader"),
  check: (code) => {
    return (code.includes('"F" +') || code.includes('"F"+')) &&
           (code.includes('"-C"') || code.includes('"-ERR"'));
  },
  bonusXP: 3,
  jolt: "string concatenation with `+`... for simple cases like headers, this is fine. clean and readable. Sprintf is the alternative but for two or three parts, `+` is idiomatic.",
  suggestion: "try building the header with string concatenation: `\"F\" + f + \"-C\" + strconv.Itoa(c*2)` — simple and readable for short strings.",
};

// ══════════════════════════════════════════════════════════════
//  Act III — closures, defer/recover, goroutines, channels
// ══════════════════════════════════════════════════════════════
// These idioms are about WHERE a line sits — inside the goroutine or outside,
// inside the deferred func or not — so the checks read bodies, not the file.

function stripComments(code: string): string {
  return code.replace(/\/\/[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
}

/** Body of the first `{ ... }` block at or after `from`. */
function blockAfter(src: string, from: number): string | null {
  const open = src.indexOf("{", from);
  if (open === -1) return null;
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}") {
      depth--;
      if (depth === 0) return src.slice(open + 1, i);
    }
  }
  return null;
}

/** Body of a named func, comments stripped. */
function bodyOf(code: string, name: string): string | null {
  return extractFuncBody(stripComments(code), name);
}

/** Bodies of every `go func(...) { ... }` literal. */
function goroutineBodiesOf(code: string): string[] {
  const src = stripComments(code);
  const out: string[] = [];
  const re = /\bgo\s+func\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    const body = blockAfter(src, m.index);
    if (body !== null) out.push(body);
  }
  return out;
}

/** `body` with its goroutine literals removed. */
function withoutGoroutines(body: string): string {
  let rest = stripComments(body);
  for (const g of goroutineBodiesOf(rest)) rest = rest.replace(g, "");
  return rest;
}

/** Bodies of functions (named, or literals assigned to a name) that call themselves. */
function recursiveFuncBodies(code: string): string[] {
  const src = stripComments(code);
  const out: string[] = [];
  const re = /(?:\bfunc\s+(\w+)\s*\(|\b(\w+)\s*:?=\s*func\s*\()/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    const name = m[1] ?? m[2];
    const body = blockAfter(src, m.index);
    if (body !== null && new RegExp(`\\b${name}\\s*\\(`).test(body)) out.push(body);
  }
  return out;
}

/** Every `recover()` sits in a deferred call: a `defer func() {...}()` literal or a named func that is deferred. */
function recoverIsDeferred(code: string): boolean {
  const src = stripComments(code);
  const count = (s: string) => (s.match(/\brecover\(\)/g) ?? []).length;
  const total = count(src);
  if (total === 0) return false;
  let inside = 0;
  let m: RegExpExecArray | null;
  const lit = /\bdefer\s+func\s*\(\s*\)/g;
  while ((m = lit.exec(src))) inside += count(blockAfter(src, m.index) ?? "");
  const named = /\bdefer\s+(\w+)\s*\(/g;
  while ((m = named.exec(src))) {
    if (m[1] !== "func") inside += count(extractFuncBody(src, m[1]) ?? "");
  }
  return inside >= total;
}

/** Receive cases in a select body (`case msg := <-ch:` / `case <-ch:`). */
function receiveCases(body: string): number {
  return (body.match(/\bcase\b[^\n]*<-/g) ?? []).length;
}

// Ch07: Scan
const deferScanLog: ZenRule = {
  id: "defer_scan_log",
  principle: "defer the work that ends a call",
  isRelevant: (code) => code.includes("scanned:"),
  check: (code) => /\bdefer\s+fmt\.Print/.test(stripComments(code)),
  bonusXP: 10,
  jolt: "...wait. `defer`.\n\nyou wrote the log at the top of scan and let go run it on the way out. the arguments are evaluated right then — `dir` is pinned when you defer, not when it prints. my advisor's rule: whatever ends a call goes on the line where the call begins. you never forget a cleanup you wrote first.",
  suggestion: "use `defer fmt.Println(\"scanned:\", dir)` as the first line of scan instead of printing at the end — it runs however the call returns.",
};

const closureCounter: ZenRule = {
  id: "closure_counter",
  principle: "a closure shares its outer variables",
  isRelevant: (code) => /func\s+scanArchive\s*\(/.test(code),
  check: (code) => {
    const body = bodyOf(code, "scanArchive");
    if (!body) return false;
    const m = /=\s*func\s*\(/.exec(body);
    if (!m) return false;
    const lit = blockAfter(body, m.index);
    if (lit === null) return false;
    const outer = body.replace(lit, "");
    const names = [...outer.matchAll(/\b(\w+)\s*:=\s*0\b|\bvar\s+(\w+)\s+int\b/g)].map((x) => x[1] ?? x[2]);
    return names.some((n) => new RegExp(`\\b${n}\\s*(\\+\\+|\\+=)`).test(lit));
  },
  bonusXP: 10,
  jolt: "...the fog is lifting.\n\n`count` lives in scanArchive, and scan just reaches out and changes it. no pointer, no global, no extra return value. that's a closure — a function plus the variables it captured. my thesis walker carried its state exactly like this.",
  suggestion: "try declaring `count := 0` in scanArchive and incrementing it inside a `scan = func(dir string) { ... }` literal — the closure shares it, no pointers or globals.",
};

// Ch07: Recover
const recoverInDefer: ZenRule = {
  id: "recover_in_defer",
  principle: "recover only inside a deferred call",
  isRelevant: (code) => /\brecover\(\)/.test(stripComments(code)),
  check: recoverIsDeferred,
  bonusXP: 10,
  jolt: "...wait. i remember this one.\n\nyour `recover()` sits inside a deferred func. that's the only place it works — during a panic go runs the deferred calls, and only a deferred call can stop the unwinding. anywhere else recover just returns nil. my professor: \"panic is for the impossible. recover is for the boundary.\"",
  suggestion: "use the deferred form: `defer func() { if r := recover(); r != nil { ... } }()` — recover only catches a panic from inside a deferred call.",
};

const recoverPerCall: ZenRule = {
  id: "recover_per_call",
  principle: "contain a panic where it happens",
  isRelevant: (code) => /\brecover\(\)/.test(stripComments(code)) && /func\s+safeScan\s*\(/.test(code),
  check: (code) => recursiveFuncBodies(code).some((b) => /\brecover\(\)/.test(b)),
  bonusXP: 10,
  jolt: "...the boundary is in the right place.\n\nyou recover inside scan, so every directory guards itself. vault falls, vault's call catches it, and the parent never notices. one bad sector costs one sector, not the whole walk. go says don't panic — but when something does, contain it where it happened.",
  suggestion: "move the `defer func() { ... recover() ... }()` into scan itself instead of safeScan — each call catches its own panic and the walk keeps going.",
};

// Ch08: Goroutine
const goStatementLaunch: ZenRule = {
  id: "go_statement_launch",
  principle: "go f(x) — a call, made concurrent",
  isRelevant: (code) => /func\s+cutAsync\s*\(/.test(code),
  check: (code) => /\bgo\s+cut\s*\(/.test(bodyOf(code, "cutAsync") ?? ""),
  bonusXP: 10,
  jolt: "...`go cut(name)`.\n\none word turned a call into a goroutine. the arguments are evaluated right there in the caller, then cut runs on its own. no wrapper, no ceremony. goroutines are cheap — start one whenever the work can run by itself.",
  suggestion: "use the go statement directly: `go cut(name)` instead of calling `cut(name)` and waiting, or wrapping it in `go func() { cut(name) }()`.",
};

const launcherReturnsNow: ZenRule = {
  id: "launcher_returns_now",
  principle: "the launcher doesn't wait",
  isRelevant: (code) => /func\s+cutAsync\s*\(/.test(code),
  check: (code) => {
    const body = bodyOf(code, "cutAsync");
    return body !== null && /\bgo\s/.test(body) && !/time\.Sleep|\.Wait\(\)/.test(body);
  },
  bonusXP: 5,
  jolt: "cutAsync launches and leaves. no sleep, no wait. the function that starts a goroutine shouldn't be the one babysitting it — whoever needs the result does the waiting.",
  suggestion: "remove the waiting from cutAsync — its whole body is `go cut(name)`. the terminal's main does the holding.",
};

// Ch08: Fan-out
const wgAddBeforeGo: ZenRule = {
  id: "wg_add_before_go",
  principle: "Add before you launch",
  isRelevant: (code) => /\.Add\(/.test(stripComments(code)),
  check: (code) =>
    /\.Add\(/.test(withoutGoroutines(code)) && !goroutineBodiesOf(code).some((b) => /\.Add\(/.test(b)),
  bonusXP: 10,
  jolt: "...wait. `wg.Add(1)` before `go`.\n\nyou counted each goroutine before it existed. if it counted itself, `Wait` could look first, see zero, and leave. the rule for a WaitGroup: add in the launcher, done in the goroutine, wait in the owner.",
  suggestion: "try moving `wg.Add(1)` out of the goroutine to the line before `go` — otherwise `Wait` can see zero and return before anything is counted.",
};

const deferWgDone: ZenRule = {
  id: "defer_wg_done",
  principle: "defer wg.Done() first",
  isRelevant: (code) => /\.Done\(\)/.test(stripComments(code)),
  check: (code) => {
    const bodies = goroutineBodiesOf(code).filter((b) => /\.Done\(\)/.test(b));
    return bodies.length > 0 && bodies.every((b) => /^\s*defer\s+\w+\.Done\(\)/.test(b));
  },
  bonusXP: 10,
  jolt: "`defer wg.Done()`, first line.\n\nhowever the goroutine ends — normally, an early return, even a panic — the count still goes down. put the cleanup next to the start and you can't forget it. same habit as the archive's deferred log.",
  suggestion: "use `defer wg.Done()` as the first line inside the goroutine instead of calling Done at the end — the count drops however it exits.",
};

const goroutineArgs: ZenRule = {
  id: "goroutine_args",
  principle: "hand goroutines their inputs",
  isRelevant: (code) => /\bgo\s+func\s*\(/.test(code) && /\brange\b/.test(code),
  check: (code) => /\bgo\s+func\s*\(\s*\w/.test(code) && !/\bgo\s+func\s*\(\s*\)/.test(stripComments(code)),
  bonusXP: 5,
  jolt: "you passed `i` and `name` in as arguments. each goroutine owns its own copy, and its signature says exactly what it depends on. go 1.22 gave every loop iteration fresh variables, but the habit is older than the fix — and it still reads better.",
  suggestion: "try passing the loop values in: `go func(idx int, n string) { ... }(i, name)` instead of reaching out to `i` and `name` from inside the goroutine.",
};

const resultsByIndex: ZenRule = {
  id: "results_by_index",
  principle: "each goroutine writes its own slot",
  isRelevant: (code) => /\bgo\s+func\s*\(/.test(code),
  check: (code) => {
    const bodies = goroutineBodiesOf(code);
    return (
      bodies.length > 0 &&
      bodies.every((b) => /\w+\[\w+\]\s*=/.test(b) && !/\bfmt\.Print|\bappend\(/.test(b))
    );
  },
  bonusXP: 10,
  jolt: "...the fog is lifting.\n\neach goroutine writes only its own slot, `results[idx]`. no two touch the same memory, so there's nothing to lock and the order comes out right for free. the proverb says share memory by communicating — and when you can't, give every writer its own cell.",
  suggestion: "use a pre-sized slice, `results := make([]string, len(circuits))`, and write `results[idx]` instead of printing or appending inside the goroutines.",
};

// Ch08: One cycle
const sleepInsideGoroutine: ZenRule = {
  id: "sleep_inside_goroutine",
  principle: "wait in parallel",
  isRelevant: (code) => /time\.Sleep/.test(code) && /func\s+cutTimed\s*\(/.test(code),
  check: (code) => {
    const body = bodyOf(code, "cutTimed");
    if (!body) return false;
    return goroutineBodiesOf(body).some((b) => /time\.Sleep/.test(b)) && !/time\.Sleep/.test(withoutGoroutines(body));
  },
  bonusXP: 10,
  jolt: "...wait. the sleep is inside the goroutine.\n\nso all four wait at the same time, and the whole thing costs the slowest breaker — 450ms, not 1100. concurrency isn't faster work. it's waiting side by side. there's a rob pike line in my lab notes: concurrency is about dealing with lots of things at once.",
  suggestion: "try moving `time.Sleep` inside the goroutine — then the breakers wait side by side and the window is the slowest one, not the sum.",
};

const durationConversion: ZenRule = {
  id: "duration_conversion",
  principle: "a number becomes a time when you name its unit",
  isRelevant: (code) => /time\.Sleep/.test(code),
  check: (code) => /time\.Duration\(\s*[\w.]+(\[\w+\])?\s*\)\s*\*\s*time\.(Millisecond|Second|Microsecond)/.test(code),
  bonusXP: 5,
  jolt: "`time.Duration(d) * time.Millisecond`. the int becomes a duration, then gets its unit. go won't let you mix the two by accident — a bare number isn't a time until you say what it counts.",
  suggestion: "use `time.Duration(d) * time.Millisecond` — convert the int to a Duration, then scale it by the unit.",
};

// Ch09: Hail
const bufferedReplyChannel: ZenRule = {
  id: "buffered_reply_channel",
  principle: "a buffer of one for a reply nobody may read",
  isRelevant: (code) => /make\(\s*chan\b/.test(code),
  check: (code) => /make\(\s*chan\s+[\w[\]]+\s*,\s*[1-9]/.test(stripComments(code)),
  bonusXP: 10,
  jolt: "...the fog is lifting.\n\n`make(chan string, 1)`. room for exactly one reply. the team can answer and walk away even if nobody's listening anymore — no goroutine left stuck mid-send, forever. my advisor called it the abandon-proof mailbox.",
  suggestion: "try `make(chan string, 1)` instead of an unbuffered channel — a team whose reply nobody reads can still send and leave.",
};

const returnChannelNow: ZenRule = {
  id: "return_channel_now",
  principle: "return the channel, let the caller wait",
  isRelevant: (code) => /func\s+hail\s*\(/.test(code),
  check: (code) => {
    const body = bodyOf(code, "hail");
    if (!body || !/\bgo\s/.test(body)) return false;
    const rest = withoutGoroutines(body);
    return !/time\.Sleep/.test(rest) && !/(=|\(|return)\s*<-\s*\w+/.test(rest);
  },
  bonusXP: 5,
  jolt: "hail returns the channel before anyone has answered. the caller decides when to wait, and for how long. a function that returns a channel is a promise: the answer will be in here.",
  suggestion: "keep the sleep and the send inside `go func() { ... }()` and `return ch` at once — the caller does the waiting with `<-ch`.",
};

// Ch09: First contact
const selectFirstReady: ZenRule = {
  id: "select_first_ready",
  principle: "select — wait on many, take the first",
  isRelevant: (code) => /func\s+firstResponder\s*\(/.test(code),
  check: (code) => {
    const body = bodyOf(code, "firstResponder");
    return !!body && /\bselect\s*\{/.test(body) && receiveCases(body) >= 3;
  },
  bonusXP: 15,
  jolt: "...wait. i remember this.\n\none `select`, three cases, and whoever is ready first wins. no polling, no guessing which team to wait on. if two answer at the same instant, go picks one at random so no channel can starve the rest. my thesis protocol listened to its relays exactly like this.",
  suggestion: "use one `select` with a `case msg := <-ch:` per team instead of receiving from each in turn — it waits on all three at once.",
};

const blockingSelect: ZenRule = {
  id: "blocking_select",
  principle: "a select that's meant to wait has no default",
  isRelevant: (code) => /\bselect\s*\{/.test(bodyOf(code, "firstResponder") ?? ""),
  check: (code) => !/\bdefault\s*:/.test(bodyOf(code, "firstResponder") ?? ""),
  bonusXP: 5,
  jolt: "no default in firstResponder. this select is supposed to wait — the first voice is the whole point. a default would turn listening into glancing.",
  suggestion: "remove the `default:` case from firstResponder — without it, select waits for the first team instead of giving up at once.",
};

// Ch09: Timeout
const timeoutFromParam: ZenRule = {
  id: "timeout_from_param",
  principle: "the caller sets the deadline",
  isRelevant: (code) => /time\.After\(/.test(bodyOf(code, "awaitContact") ?? ""),
  check: (code) => {
    const sig = /func\s+awaitContact\s*\(([^)]*)\)/.exec(stripComments(code));
    const param = sig ? /(\w+)\s+int\s*$/.exec(sig[1].trim())?.[1] : undefined;
    const after = /time\.After\(([^\n]*)\)/.exec(bodyOf(code, "awaitContact") ?? "");
    return !!param && !!after && new RegExp(`\\b${param}\\b`).test(after[1]);
  },
  bonusXP: 10,
  jolt: "`time.After(time.Duration(timeoutMs) * time.Millisecond)`. the deadline comes from the caller, not from you. the same function can wait 200ms on a jammed line or 600ms on a real one. no decision baked into code that someone else should make.",
  suggestion: "use the parameter for the deadline: `time.After(time.Duration(timeoutMs) * time.Millisecond)` instead of a fixed duration.",
};

const defaultOnlyInSweep: ZenRule = {
  id: "default_only_in_sweep",
  principle: "default means don't wait — use it only where you mean it",
  isRelevant: (code) => /func\s+sweep\s*\(/.test(code),
  check: (code) => {
    const sweep = bodyOf(code, "sweep") ?? "";
    const wait = bodyOf(code, "awaitContact") ?? "";
    return /\bdefault\s*:/.test(sweep) && !/time\.(Sleep|After)/.test(sweep) && !/\bdefault\s*:/.test(wait);
  },
  bonusXP: 10,
  jolt: "default in sweep, and only in sweep. awaitContact waits until a deadline. sweep never waits at all. two different promises, and the code says which is which at a glance.",
  suggestion: "use `default:` only in sweep — `select { case msg := <-ch: return msg; default: return \"channel silent\" }` — and keep it out of awaitContact so that one actually waits.",
};

// ══════════════════════════════════════════════════════════════
//  Act IV — locks, atomics, time, JSON, HTTP, errors
// ══════════════════════════════════════════════════════════════

/** Body of a method `func (r T) name(...)`, comments stripped. */
function methodBodyOf(code: string, name: string): string | null {
  const src = stripComments(code);
  const m = new RegExp(`func\\s*\\([^)]*\\)\\s*${name}\\s*\\(`).exec(src);
  return m ? blockAfter(src, m.index + m[0].length) : null;
}

/** Body of a func or method by name. */
function anyBodyOf(code: string, name: string): string | null {
  return bodyOf(code, name) ?? methodBodyOf(code, name);
}

/** Struct types with a mutex field: name, field block. */
function lockedStructs(code: string): Array<{ name: string; body: string }> {
  const src = stripComments(code);
  const out: Array<{ name: string; body: string }> = [];
  const re = /\btype\s+(\w+)\s+struct\s*\{/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    const body = blockAfter(src, m.index);
    if (body !== null && /sync\.(RW)?Mutex/.test(body)) out.push({ name: m[1], body });
  }
  return out;
}

/** Methods declared on `type` — whether the receiver is a pointer, and each body. */
function methodsOn(code: string, type: string): Array<{ pointer: boolean; body: string }> {
  const src = stripComments(code);
  const out: Array<{ pointer: boolean; body: string }> = [];
  const re = new RegExp(`func\\s*\\(\\s*\\w*\\s*(\\*?)\\s*${type}\\s*\\)\\s*\\w+\\s*\\(`, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) out.push({ pointer: m[1] === "*", body: blockAfter(src, m.index + m[0].length) ?? "" });
  return out;
}

/** Fields of a struct body other than the lock (`entries` in `entries []string`). */
function guardedFields(structBody: string): string[] {
  return structBody
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !/sync\.(RW)?Mutex/.test(l))
    .flatMap((l) => {
      const m = /^(\w+(?:\s*,\s*\w+)*)\s+\S/.exec(l);
      return m ? m[1].split(/\s*,\s*/) : [];
    });
}

/** The statement after `pos`: the rest of the line after a `;`, else the next non-blank line. */
function statementAfter(src: string, pos: number): string {
  const lineEnd = src.indexOf("\n", pos);
  const restOfLine = src.slice(pos, lineEnd === -1 ? undefined : lineEnd);
  const semi = /^\s*;\s*(.+)$/.exec(restOfLine);
  if (semi) return semi[1].trim();
  if (lineEnd === -1) return "";
  return (src.slice(lineEnd + 1).split("\n").find((l) => l.trim() !== "") ?? "").trim();
}

/** The body of the first `for` loop in `body`. */
function firstLoopBody(body: string): string | null {
  const m = /\bfor\b/.exec(body);
  return m ? blockAfter(body, m.index) : null;
}

// Ch10: The lock
const deferUnlock: ZenRule = {
  id: "defer_unlock",
  principle: "Lock, then defer Unlock on the next line",
  isRelevant: (code) => /\.R?Lock\(\)/.test(stripComments(code)),
  check: (code) => {
    const src = stripComments(code);
    const re = /([\w.]+)\.(R?)Lock\(\)/g;
    let m: RegExpExecArray | null;
    let seen = 0;
    while ((m = re.exec(src))) {
      seen++;
      const next = statementAfter(src, m.index + m[0].length);
      const want = new RegExp(`^defer\\s+${m[1].replace(/\./g, "\\.")}\\.${m[2]}Unlock\\(\\)`);
      if (!want.test(next)) return false;
    }
    return seen > 0;
  },
  bonusXP: 10,
  jolt: "...wait. `defer s.mu.Unlock()`, right under the Lock.\n\nthe lock and its release sit side by side, so you can see they match without reading the rest. return early, add a branch next month, even panic — the lock still gets handed back. a forgotten Unlock doesn't crash anything. it just freezes every goroutine that comes after. my advisor: \"a lock you can't see released is a lock you'll leak.\"",
  suggestion: "use `defer s.mu.Unlock()` on the line straight after `s.mu.Lock()` instead of unlocking at the end — every return path hands the lock back.",
};

const pointerReceiverMutex: ZenRule = {
  id: "pointer_receiver_mutex",
  principle: "a struct with a lock takes pointer receivers",
  isRelevant: (code) => lockedStructs(code).some((s) => methodsOn(code, s.name).length > 0),
  check: (code) =>
    lockedStructs(code).every((s) => methodsOn(code, s.name).every((meth) => meth.pointer)),
  bonusXP: 10,
  jolt: "...the fog is lifting.\n\nevery method takes `*SensorLog`. a plain receiver gets a copy of the struct — a copy of the entries, and a copy of the lock. two locks guard nothing, and the record lands in a log nobody will ever read. `go vet` calls it out: passes lock by value. once a type holds a mutex, it lives behind a pointer.",
  suggestion: "use pointer receivers on every method of a struct that holds a mutex: `func (s *SensorLog) Record(...)` — a value receiver copies the lock and the data.",
};

const mutexAboveFields: ZenRule = {
  id: "mutex_above_fields",
  principle: "the lock sits above what it guards",
  isRelevant: (code) => lockedStructs(code).length > 0,
  check: (code) =>
    lockedStructs(code).every((s) => {
      const first = s.body.split("\n").map((l) => l.trim()).find((l) => l !== "");
      return !!first && /sync\.(RW)?Mutex/.test(first);
    }),
  bonusXP: 5,
  jolt: "`mu` first, then the fields it protects. go can't know what a mutex guards — that's a promise you write down by where you put it. anyone reading the struct sees the lock and knows everything under it is off-limits without it.",
  suggestion: "try moving `mu sync.Mutex` to the top of the struct, directly above the fields it guards — the layout is how readers know what the lock protects.",
};

// Ch10: Ten writers
const lockedMethodsOnly: ZenRule = {
  id: "locked_methods_only",
  principle: "touch guarded data only through the locked methods",
  isRelevant: (code) => /func\s+sweep\s*\(/.test(code) && lockedStructs(code).length > 0,
  check: (code) => {
    const sweep = bodyOf(code, "sweep") ?? "";
    if (!/\.Record\(/.test(sweep)) return false;
    let rest = stripComments(code);
    for (const s of lockedStructs(code)) {
      rest = rest.replace(s.body, "");
      for (const meth of methodsOn(code, s.name)) rest = rest.replace(meth.body, "");
    }
    const fields = lockedStructs(code).flatMap((s) => guardedFields(s.body));
    return fields.every((f) => !new RegExp(`\\.${f}\\b`).test(rest));
  },
  bonusXP: 10,
  jolt: "...wait. sweep never touches `entries`.\n\nevery write goes through Record, and Record holds the lock. the lock lives in one place and the rule enforces itself — there's no second door into the log to forget about. that's why the methods exist: the lock is the method's job, not the caller's.",
  suggestion: "call `log.Record(...)` from the goroutines instead of reaching into `log.entries` — only the locked methods should touch the guarded fields.",
};

// Ch10: Snapshot
const copyUnderLock: ZenRule = {
  id: "copy_under_lock",
  principle: "hand out a copy, made while you hold the lock",
  isRelevant: (code) => /\bSnapshot\s*\(/.test(code) && methodBodyOf(code, "Snapshot") !== null,
  check: (code) => {
    const body = methodBodyOf(code, "Snapshot") ?? "";
    const lock = body.search(/\.R?Lock\(\)/);
    const copied = body.search(/\bcopy\(|append\(\s*\[\]string\s*(\(nil\)|\{\})\s*,/);
    return lock !== -1 && copied > lock && !/return\s+\w+\.entries\b/.test(body);
  },
  bonusXP: 15,
  jolt: "...the fog is lifting.\n\na fresh slice, filled with `copy` while you hold the lock. reeves gets her own memory — ten goroutines can keep writing the log and her mirror never moves. hand out the live slice and the lock means nothing; the caller reads what you swore you'd guard. kira's encoder bug, the other way round.",
  suggestion: "use a fresh slice, filled while locked: `out := make([]string, len(s.entries))`, `copy(out, s.entries)`, `return out` — never return `s.entries` itself.",
};

const sortTheCopy: ZenRule = {
  id: "sort_the_copy",
  principle: "reading shouldn't rearrange the shared data",
  isRelevant: (code) => /sort\.(Strings|Slice)\(/.test(methodBodyOf(code, "Snapshot") ?? ""),
  check: (code) => {
    const body = methodBodyOf(code, "Snapshot") ?? "";
    const arg = /sort\.(?:Strings|Slice)\(\s*([^,)]+)/.exec(body)?.[1] ?? "";
    return arg !== "" && !/\.entries\b/.test(arg);
  },
  bonusXP: 10,
  jolt: "you sorted the copy, not the log. a read that quietly reorders shared data is a write in disguise — the next caller finds the log in an order they never asked for. ask for the data, get your own copy, do what you like with it.",
  suggestion: "call `sort.Strings(out)` on your copy instead of `sort.Strings(s.entries)` — reading the log shouldn't rearrange it for everyone else.",
};

// Ch10: Pulse count
const atomicCounter: ZenRule = {
  id: "atomic_counter",
  principle: "one number, one atomic",
  isRelevant: (code) => /func\s+pulse\s*\(/.test(code),
  check: (code) => {
    const body = bodyOf(code, "pulse") ?? "";
    return /atomic\.AddInt64\(/.test(body) && !/\*\w+\s*(\+\+|\+=)/.test(body) && !/\.Lock\(\)/.test(body);
  },
  bonusXP: 15,
  jolt: "...wait. `atomic.AddInt64`.\n\nread, add, write — one step the cpu won't split. no lock, nobody queues, nothing lost. the decision rule from my lab notebook: a single number gets an atomic, anything with more than one moving part gets a mutex.",
  suggestion: "use `atomic.AddInt64(total, 1)` instead of `*total++` or a mutex — a single counter is exactly what atomics are for.",
};

const atomicLoadPair: ZenRule = {
  id: "atomic_load_pair",
  principle: "atomic writes, atomic reads",
  isRelevant: (code) => /atomic\.AddInt64\(/.test(stripComments(code)),
  check: (code) => {
    // Scoped per function: a pointer param (`total *int64`) must never be
    // dereferenced; a local counter whose address is handed out
    // (`var total int64` + `&total`) must never be read plainly.
    const src = stripComments(code);
    const re = /\bfunc\s+(?:\([^)]*\)\s*)?\w+\s*\(([^)]*)\)[^{]*\{/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(src))) {
      const body = blockAfter(src, m.index + m[0].length - 1) ?? "";
      for (const p of m[1].matchAll(/(\w+)\s+\*int64\b/g)) {
        if (new RegExp(`\\*${p[1]}\\b`).test(body)) return false;
      }
      for (const v of body.matchAll(/\bvar\s+(\w+)\s+int64\b/g)) {
        const name = v[1];
        if (!new RegExp(`&${name}\\b`).test(body)) continue;
        const plain = body.replace(new RegExp(`&${name}\\b`, "g"), "").replace(new RegExp(`\\bvar\\s+${name}\\b`, "g"), "");
        if (new RegExp(`\\b${name}\\b`).test(plain)) return false;
      }
    }
    return true;
  },
  bonusXP: 5,
  jolt: "every touch of the counter goes through `atomic`. add with AddInt64, read with LoadInt64. a plain read next to atomic writes is still a race — the read can see half a story. all in, or it doesn't count.",
  suggestion: "read the counter with `atomic.LoadInt64(&total)` instead of `*total` or a plain `total` — mixing atomic writes with plain reads is still a race.",
};

// Ch10.2: Parse
const layoutConstant: ZenRule = {
  id: "layout_constant",
  principle: "name the reference layout once",
  isRelevant: (code) => /time\.Parse\(/.test(stripComments(code)),
  check: (code) => {
    const src = stripComments(code);
    const arg = /time\.Parse\(\s*([A-Za-z_][\w.]*)\s*,/.exec(src)?.[1];
    if (!arg) return false;
    if (arg.startsWith("time.")) return true;
    return new RegExp(`\\bconst\\s+${arg}\\b|\\bconst\\s*\\([^)]*\\b${arg}\\b`).test(src);
  },
  bonusXP: 10,
  jolt: "...fragments coming back.\n\n`const ghostLayout = \"2006-01-02 15:04:05\"`. go's reference moment, written once, with a name. the parser and the formatter can't drift apart, and the next person doesn't have to decode which digits mean what. the time package does it too — `time.DateTime` is this exact layout.",
  suggestion: "name the layout once: `const ghostLayout = \"2006-01-02 15:04:05\"` and call `time.Parse(ghostLayout, s)` — no magic string in the middle of the call.",
};

const returnParseError: ZenRule = {
  id: "return_parse_error",
  principle: "a parse can fail — hand the error back",
  isRelevant: (code) => /func\s+parseGhostTime\s*\(/.test(code),
  check: (code) => {
    const body = bodyOf(code, "parseGhostTime") ?? "";
    if (/\breturn\s+time\.Parse\(/.test(body)) return true;
    return /\w+\s*,\s*err\s*:?=\s*time\.Parse\(/.test(body) && /err\s*!=\s*nil/.test(body) && /return[^\n]*,\s*err\b/.test(body);
  },
  bonusXP: 10,
  jolt: "`if err != nil { return time.Time{}, err }`. the zero time and the reason, straight back to the caller. you didn't print it, didn't swallow it with `_`. errors are values — the function that can't decide what to do with one passes it to the function that can.",
  suggestion: "try checking the error from `time.Parse` and returning it: `if err != nil { return time.Time{}, err }` — don't drop it with `_`.",
};

// Ch10.2: Deadline
const durationHours: ZenRule = {
  id: "duration_hours",
  principle: "give a bare number its unit",
  isRelevant: (code) => /func\s+deadline\s*\(/.test(code),
  check: (code) => {
    const body = bodyOf(code, "deadline") ?? "";
    return /time\.Duration\(\s*\w+\s*\)\s*\*\s*time\.Hour|time\.Hour\s*\*\s*time\.Duration\(\s*\w+\s*\)/.test(body);
  },
  bonusXP: 10,
  jolt: "`time.Duration(hours) * time.Hour`. the int becomes a Duration, then gets its unit. no 3600, no counting seconds by hand — the expression reads exactly like what it means: this many hours.",
  suggestion: "use `breach.Add(time.Duration(hours) * time.Hour)` — convert the int, then scale by the unit, instead of counting seconds yourself.",
};

const durationMath: ZenRule = {
  id: "duration_math",
  principle: "let Duration do the arithmetic",
  isRelevant: (code) => /func\s+timeRemaining\s*\(/.test(code),
  check: (code) => {
    const body = bodyOf(code, "timeRemaining") ?? "";
    return /\.Sub\(/.test(body) && !/\.Unix(Nano|Milli)?\(\)/.test(body) && !/\b3600\b/.test(body);
  },
  bonusXP: 10,
  jolt: "...wait. `dead.Sub(now)`.\n\na time minus a time is a Duration, and a Duration already knows its hours and minutes. no unix seconds, no dividing by 3600 and hoping. the types do the bookkeeping so you can't add a second to an hour by accident.",
  suggestion: "subtract the times directly: `remaining := dead.Sub(now)` and read `remaining.Hours()` / `remaining.Minutes()` instead of converting to unix seconds.",
};

const expiredGuardFirst: ZenRule = {
  id: "expired_guard_first",
  principle: "handle the edge first, then the normal case",
  isRelevant: (code) => /func\s+timeRemaining\s*\(/.test(code) && /EXPIRED/.test(code),
  check: (code) => {
    const body = bodyOf(code, "timeRemaining") ?? "";
    const expired = body.indexOf("\"EXPIRED\"");
    const format = body.search(/fmt\.Sprintf\(/);
    return expired !== -1 && (format === -1 || expired < format) && /return\s+"EXPIRED"/.test(body);
  },
  bonusXP: 5,
  jolt: "the expired case returns first. everything after it can assume there's time left. the happy path runs down the left margin, no else needed — the shape effective go keeps asking for.",
  suggestion: "try checking expiry first: `if remaining <= 0 { return \"EXPIRED\" }` at the top, then format the time left with no else.",
};

// Ch10.2: Security log
const parseBaselineOnce: ZenRule = {
  id: "parse_baseline_once",
  principle: "work that doesn't change belongs outside the loop",
  isRelevant: (code) => /func\s+formatLog\s*\(/.test(code),
  check: (code) => {
    const body = bodyOf(code, "formatLog") ?? "";
    const loop = firstLoopBody(body);
    if (!loop) return false;
    return /\w+\s*\[\s*0\s*\]/.test(body.replace(loop, "")) && !/\w+\s*\[\s*0\s*\]/.test(loop);
  },
  bonusXP: 10,
  jolt: "you parsed `times[0]` once, before the loop. the baseline never moves, so it's worked out once and every line measures against the same instant. the loop only does what changes each time round.",
  suggestion: "try parsing the baseline once, above the loop: `first, _ := parseGhostTime(times[0])` — then each line is `t.Sub(first)`.",
};

const emptyLogGuard: ZenRule = {
  id: "empty_log_guard",
  principle: "guard the empty case up front",
  isRelevant: (code) => /func\s+formatLog\s*\(/.test(code),
  check: (code) => {
    const body = bodyOf(code, "formatLog") ?? "";
    const guard = body.search(/if\s+len\(\s*\w+\s*\)\s*==\s*0\s*\{\s*return\s+""/);
    const loop = body.search(/\bfor\b/);
    return guard !== -1 && (loop === -1 || guard < loop);
  },
  bonusXP: 5,
  jolt: "`if len(events) == 0 { return \"\" }` on the first line. no first time to measure from, so there's nothing to do — say so and leave. the rest of the function never has to wonder whether `times[0]` exists.",
  suggestion: "add `if len(events) == 0 { return \"\" }` as the first line of formatLog — then `times[0]` is always safe below it.",
};

// Ch11: Location
const jsonTagsOnFields: ZenRule = {
  id: "json_tags_on_fields",
  principle: "the tag is the contract",
  isRelevant: (code) => /type\s+Location\s+struct/.test(code),
  check: (code) => {
    const m = /type\s+Location\s+struct\s*/.exec(code);
    const body = m ? blockAfter(code, m.index) : null;
    if (!body) return false;
    const fields = body.split("\n").map((l) => l.trim()).filter((l) => /^\w+\s+\S/.test(l));
    return fields.length > 0 && fields.every((l) => /^[A-Z]\w*\s+[^`]+`json:"[a-z_]+"`/.test(l));
  },
  bonusXP: 10,
  jolt: "...fragments coming back.\n\n``Type string `json:\"type\"` ``. capital field so encoding/json can reach it, lowercase tag so it matches the wire. the tag is the contract with whoever sends the frame — rename the field tomorrow and the json still lands in the right place.",
  suggestion: "tag every field with its json key: ``Type string `json:\"type\"` `` and ``Address string `json:\"address\"` `` — and keep the field names capitalised so encoding/json can fill them.",
};

const unmarshalPointer: ZenRule = {
  id: "unmarshal_pointer",
  principle: "decode into a pointer",
  isRelevant: (code) => /json\.Unmarshal\(/.test(stripComments(code)),
  check: (code) => {
    const calls = [...stripComments(code).matchAll(/json\.Unmarshal\(\s*[^,]+,\s*([^)]+)\)/g)];
    return calls.length > 0 && calls.every((c) => c[1].trim().startsWith("&"));
  },
  bonusXP: 10,
  jolt: "`json.Unmarshal(data, &loc)`. the `&` hands over where the struct lives, so the decoder fills the real one. pass it plainly and the decoder gets a copy it can't hand back. `go vet` watches for that one.",
  suggestion: "use a pointer: `json.Unmarshal(data, &loc)` — without `&` the decoder can't fill your struct.",
};

const zeroValueOnError: ZenRule = {
  id: "zero_value_on_error",
  principle: "on error, return the zero value",
  isRelevant: (code) => /func\s+parseLocation\s*\(/.test(code) && /err\s*!=\s*nil/.test(bodyOf(code, "parseLocation") ?? ""),
  check: (code) => /return\s+Location\{\}\s*,\s*err\b/.test(bodyOf(code, "parseLocation") ?? ""),
  bonusXP: 5,
  jolt: "`return Location{}, err`. an empty location and the reason. a half-decoded frame never escapes looking like a real one — the caller can't mistake garbage for an address.",
  suggestion: "on failure return `Location{}, err` instead of the half-filled `loc` — nothing half-decoded should leave the function.",
};

// Ch11: Manifest
const namedNestedStructs: ZenRule = {
  id: "named_nested_structs",
  principle: "name every level of the tree",
  isRelevant: (code) => /type\s+Manifest\s+struct/.test(code),
  check: (code) => {
    const src = stripComments(code);
    const body = (name: string) => {
      const m = new RegExp(`type\\s+${name}\\s+struct\\s*`).exec(src);
      return m ? blockAfter(src, m.index) ?? "" : "";
    };
    return /\bContact\s+Contact\b/.test(body("Manifest")) && /\[\]Location\b/.test(body("Contact"));
  },
  bonusXP: 10,
  jolt: "Manifest holds a Contact, Contact holds `[]Location`. the go types are the same shape as the json, level for level, each with its own name. you can read the struct and know the frame without ever seeing one.",
  suggestion: "try giving each level its own named type: `type Contact struct { ... Locations []Location }` and `Contact Contact` inside Manifest — not an anonymous struct inline.",
};

const oneUnmarshal: ZenRule = {
  id: "one_unmarshal",
  principle: "one decode fills the whole tree",
  isRelevant: (code) => /func\s+parseManifest\s*\(/.test(code),
  check: (code) => {
    const body = bodyOf(code, "parseManifest") ?? "";
    return (body.match(/json\.Unmarshal\(/g) ?? []).length === 1 && !/\bfor\b/.test(body);
  },
  bonusXP: 5,
  jolt: "one `json.Unmarshal`, no loops. the decoder walks the nesting for you — objects into structs, arrays into slices. describe the shape, and the library does the walking.",
  suggestion: "use one `json.Unmarshal(data, &m)` to fill everything — no loop, no second decode for the locations.",
};

// Ch11: Fetch
const deferCloseAfterCheck: ZenRule = {
  id: "defer_close_after_check",
  principle: "defer Close right after the error check",
  isRelevant: (code) => /http\.Get\(/.test(stripComments(code)),
  check: (code) => {
    const src = stripComments(code);
    const get = /(\w+)\s*,\s*err\s*:?=\s*http\.Get\(/.exec(src);
    if (!get) return false;
    const after = src.slice(get.index);
    const check = /if\s+err\s*!=\s*nil\s*\{/.exec(after);
    if (!check) return false;
    const block = blockAfter(after, check.index);
    if (block === null) return false;
    const close = after.indexOf("{", check.index) + block.length + 2;
    const next = after.slice(close).split("\n").map((l) => l.trim()).find((l) => l !== "") ?? "";
    return new RegExp(`^defer\\s+${get[1]}\\.Body\\.Close\\(\\)`).test(next);
  },
  bonusXP: 15,
  jolt: "...wait. `defer resp.Body.Close()`, the line after the error check.\n\nnot before it — on an error there's no body, and closing nil crashes. not at the bottom — an early return would leave the connection hanging open. one line, in the one place where you know the body exists and nothing has returned yet. every go http client i ever reviewed got graded on that line.",
  suggestion: "try putting `defer resp.Body.Close()` on the line right after `if err != nil { ... }` — after the check (resp may be nil) and before any other return.",
};

const statusConstant: ZenRule = {
  id: "status_constant",
  principle: "check the status, by name",
  isRelevant: (code) => /http\.Get\(/.test(stripComments(code)),
  check: (code) => /StatusCode\s*(!=|==)\s*http\.Status\w+|http\.Status\w+\s*(!=|==)\s*\w+\.StatusCode/.test(stripComments(code)),
  bonusXP: 10,
  jolt: "`resp.StatusCode != http.StatusOK`. http.Get only fails when nobody answers. a relay that answers 503 answered — the error is yours to notice. and `http.StatusOK` says what you mean where `200` only says a number.",
  suggestion: "try checking the status yourself, by name: `if resp.StatusCode != http.StatusOK { return Manifest{}, fmt.Errorf(...) }` — a 503 is not an error to http.Get.",
};

const reuseParseManifest: ZenRule = {
  id: "reuse_parse_manifest",
  principle: "fetch fetches, parse parses",
  isRelevant: (code) => /func\s+fetchManifest\s*\(/.test(code),
  check: (code) => {
    const body = bodyOf(code, "fetchManifest") ?? "";
    return /\bparseManifest\(/.test(body) && !/json\.Unmarshal\(/.test(body);
  },
  bonusXP: 5,
  jolt: "fetchManifest hands the bytes to parseManifest. the network part and the decoding part stay separate, so you can test the parser without a relay and swap the relay without touching the parser.",
  suggestion: "end fetchManifest with `return parseManifest(body)` instead of decoding again — one function per job.",
};

// Ch11: Validate
const quoteInErrors: ZenRule = {
  id: "quote_in_errors",
  principle: "quote untrusted values in errors",
  isRelevant: (code) => /fmt\.Errorf\(/.test(bodyOf(code, "validateLocation") ?? ""),
  check: (code) => /fmt\.Errorf\(\s*"[^"]*%q/.test(bodyOf(code, "validateLocation") ?? ""),
  bonusXP: 10,
  jolt: "`%q`. the address prints in quotes, exactly as it crossed the wire — every space, every odd character visible. when the value came from someone hostile, the log shows precisely what they sent, not what it looked like.",
  suggestion: "use `%q` for the address in the error: `fmt.Errorf(\"address %q is outside safe districts - possible tamper\", loc.Address)` — it quotes the value exactly.",
};

const returnErrorNotPrint: ZenRule = {
  id: "return_error_not_print",
  principle: "return the error, let the caller decide",
  isRelevant: (code) => /func\s+validateLocation\s*\(/.test(code),
  check: (code) => {
    const body = bodyOf(code, "validateLocation") ?? "";
    return !/fmt\.Print|\blog\.|panic\(/.test(body) && /return\s+nil\b/.test(body);
  },
  bonusXP: 10,
  jolt: "...the fog is lifting.\n\nvalidateLocation never prints. it says nil or it says why, and the caller decides what that means — reject, retry, raise the alarm. errors are values. a check that prints its own verdict can't be reused by anyone who wants to do something else with it.",
  suggestion: "return the problem instead of printing it: `return fmt.Errorf(...)` for a bad address and `return nil` for a clean one — the caller decides what to do.",
};

const firstMatchReturns: ZenRule = {
  id: "first_match_returns",
  principle: "return on the first match",
  isRelevant: (code) => /\bfor\b/.test(bodyOf(code, "validateLocation") ?? ""),
  check: (code) => {
    const body = bodyOf(code, "validateLocation") ?? "";
    const loop = firstLoopBody(body);
    return !!loop && /return\s+nil\b/.test(loop) && !/:=\s*(false|true)\b|\bvar\s+\w+\s+bool\b/.test(body);
  },
  bonusXP: 5,
  jolt: "`return nil` the moment a district matches, and the error waits after the loop. no `found` flag to set and check later. the loop finishing is the answer — nothing matched.",
  suggestion: "try returning `nil` inside the loop on the first match, with the error after it — no `found := false` flag needed.",
};

// ── Registry ──

const STEP_ZEN_RULES: Record<string, ZenRule[]> = {
  "chapter-01:scaffold": [importForm, packageImportSep, importFuncSep],
  "chapter-01:location": [useNamedValues, usePrintfFormat, descriptiveNames],
  "chapter-02:scaffold": [importForm, packageImportSep, importFuncSep],
  "chapter-02:loop": [simpleIncrement],
  "chapter-02:classify": [switchOverIfElse, noUnnecessaryBreak, useConstantsForLabels],
  "chapter-03:scaffold": [importForm, packageImportSep, importFuncSep],
  "chapter-03:sumfunc": [shortVarInLoop, underscoreUnused, singlePurposeFunc],
  "chapter-03:validate": [directBoolReturn, reuseFunctions],
  "chapter-04:scaffold": [importForm, packageImportSep, importFuncSep],
  "chapter-04:guardmap": [mapCompositeLiteral, descriptiveMapName, trailingCommaInLiteral],
  "chapter-04:clearfloors": [rangeOverMap, boolMapSetPattern, sprintfForDynamicKeys],
  "chapter-04.2:scaffold": [importForm, packageImportSep, importFuncSep],
  "chapter-04.2:reverseword": [runeConversion, swapPattern, descriptiveFuncNames042],
  "chapter-04.2:encode": [fieldsOverSplit, joinOverConcat, compositionEncode],
  "chapter-04.2:relayheader": [errorCheckAtoi, strconvBoth, stringConcatHeader],
  "boss-01:scaffold": [importForm, packageImportSep, importFuncSep],
  "boss-01:predict": [sliceIndexing, deltaComputation, earlyReturn, namedVariables],
  "chapter-07:scaffold": [importForm, packageImportSep, importFuncSep],
  "chapter-07:scan": [deferScanLog, closureCounter],
  "chapter-07:recover": [recoverInDefer, recoverPerCall],
  "chapter-08:scaffold": [importForm, packageImportSep, importFuncSep],
  "chapter-08:goroutine": [goStatementLaunch, launcherReturnsNow],
  "chapter-08:fanout": [wgAddBeforeGo, deferWgDone, goroutineArgs, resultsByIndex],
  "chapter-08:window": [sleepInsideGoroutine, durationConversion, deferWgDone],
  "chapter-09:scaffold": [importForm, packageImportSep, importFuncSep],
  "chapter-09:hail": [bufferedReplyChannel, returnChannelNow],
  "chapter-09:first": [selectFirstReady, blockingSelect],
  "chapter-09:timeout": [timeoutFromParam, defaultOnlyInSweep],
  "chapter-10:scaffold": [importForm, packageImportSep, importFuncSep],
  "chapter-10:lock": [deferUnlock, pointerReceiverMutex, mutexAboveFields],
  "chapter-10:sweep": [lockedMethodsOnly, wgAddBeforeGo, deferWgDone],
  "chapter-10:snapshot": [copyUnderLock, sortTheCopy],
  "chapter-10:pulse": [atomicCounter, atomicLoadPair],
  "chapter-10.2:scaffold": [importForm, packageImportSep, importFuncSep],
  "chapter-10.2:parse": [layoutConstant, returnParseError],
  "chapter-10.2:deadline": [durationHours, durationMath, expiredGuardFirst],
  "chapter-10.2:log": [parseBaselineOnce, emptyLogGuard],
  "chapter-11:scaffold": [importForm, packageImportSep, importFuncSep],
  "chapter-11:location": [jsonTagsOnFields, unmarshalPointer, zeroValueOnError],
  "chapter-11:manifest": [namedNestedStructs, oneUnmarshal],
  "chapter-11:fetch": [deferCloseAfterCheck, statusConstant, reuseParseManifest],
  "chapter-11:validate": [quoteInErrors, returnErrorNotPrint, firstMatchReturns],
};

// Each language coaches its own idioms under the shared step ids.
const RULES_BY_LANGUAGE: Record<LanguageId, Record<string, ZenRule[]>> = {
  go: STEP_ZEN_RULES,
  javascript: JAVASCRIPT_ZEN_RULES,
  python: PYTHON_ZEN_RULES,
  rust: RUST_ZEN_RULES,
};

/** The zen rules a step checks, in the language being taught. */
export function getZenRules(stepId: string, language: LanguageId = "go"): ZenRule[] {
  return RULES_BY_LANGUAGE[language]?.[stepId] ?? [];
}

// ── Analysis ──

/**
 * Judge every rule of a step against the code. Heuristics decide by default;
 * a confident judge verdict (Jev) overrides them — the heuristics are shape
 * checks and can misread intent (e.g. a `break` that exits a loop, not a case).
 */
export function evaluateZenRules(
  stepId: string,
  code: string,
  language: LanguageId = "go",
  verdicts?: ZenVerdicts
): ZenRuleOutcome[] {
  return getZenRules(stepId, language).map((rule) => {
    const v = verdicts?.[rule.id];
    const relevant = judged(v?.relevant, () => !rule.isRelevant || rule.isRelevant(code));
    const passed = relevant && judged(v?.follows, () => rule.check(code));
    return { rule, relevant, passed };
  });
}

/**
 * Analyze code for zen patterns.
 * @param masteredIds — IDs of rules the player already mastered in previous rounds.
 *   Mastered rules are skipped: no XP, no jolt, no suggestion.
 */
export function analyzeZen(
  stepId: string,
  code: string,
  masteredIds?: Set<string>,
  language: LanguageId = "go",
  verdicts?: ZenVerdicts
): ZenResult {
  let bonusXP = 0;
  const jolts: string[] = [];
  const suggestions: string[] = [];

  for (const { rule, relevant, passed } of evaluateZenRules(stepId, code, language, verdicts)) {
    // Mastered rules (from previous rounds) are skipped: no XP, no jolt, no suggestion.
    if (masteredIds?.has(rule.id)) continue;
    // Skip rules that aren't relevant to the user's code
    if (!relevant) continue;

    if (passed) {
      bonusXP += rule.bonusXP;
      jolts.push(rule.jolt);
    } else {
      const msg = rule.getSuggestion ? rule.getSuggestion(code) : rule.suggestion;
      if (msg) suggestions.push(msg);
    }
  }

  return { bonusXP, jolts, suggestions };
}

export function buildZenMessage(result: ZenResult, missedXP?: number, languageName = "go"): string | null {
  if (result.jolts.length === 0 && result.suggestions.length === 0) return null;

  const parts: string[] = [];

  // Show all jolts — every good practice should be acknowledged
  for (const jolt of result.jolts) {
    parts.push(jolt);
  }

  // Pick one suggestion — keep improvement feedback focused
  if (result.suggestions.length > 0 && result.jolts.length === 0) {
    // Only suggestions — frame as memory trying to return
    parts.push("...something's trying to come back.\n\n" + result.suggestions[0]);
  } else if (result.suggestions.length > 0 && result.jolts.length > 0) {
    // Mix of good and improvement
    parts.push("one more thing... " + result.suggestions[0]);
  }

  if (result.bonusXP > 0) {
    parts.push(`[ZEN +${result.bonusXP} XP]`);
  }

  // Show missed XP to motivate idiomatic code
  if (missedXP && missedXP > 0) {
    parts.push(`next time you could earn +${missedXP} more XP with cleaner ${languageName}.`);
  }

  return parts.join("\n\n");
}

export function calculateMissedXP(
  stepId: string,
  result: ZenResult,
  code?: string,
  language: LanguageId = "go",
  verdicts?: ZenVerdicts
): number {
  const rules = getZenRules(stepId, language);
  if (rules.length === 0) return 0;
  const relevant = code
    ? evaluateZenRules(stepId, code, language, verdicts).filter((o) => o.relevant).map((o) => o.rule)
    : rules;
  const maxXP = relevant.reduce((sum, r) => sum + r.bonusXP, 0);
  return maxXP - result.bonusXP;
}

// ── Exports for testing ──

export const ZEN_RULES = STEP_ZEN_RULES;

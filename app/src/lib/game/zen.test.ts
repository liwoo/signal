import { describe, test, expect } from "vitest";
import { analyzeImports, analyzeZen, buildZenMessage, calculateMissedXP, evaluateZenRules, ZEN_RULES } from "./zen";
import { ZEN_EXAMPLES } from "@/data/zen-examples";
import { GO_ACT3_SOLUTIONS, GO_ACT3_WRONG } from "@/lib/lang/act3.go.fixtures";
import { GO_ACT4_SOLUTIONS, GO_ACT4_WRONG } from "@/lib/lang/act4.go.fixtures";

// ── Registry Tests ──

describe("zen rules registry", () => {
  test("has rules for all 12 steps", () => {
    const stepIds = [
      "chapter-01:scaffold",
      "chapter-01:location",
      "chapter-02:scaffold",
      "chapter-02:loop",
      "chapter-02:classify",
      "chapter-03:sumfunc",
      "chapter-03:validate",
      "chapter-04:scaffold",
      "chapter-04:guardmap",
      "chapter-04:clearfloors",
      "boss-01:scaffold",
      "boss-01:predict",
    ];
    for (const id of stepIds) {
      expect(ZEN_RULES[id]).toBeDefined();
      expect(ZEN_RULES[id].length).toBeGreaterThan(0);
    }
  });

  test("returns empty for unknown step", () => {
    const result = analyzeZen("unknown:step", "any code");
    expect(result.bonusXP).toBe(0);
    expect(result.jolts).toEqual([]);
    expect(result.suggestions).toEqual([]);
  });

  test("every rule has required fields", () => {
    for (const [stepId, rules] of Object.entries(ZEN_RULES)) {
      for (const rule of rules) {
        expect(rule.id, `${stepId}/${rule.id} missing id`).toBeTruthy();
        expect(rule.principle, `${stepId}/${rule.id} missing principle`).toBeTruthy();
        expect(rule.bonusXP, `${stepId}/${rule.id} bonusXP must be > 0`).toBeGreaterThan(0);
        expect(rule.jolt, `${stepId}/${rule.id} missing jolt`).toBeTruthy();
        expect(typeof rule.suggestion, `${stepId}/${rule.id} suggestion must be string`).toBe("string");
        expect(typeof rule.check, `${stepId}/${rule.id} check not function`).toBe("function");
      }
    }
  });

  test("max possible XP per step", () => {
    const maxXP: Record<string, number> = {
      "chapter-01:scaffold": 15,   // 10 + 3 + 2
      "chapter-01:location": 35,   // 10 + 15 + 10
      "chapter-02:scaffold": 15,   // 10 + 3 + 2
      "chapter-02:loop": 5,        // 5
      "chapter-02:classify": 35,   // 15 + 10 + 10
      "chapter-03:sumfunc": 25,    // 10 + 5 + 10
      "chapter-03:validate": 25,   // 15 + 10
      "chapter-04:scaffold": 15,   // 10 + 3 + 2
      "chapter-04:guardmap": 18,   // 10 + 5 + 3
      "chapter-04:clearfloors": 25, // 10 + 10 + 5
      "boss-01:scaffold": 15,      // 10 + 3 + 2
      "boss-01:predict": 25,       // 5 + 10 + 5 + 5
    };
    for (const [stepId, expected] of Object.entries(maxXP)) {
      const total = ZEN_RULES[stepId].reduce((sum, r) => sum + r.bonusXP, 0);
      expect(total, `${stepId} max XP`).toBe(expected);
    }
  });
});

// ── Chapter 01: Scaffold ──

describe("chapter-01:scaffold — zen detection", () => {
  const STEP = "chapter-01:scaffold";

  const entries: Array<{
    name: string;
    code: string;
    expectedXP: number;
    joltCount: number;
    suggestionCount: number;
  }> = [
    {
      name: "perfect: plain import + blank after package + blank after import",
      code: `package main

import "fmt"

func main() {
  fmt.Println("hello")
}`,
      expectedXP: 15,
      joltCount: 3,
      suggestionCount: 0,
    },
    {
      name: "plain import, no blank lines (crammed)",
      code: `package main
import "fmt"
func main() {
  fmt.Println("hello")
}`,
      expectedXP: 10,
      joltCount: 1,
      suggestionCount: 2,
    },
    {
      name: "parenthesized single import, with all blank lines",
      code: `package main

import (
  "fmt"
)

func main() {
  fmt.Println("hello")
}`,
      expectedXP: 5,
      joltCount: 2,
      suggestionCount: 1,
    },
    {
      name: "minimal: non-grouped, no blank lines",
      code: `package main
import (
  "fmt"
)
func main() {}`,
      expectedXP: 0,
      joltCount: 0,
      suggestionCount: 3,
    },
    {
      name: "grouped with multiple imports + clean structure",
      code: `package main

import (
  "fmt"
  "strings"
)

func main() {
  fmt.Println(strings.ToUpper("hello"))
}`,
      expectedXP: 15,
      joltCount: 3,
      suggestionCount: 0,
    },
    {
      name: "tab-indented plain import + clean structure",
      code: `package main

import "fmt"

func main() {
\tfmt.Println("hello")
}`,
      expectedXP: 15,
      joltCount: 3,
      suggestionCount: 0,
    },
    {
      name: "plain import + blank after package only (no blank after import)",
      code: `package main

import "fmt"
func main() {
  fmt.Println("hello")
}`,
      expectedXP: 13,
      joltCount: 2,
      suggestionCount: 1,
    },
    {
      name: "plain import + blank after import only (no blank after package)",
      code: `package main
import "fmt"

func main() {
  fmt.Println("hello")
}`,
      expectedXP: 12,
      joltCount: 2,
      suggestionCount: 1,
    },
    {
      name: "starter code comments then clean code",
      code: `// write a valid Go program skeleton
// every .go file needs three things:
// 1. package declaration
// 2. import statement (we need "fmt")
// 3. func main() { }
package main

import "fmt"

func main() {
  fmt.Println("hello")
}`,
      expectedXP: 15,
      joltCount: 3,
      suggestionCount: 0,
    },
    {
      name: "starter code comments, player skips blank after package",
      code: `// 3. func main() { }
package main
import "fmt"

func main() {
  fmt.Println("hello")
}`,
      expectedXP: 12,
      joltCount: 2,
      suggestionCount: 1,
    },
  ];

  for (const entry of entries) {
    test(entry.name, () => {
      const result = analyzeZen(STEP, entry.code);
      expect(result.bonusXP, "bonusXP").toBe(entry.expectedXP);
      expect(result.jolts.length, "jolt count").toBe(entry.joltCount);
      expect(result.suggestions.length, "suggestion count").toBe(entry.suggestionCount);
    });
  }

  test("suggestion for package sep is specific, not generic", () => {
    const code = `package main
import "fmt"

func main() {}`;
    const result = analyzeZen(STEP, code);
    // Should suggest blank after package, NOT "add blank lines between everything"
    const packageSugg = result.suggestions.find(s => s.includes("package"));
    expect(packageSugg).toBeTruthy();
    expect(packageSugg).toContain("blank line after");
  });

  test("suggestion for import sep is specific, not generic", () => {
    const code = `package main

import "fmt"
func main() {}`;
    const result = analyzeZen(STEP, code);
    const importSugg = result.suggestions.find(s => s.includes("import") && s.includes("func"));
    expect(importSugg).toBeTruthy();
  });
});

// ── Chapter 01: Location ──

describe("chapter-01:location — zen detection", () => {
  const STEP = "chapter-01:location";

  const entries: Array<{
    name: string;
    code: string;
    expectedXP: number;
    joltCount: number;
    suggestionCount: number;
  }> = [
    {
      name: "perfect: const + Printf + descriptive names",
      code: `package main

import "fmt"

func main() {
  const cell = "B-09"
  const sublevel = 3
  fmt.Printf("CELL %s - SUBLEVEL %d\\n", cell, sublevel)
}`,
      expectedXP: 35,
      joltCount: 3,
      suggestionCount: 0,
    },
    {
      name: "const + Println (no Printf) + descriptive names",
      code: `package main

import "fmt"

func main() {
  const cell = "B-09"
  const sublevel = "3"
  fmt.Println("CELL " + cell + " - SUBLEVEL " + sublevel)
}`,
      expectedXP: 20,
      joltCount: 2,
      suggestionCount: 1,
    },
    {
      name: "var with := + Printf + descriptive names",
      code: `package main

import "fmt"

func main() {
  cell := "B-09"
  level := 3
  fmt.Printf("CELL %s - SUBLEVEL %d\\n", cell, level)
}`,
      expectedXP: 35,  // := counts as named values
      joltCount: 3,
      suggestionCount: 0,
    },
    {
      name: "single-letter vars + Println concatenation",
      code: `package main

import "fmt"

func main() {
  x := "B-09"
  fmt.Println("CELL " + x + " - SUBLEVEL 3")
}`,
      expectedXP: 10,  // := with literal triggers use_named_values
      joltCount: 1,
      suggestionCount: 2,  // misses printf + descriptive_names
    },
    {
      name: "hard-coded string, no variables at all",
      code: `package main

import "fmt"

func main() {
  fmt.Println("CELL B-09 - SUBLEVEL 3")
}`,
      expectedXP: 0,
      joltCount: 0,
      // namedValues only — printf is irrelevant for a static string, and
      // descriptive_names never nudges a player who declared no variables
      suggestionCount: 1,
    },
    {
      name: "const + Printf with %v verb + descriptive name",
      code: `package main

import "fmt"

func main() {
  const cell = "B-09"
  const floor = 3
  fmt.Printf("CELL %v - SUBLEVEL %v\\n", cell, floor)
}`,
      expectedXP: 35,
      joltCount: 3,
      suggestionCount: 0,
    },
    {
      name: "const + Printf + 'location' in variable name",
      code: `package main

import "fmt"

func main() {
  const location = "B-09"
  const sub = 3
  fmt.Printf("CELL %s - SUBLEVEL %d\\n", location, sub)
}`,
      expectedXP: 35,
      joltCount: 3,
      suggestionCount: 0,
    },
    {
      name: "mixed: var for one, const for other",
      code: `package main

import "fmt"

func main() {
  const cell = "B-09"
  sublevel := 3
  fmt.Printf("CELL %s - SUBLEVEL %d\\n", cell, sublevel)
}`,
      expectedXP: 35,
      joltCount: 3,
      suggestionCount: 0,
    },
  ];

  for (const entry of entries) {
    test(entry.name, () => {
      const result = analyzeZen(STEP, entry.code);
      expect(result.bonusXP, "bonusXP").toBe(entry.expectedXP);
      expect(result.jolts.length, "jolt count").toBe(entry.joltCount);
      expect(result.suggestions.length, "suggestion count").toBe(entry.suggestionCount);
    });
  }
});

// ── Chapter 02: Scaffold ──

describe("chapter-02:scaffold — zen detection", () => {
  const STEP = "chapter-02:scaffold";

  test("detects plain import with blank lines", () => {
    const code = `package main

import "fmt"

func main() {
    fmt.Println("ready")
}`;
    const result = analyzeZen(STEP, code);
    expect(result.bonusXP).toBe(15);
    expect(result.jolts.length).toBe(3);
  });

  test("detects parenthesized single import with blank lines", () => {
    const code = `package main

import (
  "fmt"
)

func main() {
    fmt.Println("ready")
}`;
    const result = analyzeZen(STEP, code);
    expect(result.bonusXP).toBe(5); // pkg_sep(3) + import_sep(2), no grouped
    expect(result.jolts.length).toBe(2);
    expect(result.suggestions.length).toBe(1);
  });

  test("no zen on minimal code", () => {
    const code = `package main
import (
  "fmt"
)
func main() {
    fmt.Println("ready")
}`;
    const result = analyzeZen(STEP, code);
    expect(result.bonusXP).toBe(0);
    expect(result.suggestions.length).toBe(3);
  });
});

// ── Chapter 02: Loop ──

describe("chapter-02:loop — zen detection", () => {
  const STEP = "chapter-02:loop";

  const entries: Array<{
    name: string;
    code: string;
    expectedXP: number;
    joltCount: number;
    suggestionCount: number;
  }> = [
    {
      name: "idiomatic: i++",
      code: `package main

import "fmt"

func main() {
  for i := 1; i <= 10; i++ {
    fmt.Println(i)
  }
}`,
      expectedXP: 5,
      joltCount: 1,
      suggestionCount: 0,
    },
    {
      name: "non-idiomatic: i += 1",
      code: `package main

import "fmt"

func main() {
  for i := 1; i <= 10; i += 1 {
    fmt.Println(i)
  }
}`,
      expectedXP: 0,
      joltCount: 0,
      suggestionCount: 1,
    },
    {
      name: "non-idiomatic: i = i + 1",
      code: `package main

import "fmt"

func main() {
  for i := 1; i <= 10; i = i + 1 {
    fmt.Println(i)
  }
}`,
      expectedXP: 0,
      joltCount: 0,
      suggestionCount: 1,
    },
    {
      name: "while-style loop with i++",
      code: `package main

import "fmt"

func main() {
  i := 1
  for i <= 10 {
    fmt.Println(i)
    i++
  }
}`,
      expectedXP: 5,
      joltCount: 1,
      suggestionCount: 0,
    },
    {
      name: "while-style loop without i++",
      code: `package main

import "fmt"

func main() {
  i := 1
  for i <= 10 {
    fmt.Println(i)
    i += 1
  }
}`,
      expectedXP: 0,
      joltCount: 0,
      suggestionCount: 1,
    },
  ];

  for (const entry of entries) {
    test(entry.name, () => {
      const result = analyzeZen(STEP, entry.code);
      expect(result.bonusXP, "bonusXP").toBe(entry.expectedXP);
      expect(result.jolts.length, "jolt count").toBe(entry.joltCount);
      expect(result.suggestions.length, "suggestion count").toBe(entry.suggestionCount);
    });
  }
});

// ── Chapter 02: Classify ──

describe("chapter-02:classify — zen detection", () => {
  const STEP = "chapter-02:classify";

  const entries: Array<{
    name: string;
    code: string;
    expectedXP: number;
    joltCount: number;
    suggestionCount: number;
  }> = [
    {
      name: "perfect: switch without break",
      code: `for i := 1; i <= 10; i++ {
  switch {
  case i <= 3:
    fmt.Println(i, "DENY")
  case i <= 6:
    fmt.Println(i, "WARN")
  case i <= 9:
    fmt.Println(i, "GRANT")
  default:
    fmt.Println(i, "OVERRIDE")
  }
}`,
      expectedXP: 25,    // switchOverIfElse(15) + noUnnecessaryBreak(10), missing constants
      joltCount: 2,
      suggestionCount: 1, // constants suggestion
    },
    {
      name: "perfect: switch + constants",
      code: `const (
  deny     = "DENY"
  warn     = "WARN"
  grant    = "GRANT"
  override = "OVERRIDE"
)

for i := 1; i <= 10; i++ {
  switch {
  case i <= 3:
    fmt.Println(i, deny)
  case i <= 6:
    fmt.Println(i, warn)
  case i <= 9:
    fmt.Println(i, grant)
  default:
    fmt.Println(i, override)
  }
}`,
      expectedXP: 35,    // all three rules pass
      joltCount: 3,
      suggestionCount: 0,
    },
    {
      name: "switch WITH break (C-style habit)",
      code: `for i := 1; i <= 10; i++ {
  switch {
  case i <= 3:
    fmt.Println(i, "DENY")
    break
  case i <= 6:
    fmt.Println(i, "WARN")
    break
  case i <= 9:
    fmt.Println(i, "GRANT")
    break
  default:
    fmt.Println(i, "OVERRIDE")
    break
  }
}`,
      expectedXP: 15,    // switchOverIfElse only
      joltCount: 1,
      suggestionCount: 2, // noBreak + constants
    },
    {
      name: "switch on variable (switch i)",
      code: `for i := 1; i <= 10; i++ {
  switch {
  case i <= 3:
    fmt.Println(i, "DENY")
  case i <= 6:
    fmt.Println(i, "WARN")
  case i <= 9:
    fmt.Println(i, "GRANT")
  default:
    fmt.Println(i, "OVERRIDE")
  }
}`,
      expectedXP: 25,    // switchOverIfElse + noBreak
      joltCount: 2,
      suggestionCount: 1, // constants suggestion
    },
    {
      name: "if-else chain (no switch) — no switch suggestion",
      code: `for i := 1; i <= 10; i++ {
  if i <= 3 {
    fmt.Println(i, "DENY")
  } else if i <= 6 {
    fmt.Println(i, "WARN")
  } else if i <= 9 {
    fmt.Println(i, "GRANT")
  } else {
    fmt.Println(i, "OVERRIDE")
  }
}`,
      expectedXP: 0,
      joltCount: 0,
      suggestionCount: 1, // constants only (switch/noBreak both irrelevant without switch)
    },
    {
      name: "if-else with break keyword elsewhere (string matching edge)",
      code: `for i := 1; i <= 10; i++ {
  if i <= 3 {
    fmt.Println(i, "DENY")
  } else {
    // don't break here
    fmt.Println(i, "GRANT")
  }
}`,
      expectedXP: 0,
      joltCount: 0,
      suggestionCount: 1, // constants only (switch/noBreak both irrelevant without switch)
    },
    {
      name: "switch with one case having break, others not",
      code: `for i := 1; i <= 10; i++ {
  switch {
  case i <= 3:
    fmt.Println(i, "DENY")
    break
  case i <= 6:
    fmt.Println(i, "WARN")
  default:
    fmt.Println(i, "OVERRIDE")
  }
}`,
      expectedXP: 15,    // switchOverIfElse only
      joltCount: 1,
      suggestionCount: 2, // noBreak + constants
    },
  ];

  for (const entry of entries) {
    test(entry.name, () => {
      const result = analyzeZen(STEP, entry.code);
      expect(result.bonusXP, "bonusXP").toBe(entry.expectedXP);
      expect(result.jolts.length, "jolt count").toBe(entry.joltCount);
      expect(result.suggestions.length, "suggestion count").toBe(entry.suggestionCount);
    });
  }
});

// ── Chapter 03: Sum Function ──

describe("chapter-03:sumfunc — zen detection", () => {
  const STEP = "chapter-03:sumfunc";

  const entries: Array<{
    name: string;
    code: string;
    expectedXP: number;
    joltCount: number;
    suggestionCount: number;
  }> = [
    {
      name: "perfect: _, c := range, pure function",
      code: `func sumCodes(codes ...int) int {
  total := 0
  for _, c := range codes {
    total += c
  }
  return total
}`,
      expectedXP: 25,
      joltCount: 3,
      suggestionCount: 0,
    },
    {
      name: "range with _, v (single letter v)",
      code: `func sumCodes(codes ...int) int {
  total := 0
  for _, v := range codes {
    total += v
  }
  return total
}`,
      expectedXP: 25,
      joltCount: 3,
      suggestionCount: 0,
    },
    {
      name: "C-style loop, no range, pure function",
      code: `func sumCodes(codes ...int) int {
  total := 0
  for index := 0; index < len(codes); index++ {
    total += codes[index]
  }
  return total
}`,
      expectedXP: 10,
      joltCount: 1,
      suggestionCount: 0, // shortVar + underscore irrelevant (no range)
    },
    {
      name: "range with long variable names",
      code: `func sumCodes(codes ...int) int {
  total := 0
  for index, codeValue := range codes {
    _ = index
    total += codeValue
  }
  return total
}`,
      expectedXP: 10,
      joltCount: 1,
      suggestionCount: 2,
    },
    {
      name: "prints inside function (not single purpose)",
      code: `func sumCodes(codes ...int) int {
  total := 0
  for _, c := range codes {
    total += c
  }
  fmt.Println("Sum:", total)
  return total
}`,
      expectedXP: 15,
      joltCount: 2,
      suggestionCount: 1,
    },
    {
      name: "Printf inside function (not single purpose)",
      code: `func sumCodes(codes ...int) int {
  total := 0
  for _, c := range codes {
    total += c
    fmt.Printf("Running total: %d\\n", total)
  }
  return total
}`,
      expectedXP: 15,
      joltCount: 2,
      suggestionCount: 1,
    },
    {
      name: "worst case: C-style, prints, long names",
      code: `func sumCodes(codes ...int) int {
  total := 0
  for index := 0; index < len(codes); index++ {
    total += codes[index]
    fmt.Println(total)
  }
  return total
}`,
      expectedXP: 0,
      joltCount: 0,
      suggestionCount: 1, // only singlePurpose (shortVar + underscore irrelevant, no range)
    },
    {
      name: "range with _, but uses Println (2 of 3 rules)",
      code: `func sumCodes(codes ...int) int {
  total := 0
  for _, c := range codes {
    total += c
  }
  fmt.Println(total)
  return total
}`,
      expectedXP: 15,
      joltCount: 2,
      suggestionCount: 1,
    },
    {
      name: "range without underscore: i, c := range",
      code: `func sumCodes(codes ...int) int {
  total := 0
  for i, c := range codes {
    _ = i
    total += c
  }
  return total
}`,
      expectedXP: 20,
      joltCount: 2,
      suggestionCount: 1,
    },
  ];

  for (const entry of entries) {
    test(entry.name, () => {
      const result = analyzeZen(STEP, entry.code);
      expect(result.bonusXP, "bonusXP").toBe(entry.expectedXP);
      expect(result.jolts.length, "jolt count").toBe(entry.joltCount);
      expect(result.suggestions.length, "suggestion count").toBe(entry.suggestionCount);
    });
  }
});

// ── Chapter 03: Validate ──

describe("chapter-03:validate — zen detection", () => {
  const STEP = "chapter-03:validate";

  const entries: Array<{
    name: string;
    code: string;
    expectedXP: number;
    joltCount: number;
    suggestionCount: number;
  }> = [
    {
      name: "perfect: direct bool return + calls sumCodes",
      code: `func validateCode(codes ...int) (int, bool) {
  total := sumCodes(codes...)
  return total, total > 100
}`,
      expectedXP: 25,
      joltCount: 2,
      suggestionCount: 0,
    },
    {
      name: "calls sumCodes but uses if/else for bool",
      code: `func validateCode(codes ...int) (int, bool) {
  total := sumCodes(codes...)
  if total > 100 {
    return total, true
  }
  return total, false
}`,
      expectedXP: 10,
      joltCount: 1,
      suggestionCount: 1,
    },
    {
      name: "direct bool return but reimplements sum",
      code: `func validateCode(codes ...int) (int, bool) {
  total := 0
  for _, c := range codes {
    total += c
  }
  return total, total > 100
}`,
      expectedXP: 15,
      joltCount: 1,
      suggestionCount: 1,
    },
    {
      name: "worst: if/else + reimplements sum",
      code: `func validateCode(codes ...int) (int, bool) {
  total := 0
  for _, c := range codes {
    total += c
  }
  if total > 100 {
    return total, true
  }
  return total, false
}`,
      expectedXP: 0,
      joltCount: 0,
      suggestionCount: 2,
    },
    {
      name: "direct bool with >= comparison + sumCodes",
      code: `func validateCode(codes ...int) (int, bool) {
  total := sumCodes(codes...)
  return total, total >= 100
}`,
      expectedXP: 25,
      joltCount: 2,
      suggestionCount: 0,
    },
    {
      name: "direct bool with != comparison + sumCodes",
      code: `func validateCode(codes ...int) (int, bool) {
  total := sumCodes(codes...)
  return total, total != 0
}`,
      expectedXP: 25,
      joltCount: 2,
      suggestionCount: 0,
    },
    {
      name: "named return values with direct bool + sumCodes",
      code: `func validateCode(codes ...int) (total int, valid bool) {
  total = sumCodes(codes...)
  return total, total > 100
}`,
      expectedXP: 25,
      joltCount: 2,
      suggestionCount: 0,
    },
    {
      name: "passes codes... to sumCodes correctly",
      code: `func validateCode(codes ...int) (int, bool) {
  s := sumCodes(codes...)
  return s, s > 100
}`,
      expectedXP: 25,
      joltCount: 2,
      suggestionCount: 0,
    },
    {
      name: "inline sumCodes call in return — direct bool",
      code: `func validateCode(codes ...int) (int, bool) {
  return sumCodes(codes...), sumCodes(codes...) > 100
}`,
      expectedXP: 25,
      joltCount: 2,
      suggestionCount: 0,
    },
  ];

  for (const entry of entries) {
    test(entry.name, () => {
      const result = analyzeZen(STEP, entry.code);
      expect(result.bonusXP, "bonusXP").toBe(entry.expectedXP);
      expect(result.jolts.length, "jolt count").toBe(entry.joltCount);
      expect(result.suggestions.length, "suggestion count").toBe(entry.suggestionCount);
    });
  }
});

// ── Chapter 04: Scaffold ──

describe("chapter-04:scaffold — zen detection", () => {
  const STEP = "chapter-04:scaffold";

  test("detects plain import with blank lines", () => {
    const code = `package main

import "fmt"

func main() {
    fmt.Println("ready")
}`;
    const result = analyzeZen(STEP, code);
    expect(result.bonusXP).toBe(15);
    expect(result.jolts.length).toBe(3);
    expect(result.suggestions.length).toBe(0);
  });

  test("detects parenthesized single import with blank lines", () => {
    const code = `package main

import (
  "fmt"
)

func main() {
    fmt.Println("ready")
}`;
    const result = analyzeZen(STEP, code);
    expect(result.bonusXP).toBe(5);
    expect(result.jolts.length).toBe(2);
    expect(result.suggestions.length).toBe(1);
  });

  test("no zen on minimal code", () => {
    const code = `package main
import (
  "fmt"
)
func main() {
    fmt.Println("ready")
}`;
    const result = analyzeZen(STEP, code);
    expect(result.bonusXP).toBe(0);
    expect(result.suggestions.length).toBe(3);
  });
});

// ── Chapter 04: Guard Map ──

describe("chapter-04:guardmap — zen detection", () => {
  const STEP = "chapter-04:guardmap";

  const entries: Array<{
    name: string;
    code: string;
    expectedXP: number;
    joltCount: number;
    suggestionCount: number;
  }> = [
    {
      name: "perfect: direct return composite literal + descriptive func name + trailing comma",
      code: `package main
import "fmt"
func buildRoster() map[string]string {
  return map[string]string{
    "Chen":    "Floor 1",
    "Alvarez": "Floor 2",
    "Volkov":  "Floor 2",
    "Park":    "Floor 3",
    "Santos":  "Floor 1",
  }
}
func main() {
  fmt.Println(buildRoster()["Volkov"])
}`,
      expectedXP: 18,
      joltCount: 3,
      suggestionCount: 0,
    },
    {
      name: "piecemeal assignment in function, short variable name",
      code: `package main
import "fmt"
func buildRoster() map[string]string {
  m := map[string]string{}
  m["Chen"] = "Floor 1"
  m["Alvarez"] = "Floor 2"
  m["Volkov"] = "Floor 2"
  m["Park"] = "Floor 3"
  m["Santos"] = "Floor 1"
  return m
}
func main() {
  fmt.Println(buildRoster()["Volkov"])
}`,
      expectedXP: 5,
      joltCount: 1,
      suggestionCount: 2,
    },
    {
      name: "composite literal + variable with short name + trailing comma",
      code: `package main
import "fmt"
func buildRoster() map[string]string {
  m := map[string]string{
    "Chen":    "Floor 1",
    "Alvarez": "Floor 2",
    "Volkov":  "Floor 2",
    "Park":    "Floor 3",
    "Santos":  "Floor 1",
  }
  return m
}
func main() {
  fmt.Println(buildRoster()["Volkov"])
}`,
      expectedXP: 18,
      joltCount: 3,
      suggestionCount: 0,
    },
    {
      name: "composite literal + descriptive variable + NO trailing comma",
      code: `package main
import "fmt"
func buildRoster() map[string]string {
  guards := map[string]string{
    "Chen":    "Floor 1",
    "Alvarez": "Floor 2",
    "Volkov":  "Floor 2",
    "Park":    "Floor 3",
    "Santos":  "Floor 1"}
  return guards
}
func main() {
  fmt.Println(buildRoster()["Volkov"])
}`,
      expectedXP: 15,
      joltCount: 2,
      suggestionCount: 1,
    },
    {
      name: "direct return inline literal",
      code: `package main
import "fmt"
func buildRoster() map[string]string {
  return map[string]string{"Chen": "Floor 1", "Alvarez": "Floor 2", "Volkov": "Floor 2", "Park": "Floor 3", "Santos": "Floor 1"}
}
func main() {
  fmt.Println(buildRoster()["Volkov"])
}`,
      expectedXP: 15,
      joltCount: 2,
      suggestionCount: 1,
    },
    {
      name: "direct return with space before brace + trailing comma",
      code: `package main
import "fmt"
func buildRoster() map[string]string {
  return map[string]string {
    "Chen":    "Floor 1",
    "Alvarez": "Floor 2",
    "Volkov":  "Floor 2",
    "Park":    "Floor 3",
    "Santos":  "Floor 1",
  }
}
func main() {
  fmt.Println(buildRoster()["Volkov"])
}`,
      expectedXP: 18,
      joltCount: 3,
      suggestionCount: 0,
    },
  ];

  for (const entry of entries) {
    test(entry.name, () => {
      const result = analyzeZen(STEP, entry.code);
      expect(result.bonusXP, "bonusXP").toBe(entry.expectedXP);
      expect(result.jolts.length, "jolt count").toBe(entry.joltCount);
      expect(result.suggestions.length, "suggestion count").toBe(entry.suggestionCount);
    });
  }
});

// ── Chapter 04: Clear Floors ──

describe("chapter-04:clearfloors — zen detection", () => {
  const STEP = "chapter-04:clearfloors";

  const entries: Array<{
    name: string;
    code: string;
    expectedXP: number;
    joltCount: number;
    suggestionCount: number;
  }> = [
    {
      name: "perfect: range + bool map + Sprintf in findClearFloor",
      code: `package main
import "fmt"
func findClearFloor(guards map[string]string, maxFloor int) string {
  occupied := map[string]bool{}
  for _, floor := range guards {
    occupied[floor] = true
  }
  for i := 1; i <= maxFloor; i++ {
    name := fmt.Sprintf("Floor %d", i)
    if !occupied[name] {
      return name
    }
  }
  return ""
}
func main() {
  fmt.Println("ready")
}`,
      expectedXP: 25,
      joltCount: 3,
      suggestionCount: 0,
    },
    {
      name: "no range, no bool map, hardcoded floor checks",
      code: `package main
import "fmt"
func findClearFloor(guards map[string]string, maxFloor int) string {
  if guards["Chen"] != "Floor 4" {
    return "Floor 4"
  }
  return ""
}
func main() {
  fmt.Println("ready")
}`,
      expectedXP: 0,
      joltCount: 0,
      suggestionCount: 1,
    },
    {
      name: "range + slice instead of bool map + Sprintf",
      code: `package main
import "fmt"
func findClearFloor(guards map[string]string, maxFloor int) string {
  floors := []string{}
  for _, floor := range guards {
    floors = append(floors, floor)
  }
  for i := 1; i <= maxFloor; i++ {
    name := fmt.Sprintf("Floor %d", i)
    found := false
    for _, f := range floors {
      if f == name {
        found = true
      }
    }
    if !found {
      return name
    }
  }
  return ""
}
func main() {
  fmt.Println("ready")
}`,
      expectedXP: 15,
      joltCount: 2,
      suggestionCount: 1,
    },
    {
      name: "range + bool map but hardcoded floor strings (no Sprintf)",
      code: `package main
import "fmt"
func findClearFloor(guards map[string]string, maxFloor int) string {
  occupied := map[string]bool{}
  for _, floor := range guards {
    occupied[floor] = true
  }
  if !occupied["Floor 1"] {
    return "Floor 1"
  }
  if !occupied["Floor 2"] {
    return "Floor 2"
  }
  if !occupied["Floor 3"] {
    return "Floor 3"
  }
  if !occupied["Floor 4"] {
    return "Floor 4"
  }
  return ""
}
func main() {
  fmt.Println("ready")
}`,
      expectedXP: 20,
      joltCount: 2,
      suggestionCount: 1,
    },
  ];

  for (const entry of entries) {
    test(entry.name, () => {
      const result = analyzeZen(STEP, entry.code);
      expect(result.bonusXP, "bonusXP").toBe(entry.expectedXP);
      expect(result.jolts.length, "jolt count").toBe(entry.joltCount);
      expect(result.suggestions.length, "suggestion count").toBe(entry.suggestionCount);
    });
  }
});

// ── Boss 01: Scaffold ──

describe("boss-01:scaffold — zen detection", () => {
  const STEP = "boss-01:scaffold";

  test("detects plain import with blank lines", () => {
    const code = `package main

import "fmt"

func predictNext(codes []int) int {
    return 0
}

func main() {
    codes := []int{1, 2, 3}
    fmt.Println(predictNext(codes))
}`;
    const result = analyzeZen(STEP, code);
    expect(result.bonusXP).toBe(15); // import_form(10) + pkg_sep(3) + import_sep(2)
    expect(result.jolts.length).toBe(3);
    expect(result.suggestions.length).toBe(0);
  });

  test("detects parenthesized single import", () => {
    const code = `package main

import (
  "fmt"
)

func predictNext(codes []int) int {
    return 0
}

func main() {
    codes := []int{1, 2, 3}
    fmt.Println(predictNext(codes))
}`;
    const result = analyzeZen(STEP, code);
    // no plain import (0), but has blank lines (3 + 2)
    expect(result.bonusXP).toBe(5);
    expect(result.jolts.length).toBe(2);
    expect(result.suggestions.length).toBe(1);
  });

  test("no blank lines gives only suggestions", () => {
    const code = `package main
import (
  "fmt"
)
func predictNext(codes []int) int {
    return 0
}
func main() {
    codes := []int{1, 2, 3}
    fmt.Println(predictNext(codes))
}`;
    const result = analyzeZen(STEP, code);
    expect(result.bonusXP).toBe(0);
    expect(result.suggestions.length).toBe(3);
  });
});

// ── Boss 01: Predict ──

describe("boss-01:predict — zen detection", () => {
  const STEP = "boss-01:predict";

  const entries: Array<{
    name: string;
    code: string;
    expectedXP: number;
    joltCount: number;
    suggestionCount: number;
  }> = [
    {
      name: "perfect: len, delta subtraction, early return, named delta",
      code: `func predictNext(codes []int) int {
  if len(codes) < 2 {
    return 0
  }
  delta := codes[len(codes)-1] - codes[len(codes)-2]
  return codes[len(codes)-1] + delta
}`,
      expectedXP: 25,
      joltCount: 4,
      suggestionCount: 0,
    },
    {
      name: "starter code (empty function body) triggers no rules",
      code: `func predictNext(codes []int) int {
  // your code here
  return 0
}`,
      expectedXP: 0,
      joltCount: 0,
      suggestionCount: 4,
    },
    {
      name: "uses len but no delta, no guard, no named var",
      code: `func predictNext(codes []int) int {
  last := codes[len(codes)-1]
  return last + 1
}`,
      expectedXP: 10,  // sliceIndexing + namedVariables (last is 4 chars)
      joltCount: 2,
      suggestionCount: 2,
    },
    {
      name: "uses len + delta subtraction but no guard, short var name",
      code: `func predictNext(codes []int) int {
  d := codes[len(codes)-1] - codes[len(codes)-2]
  return codes[len(codes)-1] + d
}`,
      expectedXP: 15,
      joltCount: 2,
      suggestionCount: 2,
    },
    {
      name: "uses len + delta + named variable but no early return",
      code: `func predictNext(codes []int) int {
  delta := codes[len(codes)-1] - codes[len(codes)-2]
  return codes[len(codes)-1] + delta
}`,
      expectedXP: 20,
      joltCount: 3,
      suggestionCount: 1,
    },
    {
      name: "uses len + early return + named diff but no delta subtraction",
      code: `func predictNext(codes []int) int {
  if len(codes) < 2 {
    return 0
  }
  diff := codes[len(codes)-1] + 1
  return diff
}`,
      expectedXP: 15,
      joltCount: 3,
      suggestionCount: 1,
    },
    {
      name: "hardcoded index (no len), loop-based delta",
      code: `func predictNext(codes []int) int {
  d := codes[1] - codes[0]
  for i := 2; i < 5; i++ {
    d = codes[i] - codes[i-1]
  }
  return codes[4] + d
}`,
      expectedXP: 10,
      joltCount: 1,
      suggestionCount: 3,
    },
    {
      name: "full solution with for loop and diff variable",
      code: `func predictNext(codes []int) int {
  if len(codes) < 2 {
    return 0
  }
  diff := 0
  for i := 1; i < len(codes); i++ {
    diff = codes[i] - codes[i-1]
  }
  return codes[len(codes)-1] + diff
}`,
      expectedXP: 25,
      joltCount: 4,
      suggestionCount: 0,
    },
    {
      name: "uses difference as variable name",
      code: `func predictNext(codes []int) int {
  if len(codes) < 2 {
    return 0
  }
  difference := codes[len(codes)-1] - codes[len(codes)-2]
  return codes[len(codes)-1] + difference
}`,
      expectedXP: 25,
      joltCount: 4,
      suggestionCount: 0,
    },
  ];

  for (const entry of entries) {
    test(entry.name, () => {
      const result = analyzeZen(STEP, entry.code);
      expect(result.bonusXP, "bonusXP").toBe(entry.expectedXP);
      expect(result.jolts.length, "jolt count").toBe(entry.joltCount);
      expect(result.suggestions.length, "suggestion count").toBe(entry.suggestionCount);
    });
  }

  test("slice_indexing detects len( in various forms", () => {
    const withLen = `func predictNext(codes []int) int { return codes[len(codes)-1] }`;
    const withoutLen = `func predictNext(codes []int) int { return codes[4] }`;
    const r1 = analyzeZen(STEP, withLen);
    const r2 = analyzeZen(STEP, withoutLen);
    expect(r1.jolts.length).toBeGreaterThan(r2.jolts.length);
  });

  test("delta_computation requires codes[ subtraction pattern", () => {
    const withDelta = `func predictNext(codes []int) int { x := codes[1] - codes[0]; return x }`;
    const noDelta = `func predictNext(codes []int) int { x := 5 - 3; return x }`;
    const r1 = analyzeZen(STEP, withDelta);
    const r2 = analyzeZen(STEP, noDelta);
    // withDelta triggers delta_computation, noDelta does not
    expect(r1.bonusXP).toBeGreaterThan(r2.bonusXP);
  });

  test("early_return only triggers with guard in predictNext body", () => {
    // guard inside predictNext
    const guarded = `func predictNext(codes []int) int {
  if len(codes) < 2 {
    return 0
  }
  return codes[0]
}`;
    // guard in a different function (should not trigger)
    const otherFunc = `func otherFunc(codes []int) int {
  if len(codes) < 2 {
    return 0
  }
  return codes[0]
}

func predictNext(codes []int) int {
  return codes[0]
}`;
    const r1 = analyzeZen(STEP, guarded);
    const r2 = analyzeZen(STEP, otherFunc);
    // r1 should have early_return jolt, r2 should not (predictNext body has no guard)
    const earlyReturnXP = 5;
    expect(r1.bonusXP).toBeGreaterThanOrEqual(earlyReturnXP);
    // r2: predictNext has no guard, so early_return should be a suggestion
    expect(r2.suggestions.some((s) => s.includes("guard"))).toBe(true);
  });

  test("named_variables checks for := or = assignment", () => {
    const named = `func predictNext(codes []int) int {
  delta := codes[1] - codes[0]
  return codes[0] + delta
}`;
    const shortName = `func predictNext(codes []int) int {
  d := codes[1] - codes[0]
  return codes[0] + d
}`;
    const r1 = analyzeZen(STEP, named);
    const r2 = analyzeZen(STEP, shortName);
    expect(r1.bonusXP).toBeGreaterThan(r2.bonusXP);
  });
});

// ── Full Program Tests (realistic end-to-end submissions) ──

describe("full program submissions — realistic player code", () => {
  test("ch01 scaffold: beginner pastes from tutorial", () => {
    const code = `package main
import "fmt"
func main() { fmt.Println("hello") }`;
    const result = analyzeZen("chapter-01:scaffold", code);
    // the plain single import is already idiomatic; only the spacing is missed
    expect(result.bonusXP).toBe(10);
    expect(result.suggestions.length).toBe(2);
  });

  test("ch01 scaffold: experienced dev writes clean go", () => {
    const code = `package main

import "fmt"

func main() {
\tfmt.Println("hello")
}`;
    const result = analyzeZen("chapter-01:scaffold", code);
    expect(result.bonusXP).toBe(15);
    expect(result.suggestions.length).toBe(0);
  });

  test("ch01 scaffold: player writes a plain import but skips blank after package", () => {
    const code = `package main
import "fmt"

func main() {
  fmt.Println("hello")
}`;
    const result = analyzeZen("chapter-01:scaffold", code);
    // Should get credit for plain import + import/func sep
    expect(result.bonusXP).toBe(12); // 10 + 0 + 2
    expect(result.jolts.length).toBe(2);
    expect(result.suggestions.length).toBe(1);
    // Suggestion should be specific to package spacing
    expect(result.suggestions[0]).toContain("package");
  });

  test("ch01 scaffold: player writes a plain import but skips blank after import", () => {
    const code = `package main

import "fmt"
func main() {
  fmt.Println("hello")
}`;
    const result = analyzeZen("chapter-01:scaffold", code);
    // Should get credit for plain import + package sep
    expect(result.bonusXP).toBe(13); // 10 + 3 + 0
    expect(result.jolts.length).toBe(2);
    expect(result.suggestions.length).toBe(1);
    // Suggestion should be specific to import/func spacing
    expect(result.suggestions[0]).toContain("import");
  });

  test("ch01 location: player uses string interpolation via Sprintf", () => {
    const code = `package main

import "fmt"

func main() {
  const cell = "B-09"
  const sublevel = 3
  msg := fmt.Sprintf("CELL %s - SUBLEVEL %d", cell, sublevel)
  fmt.Println(msg)
}`;
    const result = analyzeZen("chapter-01:location", code);
    // has const + descriptive names, but Sprintf not Printf (no format verb in Printf call)
    expect(result.bonusXP).toBe(20);
  });

  test("ch02 classify: Python dev writes if-elif style", () => {
    const code = `for i := 1; i <= 10; i++ {
  if i <= 3 {
    fmt.Println(i, "DENY")
  } else if i <= 6 {
    fmt.Println(i, "WARN")
  } else if i <= 9 {
    fmt.Println(i, "GRANT")
  } else {
    fmt.Println(i, "OVERRIDE")
  }
}`;
    const result = analyzeZen("chapter-02:classify", code);
    expect(result.bonusXP).toBe(0);
    expect(result.suggestions.length).toBe(1); // constants only (switch not suggested for if-else users)
  });

  test("ch02 classify: Java dev writes switch with breaks", () => {
    const code = `for i := 1; i <= 10; i++ {
  switch {
  case i <= 3:
    fmt.Println(i, "DENY")
    break
  case i <= 6:
    fmt.Println(i, "WARN")
    break
  default:
    fmt.Println(i, "OVERRIDE")
  }
}`;
    const result = analyzeZen("chapter-02:classify", code);
    expect(result.bonusXP).toBe(15);
    expect(result.suggestions.length).toBe(2); // noBreak + constants
    expect(result.suggestions[0]).toContain("break");
  });

  test("ch03 sumfunc: player writes textbook idiomatic Go", () => {
    const code = `package main

import "fmt"

func sumCodes(codes ...int) int {
  total := 0
  for _, c := range codes {
    total += c
  }
  return total
}

func main() {
  sum := sumCodes(25, 30, 50, 10)
  fmt.Println("Sum:", sum)
}`;
    const result = analyzeZen("chapter-03:sumfunc", code);
    expect(result.bonusXP).toBe(25);
    expect(result.jolts.length).toBe(3);
  });

  test("ch03 validate: full program with both functions, max zen", () => {
    const code = `package main

import "fmt"

func sumCodes(codes ...int) int {
  total := 0
  for _, c := range codes {
    total += c
  }
  return total
}

func validateCode(codes ...int) (int, bool) {
  total := sumCodes(codes...)
  return total, total > 100
}

func main() {
  sum := sumCodes(25, 30, 50, 10)
  fmt.Println("Sum:", sum)
  total, valid := validateCode(25, 30, 50, 10)
  fmt.Printf("Result: %d, Valid: %v\\n", total, valid)
}`;
    const result = analyzeZen("chapter-03:validate", code);
    expect(result.bonusXP).toBe(25);
    expect(result.jolts.length).toBe(2);
    expect(result.suggestions.length).toBe(0);
  });

  test("ch03 validate: full program, non-idiomatic validate", () => {
    const code = `package main

import "fmt"

func sumCodes(codes ...int) int {
  total := 0
  for _, c := range codes {
    total += c
  }
  return total
}

func validateCode(codes ...int) (int, bool) {
  total := 0
  for _, c := range codes {
    total += c
  }
  if total > 100 {
    return total, true
  }
  return total, false
}

func main() {
  sum := sumCodes(25, 30, 50, 10)
  fmt.Println("Sum:", sum)
  total, valid := validateCode(25, 30, 50, 10)
  fmt.Println(total, valid)
}`;
    const result = analyzeZen("chapter-03:validate", code);
    expect(result.bonusXP).toBe(0);
    expect(result.suggestions.length).toBe(2);
  });
});

// ── XP Accumulation Across Steps ──

describe("cumulative zen XP across a full chapter", () => {
  test("chapter 1: perfect code on both steps", () => {
    const scaffoldCode = `package main

import "fmt"

func main() {
}`;
    const locationCode = `package main

import "fmt"

func main() {
  const cell = "B-09"
  const sublevel = 3
  fmt.Printf("CELL %s - SUBLEVEL %d\\n", cell, sublevel)
}`;
    const r1 = analyzeZen("chapter-01:scaffold", scaffoldCode);
    const r2 = analyzeZen("chapter-01:location", locationCode);
    const total = r1.bonusXP + r2.bonusXP;
    expect(total).toBe(50); // 15 + 35
  });

  test("chapter 1: minimal code on both steps", () => {
    const scaffoldCode = `package main
import "fmt"
func main() {}`;
    const locationCode = `package main
import "fmt"
func main() {
  fmt.Println("CELL B-09 - SUBLEVEL 3")
}`;
    const r1 = analyzeZen("chapter-01:scaffold", scaffoldCode);
    const r2 = analyzeZen("chapter-01:location", locationCode);
    const total = r1.bonusXP + r2.bonusXP;
    expect(total).toBe(10); // only import_form — a plain single import is already idiomatic
  });

  test("chapter 2: perfect code on both steps", () => {
    const loopCode = `for i := 1; i <= 10; i++ {
  fmt.Println(i)
}`;
    const classifyCode = `for i := 1; i <= 10; i++ {
  switch {
  case i <= 3:
    fmt.Println(i, "DENY")
  case i <= 6:
    fmt.Println(i, "WARN")
  case i <= 9:
    fmt.Println(i, "GRANT")
  default:
    fmt.Println(i, "OVERRIDE")
  }
}`;
    const r1 = analyzeZen("chapter-02:loop", loopCode);
    const r2 = analyzeZen("chapter-02:classify", classifyCode);
    const total = r1.bonusXP + r2.bonusXP;
    expect(total).toBe(30); // 5 + 25 (constants rule not met since no consts)
  });

  test("chapter 3: perfect code on both steps", () => {
    const sumCode = `func sumCodes(codes ...int) int {
  total := 0
  for _, c := range codes {
    total += c
  }
  return total
}`;
    const validateCode = `func validateCode(codes ...int) (int, bool) {
  total := sumCodes(codes...)
  return total, total > 100
}`;
    const r1 = analyzeZen("chapter-03:sumfunc", sumCode);
    const r2 = analyzeZen("chapter-03:validate", validateCode);
    const total = r1.bonusXP + r2.bonusXP;
    expect(total).toBe(50); // 25 + 25
  });

  test("all chapters + bosses perfect = 208 total zen XP", () => {
    const maxPerStep: Record<string, number> = {
      "chapter-01:scaffold": 15,
      "chapter-01:location": 35,
      "chapter-02:loop": 5,
      "chapter-02:classify": 35,
      "chapter-03:sumfunc": 25,
      "chapter-03:validate": 25,
      "chapter-04:guardmap": 18,
      "chapter-04:clearfloors": 25,
      "boss-01:predict": 25,
    };
    const grandTotal = Object.values(maxPerStep).reduce((a, b) => a + b, 0);
    expect(grandTotal).toBe(208);
  });
});

// ── buildZenMessage Tests ──

describe("buildZenMessage", () => {
  test("returns null for empty result", () => {
    expect(buildZenMessage({ bonusXP: 0, jolts: [], suggestions: [] })).toBeNull();
  });

  test("includes XP label when bonus > 0", () => {
    const msg = buildZenMessage({
      bonusXP: 15,
      jolts: ["some jolt"],
      suggestions: [],
    });
    expect(msg).toContain("[ZEN +15 XP]");
  });

  test("includes ALL jolts, not just the first", () => {
    const msg = buildZenMessage({
      bonusXP: 20,
      jolts: ["first jolt about imports", "second jolt about structure"],
      suggestions: [],
    });
    expect(msg).toContain("first jolt about imports");
    expect(msg).toContain("second jolt about structure");
  });

  test("includes three jolts when all rules pass", () => {
    const msg = buildZenMessage({
      bonusXP: 15,
      jolts: ["jolt one", "jolt two", "jolt three"],
      suggestions: [],
    });
    expect(msg).toContain("jolt one");
    expect(msg).toContain("jolt two");
    expect(msg).toContain("jolt three");
  });

  test("frames suggestion as memory trying to return when no jolts", () => {
    const msg = buildZenMessage({
      bonusXP: 0,
      jolts: [],
      suggestions: ["try this instead"],
    });
    expect(msg).toContain("something's trying to come back");
    expect(msg).toContain("try this instead");
    expect(msg).not.toContain("[ZEN");
  });

  test("adds suggestion as 'one more thing' when jolts exist", () => {
    const msg = buildZenMessage({
      bonusXP: 10,
      jolts: ["nice work on the switch"],
      suggestions: ["but remove the breaks"],
    });
    expect(msg).toContain("nice work on the switch");
    expect(msg).toContain("one more thing");
    expect(msg).toContain("but remove the breaks");
    expect(msg).toContain("[ZEN +10 XP]");
  });

  test("no XP label when bonus is 0 but suggestions exist", () => {
    const msg = buildZenMessage({
      bonusXP: 0,
      jolts: [],
      suggestions: ["use switch"],
    });
    expect(msg).not.toContain("[ZEN");
  });

  test("only one suggestion even when multiple exist", () => {
    const msg = buildZenMessage({
      bonusXP: 0,
      jolts: [],
      suggestions: ["first suggestion", "second suggestion", "third suggestion"],
    });
    expect(msg).toContain("first suggestion");
    expect(msg).not.toContain("second suggestion");
    expect(msg).not.toContain("third suggestion");
  });

  test("includes missedXP when provided", () => {
    const msg = buildZenMessage(
      { bonusXP: 10, jolts: ["nice"], suggestions: [] },
      5
    );
    expect(msg).toContain("+5 more XP");
  });

  test("excludes missedXP when 0", () => {
    const msg = buildZenMessage(
      { bonusXP: 15, jolts: ["nice"], suggestions: [] },
      0
    );
    expect(msg).not.toContain("more XP");
  });
});

// ── calculateMissedXP Tests ──

describe("calculateMissedXP", () => {
  test("returns 0 when all rules pass", () => {
    const code = `package main

import "fmt"

func main() {
  fmt.Println("hello")
}`;
    const result = analyzeZen("chapter-01:scaffold", code);
    expect(calculateMissedXP("chapter-01:scaffold", result)).toBe(0);
  });

  test("returns max XP when no rules pass", () => {
    // a single import wrapped in parentheses, no spacing — misses all three
    const result = analyzeZen("chapter-01:scaffold", "package main\nimport (\"fmt\")\nfunc main() {}");
    expect(calculateMissedXP("chapter-01:scaffold", result)).toBe(15);
  });

  test("returns difference for partial pass", () => {
    const code = `package main
import "fmt"

func main() {}`;
    const result = analyzeZen("chapter-01:scaffold", code);
    // plain import (10) + import sep (2) = 12, missed package sep (3)
    expect(calculateMissedXP("chapter-01:scaffold", result)).toBe(3);
  });

  test("returns 0 for unknown step", () => {
    const result = analyzeZen("unknown:step", "any");
    expect(calculateMissedXP("unknown:step", result)).toBe(0);
  });
});

// ── Edge Cases ──

describe("edge cases", () => {
  test("empty code string", () => {
    const result = analyzeZen("chapter-01:scaffold", "");
    expect(result.bonusXP).toBe(0);
    expect(result.suggestions.length).toBe(3);
  });

  test("code with only comments", () => {
    const result = analyzeZen("chapter-01:scaffold", "// just a comment\n// another one");
    expect(result.bonusXP).toBe(0);
  });

  test("code with extra whitespace everywhere", () => {
    const code = `package main

import "fmt"

func main() {


  fmt.Println("hello")


}`;
    const result = analyzeZen("chapter-01:scaffold", code);
    // plain import + both seps still pass with extra whitespace
    expect(result.bonusXP).toBe(15);
  });

  test("code with windows line endings", () => {
    const code = "package main\r\n\r\nimport (\r\n  \"fmt\"\r\n)\r\n\r\nfunc main() {\r\n}";
    const result = analyzeZen("chapter-01:scaffold", code);
    // grouped import should still be detected
    expect(result.jolts.length).toBeGreaterThanOrEqual(1);
  });

  test("validateCode without closing brace on own line", () => {
    // Structural extraction handles inline braces correctly
    const code = `func validateCode(codes ...int) (int, bool) { total := sumCodes(codes...); return total, total > 100 }`;
    const result = analyzeZen("chapter-03:validate", code);
    // brace-depth extraction works for inline form — both rules pass
    expect(result.bonusXP).toBe(25);
  });

  test("sumCodes regex doesn't match different function names", () => {
    const code = `func addNumbers(nums ...int) int {
  total := 0
  for _, n := range nums {
    total += n
  }
  return total
}`;
    const result = analyzeZen("chapter-03:sumfunc", code);
    // short_var_loop and underscore_unused pass, but single_purpose checks sumCodes specifically
    expect(result.bonusXP).toBe(15); // 10 + 5, not 25 (single_purpose fails)
  });

  test("a single import wrapped in parentheses is not the idiomatic form", () => {
    const code = `package main

import ("fmt")

func main() {}`;
    const result = analyzeZen("chapter-01:scaffold", code);
    // import_form fails (gofmt writes one import as `import "fmt"`); only the
    // blank line after package is credited
    expect(result.bonusXP).toBe(3);
    expect(result.suggestions.some((s) => s.includes('import "fmt"'))).toBe(true);
  });
});

// ── Import form (gofmt idiom) ──

describe("import_form — one import plain, several grouped", () => {
  const passes = (code: string) =>
    analyzeZen("chapter-04:scaffold", code).jolts.some((j) => j.includes("gofmt writes it"));

  test("one plain import passes", () => {
    expect(passes(`package main\n\nimport "fmt"\n\nfunc main() {}`)).toBe(true);
  });

  test("one import in parentheses fails, with a suggestion to drop them", () => {
    const code = `package main\n\nimport (\n\t"fmt"\n)\n\nfunc main() {}`;
    expect(passes(code)).toBe(false);
    const suggestion = analyzeZen("chapter-01:scaffold", code).suggestions.join("\n");
    expect(suggestion).toContain("no parentheses");
  });

  test("several imports in one factored block pass", () => {
    expect(passes(`package main\n\nimport (\n\t"fmt"\n\t"strings"\n\t"strconv"\n)\n\nfunc main() {}`)).toBe(true);
  });

  test("several single-line imports fail, with a suggestion to group them", () => {
    const code = `package main\n\nimport "fmt"\nimport "strings"\n\nfunc main() {}`;
    expect(passes(code)).toBe(false);
    expect(analyzeZen("chapter-04:scaffold", code).suggestions.join("\n")).toContain("group them in one block");
  });

  test("analyzeImports reads both forms", () => {
    expect(analyzeImports(`import (\n  "fmt"\n  "terminal/cellblock"\n)`)).toEqual({
      paths: ["fmt", "terminal/cellblock"],
      factoredBlocks: 1,
      singleLines: 0,
    });
    expect(analyzeImports(`import "fmt"`)).toEqual({ paths: ["fmt"], factoredBlocks: 0, singleLines: 1 });
  });

  test("no ch1 zen tip ever recommends parentheses around a single import", () => {
    for (const rule of [...ZEN_RULES["chapter-01:scaffold"], ...ZEN_RULES["chapter-01:location"]]) {
      expect(rule.suggestion).not.toMatch(/even for one|import \( \\?"fmt\\?" \)/);
      expect(rule.jolt).not.toMatch(/even (for|with) one/);
    }
  });
});

// ── Jolt/Suggestion Content Quality ──

describe("jolt and suggestion content", () => {
  test("jolts affirm what the player did (not suggest)", () => {
    for (const [stepId, rules] of Object.entries(ZEN_RULES)) {
      for (const rule of rules) {
        // Jolts should contain affirmative language
        const lower = rule.jolt.toLowerCase();
        const hasAffirmation =
          lower.includes("you ") ||
          lower.includes("good") ||
          lower.includes("that's") ||
          lower.includes("the ") ||
          lower.includes("...") ||
          lower.includes("no ");
        expect(hasAffirmation, `${stepId}/${rule.id} jolt should affirm, got: "${rule.jolt.substring(0, 50)}..."`).toBe(true);
      }
    }
  });

  test("suggestions contain actionable advice (not vague)", () => {
    for (const [stepId, rules] of Object.entries(ZEN_RULES)) {
      for (const rule of rules) {
        if (!rule.suggestion) continue; // jolt-only rules have no suggestion
        const lower = rule.suggestion.toLowerCase();
        const hasAction =
          lower.includes("try") ||
          lower.includes("use") ||
          lower.includes("add") ||
          lower.includes("remove") ||
          lower.includes("call") ||
          lower.includes("keep") ||
          lower.includes("but") ||
          lower.includes("instead");
        expect(hasAction, `${stepId}/${rule.id} suggestion should be actionable, got: "${rule.suggestion.substring(0, 50)}..."`).toBe(true);
      }
    }
  });

  test("suggestions contain code examples", () => {
    for (const [stepId, rules] of Object.entries(ZEN_RULES)) {
      for (const rule of rules) {
        if (!rule.suggestion) continue; // jolt-only rules have no suggestion
        const hasCode = rule.suggestion.includes("`");
        expect(hasCode, `${stepId}/${rule.id} suggestion should include code example`).toBe(true);
      }
    }
  });
});

// ── Mastery Filtering ──

describe("mastery filtering — skip already-mastered rules", () => {
  test("mastered rules are skipped entirely", () => {
    const code = `package main

import "fmt"

func main() {
  fmt.Println("hello")
}`;
    // Without mastery: all 3 rules checked
    const r1 = analyzeZen("chapter-01:scaffold", code);
    expect(r1.bonusXP).toBe(15);
    expect(r1.jolts.length).toBe(3);

    // With all mastered: no XP, no jolts, no suggestions
    const mastered = new Set(["import_form", "package_import_sep", "import_func_sep"]);
    const r2 = analyzeZen("chapter-01:scaffold", code, mastered);
    expect(r2.bonusXP).toBe(0);
    expect(r2.jolts.length).toBe(0);
    expect(r2.suggestions.length).toBe(0);
  });

  test("partially mastered: only new rules yield XP", () => {
    const code = `package main

import "fmt"

func main() {
  fmt.Println("hello")
}`;
    const mastered = new Set(["import_form"]);
    const result = analyzeZen("chapter-01:scaffold", code, mastered);
    // packageImportSep(3) + importFuncSep(2) = 5, import_form(10) skipped
    expect(result.bonusXP).toBe(5);
    expect(result.jolts.length).toBe(2);
  });

  test("mastered rule that player now fails: no suggestion shown", () => {
    // Player mastered import_form before, but now writes parenthesized single import
    const code = `package main
import (
  "fmt"
)
func main() {}`;
    const mastered = new Set(["import_form"]);
    const result = analyzeZen("chapter-01:scaffold", code, mastered);
    // import_form is mastered → skipped (no suggestion even though it fails now)
    // packageImportSep and importFuncSep both fail → 2 suggestions
    expect(result.suggestions.length).toBe(2);
    expect(result.bonusXP).toBe(0);
  });

  test("cross-chapter mastery: ch01 import_form mastered, ch02 scaffold reuses it", () => {
    const code = `package main

import "fmt"

func main() {
  fmt.Println("ready")
}`;
    // ch02:scaffold has same rules as ch01:scaffold
    const mastered = new Set(["import_form", "package_import_sep", "import_func_sep"]);
    const result = analyzeZen("chapter-02:scaffold", code, mastered);
    expect(result.bonusXP).toBe(0);
    expect(result.jolts.length).toBe(0);
    expect(result.suggestions.length).toBe(0);
  });

  test("empty mastered set behaves like no mastery", () => {
    const code = `package main

import "fmt"

func main() {
  fmt.Println("hello")
}`;
    const r1 = analyzeZen("chapter-01:scaffold", code);
    const r2 = analyzeZen("chapter-01:scaffold", code, new Set());
    expect(r1.bonusXP).toBe(r2.bonusXP);
    expect(r1.jolts.length).toBe(r2.jolts.length);
  });
});

// ── Act III: closures, defer/recover, goroutines, channels ──

describe("Act III — zen detection", () => {
  const S = GO_ACT3_SOLUTIONS;
  const outcome = (stepId: string, code: string, ruleId: string) =>
    evaluateZenRules(stepId, code).find((o) => o.rule.id === ruleId)!;
  const follows = (stepId: string, code: string, ruleId: string) => {
    const o = outcome(stepId, code, ruleId);
    return o.relevant && o.passed;
  };
  const misses = (stepId: string, code: string, ruleId: string) => {
    const o = outcome(stepId, code, ruleId);
    return o.relevant && !o.passed;
  };

  test("every Act III step has rules, and each non-scaffold rule has a before/after example", () => {
    for (const id of Object.keys(S)) {
      expect(ZEN_RULES[id]?.length ?? 0, id).toBeGreaterThan(0);
      if (id.endsWith(":scaffold")) continue;
      for (const rule of ZEN_RULES[id]) {
        expect(ZEN_EXAMPLES[rule.id], `example for ${rule.id}`).toBeDefined();
        expect(rule.isRelevant, `${rule.id} needs an isRelevant guard`).toBeDefined();
      }
    }
  });

  test("the reference solutions follow every rule of their step", () => {
    for (const [id, code] of Object.entries(S)) {
      for (const o of evaluateZenRules(id, code)) {
        expect(o.relevant && o.passed, `${id}/${o.rule.id}`).toBe(true);
      }
    }
  });

  test("max possible XP per Act III step", () => {
    const maxXP: Record<string, number> = {
      "chapter-07:scan": 20,
      "chapter-07:recover": 20,
      "chapter-08:goroutine": 15,
      "chapter-08:fanout": 35,
      "chapter-08:window": 25,
      "chapter-09:hail": 15,
      "chapter-09:first": 20,
      "chapter-09:timeout": 20,
    };
    for (const [stepId, expected] of Object.entries(maxXP)) {
      expect(ZEN_RULES[stepId].reduce((sum, r) => sum + r.bonusXP, 0), stepId).toBe(expected);
    }
  });

  describe("chapter-07:scan", () => {
    const id = "chapter-07:scan";
    test("defer_scan_log fires when the log prints at the end instead of being deferred", () => {
      const bad = S[id].replace('defer fmt.Println("scanned:", dir)\n', "").replace("\t\t}\n\t}\n\tscan(root)", '\t\t}\n\t\tfmt.Println("scanned:", dir)\n\t}\n\tscan(root)');
      expect(misses(id, bad, "defer_scan_log")).toBe(true);
      expect(follows(id, S[id], "defer_scan_log")).toBe(true);
    });
    test("defer_scan_log is irrelevant before the player logs anything", () => {
      expect(outcome(id, `func scanArchive(a map[string][]string, r string) int { return 0 }`, "defer_scan_log").relevant).toBe(false);
    });
    test("closure_counter fires when the count is threaded through a pointer", () => {
      const bad = `func scan(archive map[string][]string, dir string, count *int) {
	for _, e := range archive[dir] {
		*count++
	}
}

func scanArchive(archive map[string][]string, root string) int {
	n := 0
	scan(archive, root, &n)
	return n
}`;
      expect(misses(id, bad, "closure_counter")).toBe(true);
      expect(follows(id, S[id], "closure_counter")).toBe(true);
    });
  });

  describe("chapter-07:recover", () => {
    const id = "chapter-07:recover";
    test("recover_in_defer fires when recover is called outside a deferred func", () => {
      const bad = S[id].replace("defer func() {\n\t\t\tif r := recover()", "func() {\n\t\t\tif r := recover()");
      expect(misses(id, bad, "recover_in_defer")).toBe(true);
      expect(follows(id, S[id], "recover_in_defer")).toBe(true);
    });
    test("recover_in_defer accepts a named deferred handler", () => {
      const code = `func guard(errs *[]string) {
	if r := recover(); r != nil {
		*errs = append(*errs, fmt.Sprint(r))
	}
}

func safeScan(archive map[string][]string, root string) (int, []string) {
	errs := []string{}
	defer guard(&errs)
	return 0, errs
}`;
      expect(follows(id, code, "recover_in_defer")).toBe(true);
    });
    test("recover_per_call fires when the only recover guards safeScan", () => {
      const bad = `func safeScan(archive map[string][]string, root string) (count int, errs []string) {
	defer func() {
		if r := recover(); r != nil {
			errs = append(errs, fmt.Sprint(r))
		}
	}()
	var scan func(dir string)
	scan = func(dir string) {
		if archive[dir] == nil {
			panic("corrupted directory")
		}
		for _, e := range archive[dir] {
			if e[len(e)-1] == '/' {
				scan(e[:len(e)-1])
			} else {
				count++
			}
		}
	}
	scan(root)
	return
}`;
      expect(misses(id, bad, "recover_per_call")).toBe(true);
      expect(follows(id, S[id], "recover_per_call")).toBe(true);
    });
  });

  describe("chapter-08:goroutine", () => {
    const id = "chapter-08:goroutine";
    test("go_statement_launch fires on a synchronous cutAsync", () => {
      expect(misses(id, S[id].replace("go cut(name)", "cut(name)"), "go_statement_launch")).toBe(true);
      expect(follows(id, S[id], "go_statement_launch")).toBe(true);
    });
    test("launcher_returns_now fires when cutAsync sleeps after launching", () => {
      const bad = S[id].replace("go cut(name)", "go cut(name)\n\ttime.Sleep(100 * time.Millisecond)");
      expect(misses(id, bad, "launcher_returns_now")).toBe(true);
      expect(follows(id, S[id], "launcher_returns_now")).toBe(true);
    });
  });

  describe("chapter-08:fanout", () => {
    const id = "chapter-08:fanout";
    test("wg_add_before_go fires when Add is inside the goroutine", () => {
      const bad = S[id].replace("wg.Add(1)\n\t\tgo func(idx int, n string) {", "go func(idx int, n string) {\n\t\t\twg.Add(1)");
      expect(misses(id, bad, "wg_add_before_go")).toBe(true);
      expect(follows(id, S[id], "wg_add_before_go")).toBe(true);
    });
    test("defer_wg_done fires when Done is called last, not deferred first", () => {
      const bad = S[id].replace("defer wg.Done()\n\t\t\tresults[idx] = n + \" circuit: DOWN\"", "results[idx] = n + \" circuit: DOWN\"\n\t\t\twg.Done()");
      expect(misses(id, bad, "defer_wg_done")).toBe(true);
      expect(follows(id, S[id], "defer_wg_done")).toBe(true);
    });
    test("goroutine_args fires when the goroutine reaches out for loop variables", () => {
      const bad = S[id].replace("go func(idx int, n string) {", "go func() {").replace("results[idx] = n", "results[i] = name").replace("}(i, name)", "}()");
      expect(misses(id, bad, "goroutine_args")).toBe(true);
      expect(follows(id, S[id], "goroutine_args")).toBe(true);
    });
    test("results_by_index fires on printing or appending inside goroutines", () => {
      const printing = S[id].replace("results[idx] = n + \" circuit: DOWN\"", "fmt.Println(n + \" circuit: DOWN\")");
      const appending = S[id].replace("results[idx] = n + \" circuit: DOWN\"", "results = append(results, n+\" circuit: DOWN\")");
      expect(misses(id, printing, "results_by_index")).toBe(true);
      expect(misses(id, appending, "results_by_index")).toBe(true);
      expect(follows(id, S[id], "results_by_index")).toBe(true);
    });
  });

  describe("chapter-08:window", () => {
    const id = "chapter-08:window";
    test("sleep_inside_goroutine fires on the sequential shortcut", () => {
      expect(misses(id, GO_ACT3_WRONG[id], "sleep_inside_goroutine")).toBe(true);
      expect(follows(id, S[id], "sleep_inside_goroutine")).toBe(true);
    });
    test("duration_conversion fires on int * Duration", () => {
      const bad = S[id].replace("time.Duration(d) * time.Millisecond", "d * time.Millisecond");
      expect(misses(id, bad, "duration_conversion")).toBe(true);
      expect(follows(id, S[id], "duration_conversion")).toBe(true);
    });
  });

  describe("chapter-09:hail", () => {
    const id = "chapter-09:hail";
    test("buffered_reply_channel fires on an unbuffered channel", () => {
      expect(misses(id, S[id].replace("make(chan string, 1)", "make(chan string)"), "buffered_reply_channel")).toBe(true);
      expect(follows(id, S[id], "buffered_reply_channel")).toBe(true);
    });
    test("return_channel_now fires when hail sleeps before returning", () => {
      const bad = S[id].replace(
        "go func() {\n\t\ttime.Sleep(time.Duration(delayMs) * time.Millisecond)",
        "time.Sleep(time.Duration(delayMs) * time.Millisecond)\n\tgo func() {",
      );
      expect(misses(id, bad, "return_channel_now")).toBe(true);
      expect(follows(id, S[id], "return_channel_now")).toBe(true);
    });
  });

  describe("chapter-09:first", () => {
    const id = "chapter-09:first";
    test("select_first_ready fires on receiving in turn", () => {
      expect(misses(id, GO_ACT3_WRONG[id], "select_first_ready")).toBe(true);
      expect(follows(id, S[id], "select_first_ready")).toBe(true);
    });
    test("blocking_select fires on a default case", () => {
      const bad = S[id].replace("case msg := <-charlie:\n\t\treturn msg\n\t}", "case msg := <-charlie:\n\t\treturn msg\n\tdefault:\n\t\treturn \"\"\n\t}");
      expect(misses(id, bad, "blocking_select")).toBe(true);
      expect(follows(id, S[id], "blocking_select")).toBe(true);
    });
  });

  describe("chapter-09:timeout", () => {
    const id = "chapter-09:timeout";
    test("timeout_from_param fires on a hardcoded deadline", () => {
      const bad = S[id].replace("time.After(time.Duration(timeoutMs) * time.Millisecond)", "time.After(500 * time.Millisecond)");
      expect(misses(id, bad, "timeout_from_param")).toBe(true);
      expect(follows(id, S[id], "timeout_from_param")).toBe(true);
    });
    test("default_only_in_sweep fires on a sleeping sweep or a default in awaitContact", () => {
      const sleepy = S[id].replace(
        "select {\n\tcase msg := <-ch:\n\t\treturn msg\n\tdefault:\n\t\treturn \"channel silent\"\n\t}",
        "time.Sleep(10 * time.Millisecond)\n\treturn <-ch",
      );
      const impatient = S[id].replace("case <-time.After(", "default:\n\t\treturn \"NO CONTACT\"\n\tcase <-time.After(");
      expect(misses(id, sleepy, "default_only_in_sweep")).toBe(true);
      expect(misses(id, impatient, "default_only_in_sweep")).toBe(true);
      expect(follows(id, S[id], "default_only_in_sweep")).toBe(true);
    });
  });
});

describe("Act IV — zen detection", () => {
  const S = GO_ACT4_SOLUTIONS;
  const W = GO_ACT4_WRONG;
  const outcome = (stepId: string, code: string, ruleId: string) =>
    evaluateZenRules(stepId, code).find((o) => o.rule.id === ruleId)!;
  const follows = (stepId: string, code: string, ruleId: string) => {
    const o = outcome(stepId, code, ruleId);
    return o.relevant && o.passed;
  };
  const misses = (stepId: string, code: string, ruleId: string) => {
    const o = outcome(stepId, code, ruleId);
    return o.relevant && !o.passed;
  };
  const swap = (code: string, from: string, to: string) => {
    expect(code.includes(from), `fixture contains ${JSON.stringify(from)}`).toBe(true);
    return code.replace(from, to);
  };

  test("every Act IV step has rules, and each non-scaffold rule has a guard and a before/after example", () => {
    for (const id of Object.keys(S)) {
      expect(ZEN_RULES[id]?.length ?? 0, id).toBeGreaterThan(0);
      if (id.endsWith(":scaffold")) continue;
      for (const rule of ZEN_RULES[id]) {
        expect(ZEN_EXAMPLES[rule.id], `example for ${rule.id}`).toBeDefined();
        expect(rule.isRelevant, `${rule.id} needs an isRelevant guard`).toBeDefined();
      }
    }
  });

  test("rule ids are unique across every step's distinct rules", () => {
    const byId = new Map<string, unknown>();
    for (const rules of Object.values(ZEN_RULES)) {
      for (const r of rules) {
        if (byId.has(r.id)) expect(byId.get(r.id), `${r.id} reused for a different rule`).toBe(r);
        byId.set(r.id, r);
      }
    }
  });

  test("the reference solutions follow every rule of their step", () => {
    for (const [id, code] of Object.entries(S)) {
      for (const o of evaluateZenRules(id, code)) {
        expect(o.relevant && o.passed, `${id}/${o.rule.id}`).toBe(true);
      }
    }
  });

  test("max possible XP per Act IV step", () => {
    const maxXP: Record<string, number> = {
      "chapter-10:lock": 25,
      "chapter-10:sweep": 30,
      "chapter-10:snapshot": 25,
      "chapter-10:pulse": 20,
      "chapter-10.2:parse": 20,
      "chapter-10.2:deadline": 25,
      "chapter-10.2:log": 15,
      "chapter-11:location": 25,
      "chapter-11:manifest": 15,
      "chapter-11:fetch": 30,
      "chapter-11:validate": 25,
    };
    for (const [stepId, expected] of Object.entries(maxXP)) {
      expect(ZEN_RULES[stepId].reduce((sum, r) => sum + r.bonusXP, 0), stepId).toBe(expected);
    }
  });

  describe("chapter-10:lock", () => {
    const id = "chapter-10:lock";
    test("defer_unlock fires when Unlock comes at the end", () => {
      const bad = swap(S[id], "s.mu.Lock()\n\tdefer s.mu.Unlock()\n\ts.entries = append(s.entries, entry)", "s.mu.Lock()\n\ts.entries = append(s.entries, entry)\n\ts.mu.Unlock()");
      expect(misses(id, bad, "defer_unlock")).toBe(true);
      expect(follows(id, S[id], "defer_unlock")).toBe(true);
    });
    test("defer_unlock accepts the one-line form", () => {
      const code = "func (s *SensorLog) Count() int {\n\ts.mu.Lock(); defer s.mu.Unlock()\n\treturn len(s.entries)\n}";
      expect(follows(id, code, "defer_unlock")).toBe(true);
    });
    test("defer_unlock is irrelevant before any lock exists", () => {
      expect(outcome(id, "type SensorLog struct {\n\tentries []string\n}", "defer_unlock").relevant).toBe(false);
    });
    test("pointer_receiver_mutex fires on value receivers", () => {
      expect(misses(id, W[id], "pointer_receiver_mutex")).toBe(true);
      expect(follows(id, S[id], "pointer_receiver_mutex")).toBe(true);
    });
    test("mutex_above_fields fires when the lock sits below the data", () => {
      const bad = swap(S[id], "mu      sync.Mutex\n\tentries []string", "entries []string\n\tmu      sync.Mutex");
      expect(misses(id, bad, "mutex_above_fields")).toBe(true);
      expect(follows(id, S[id], "mutex_above_fields")).toBe(true);
    });
  });

  describe("chapter-10:sweep", () => {
    const id = "chapter-10:sweep";
    test("locked_methods_only fires when sweep appends to entries itself", () => {
      const bad = swap(S[id], `log.Record(fmt.Sprintf("sensor %02d: clear", id))`, `log.entries = append(log.entries, fmt.Sprintf("sensor %02d: clear", id))`);
      expect(misses(id, bad, "locked_methods_only")).toBe(true);
      expect(follows(id, S[id], "locked_methods_only")).toBe(true);
    });
    test("the WaitGroup rules carry over from chapter 8", () => {
      const bad = swap(S[id], "wg.Add(1)\n\t\tgo func(id int) {", "go func(id int) {\n\t\t\twg.Add(1)");
      expect(misses(id, bad, "wg_add_before_go")).toBe(true);
      expect(follows(id, S[id], "defer_wg_done")).toBe(true);
    });
  });

  describe("chapter-10:snapshot", () => {
    const id = "chapter-10:snapshot";
    test("copy_under_lock fires on handing out the live slice", () => {
      expect(misses(id, W[id], "copy_under_lock")).toBe(true);
      expect(follows(id, S[id], "copy_under_lock")).toBe(true);
    });
    test("copy_under_lock fires when the copy is made before taking the lock", () => {
      const bad = swap(
        S[id],
        "s.mu.Lock()\n\tdefer s.mu.Unlock()\n\tout := make([]string, len(s.entries))\n\tcopy(out, s.entries)",
        "out := make([]string, len(s.entries))\n\tcopy(out, s.entries)\n\ts.mu.Lock()\n\tdefer s.mu.Unlock()",
      );
      expect(misses(id, bad, "copy_under_lock")).toBe(true);
    });
    test("sort_the_copy fires when the live log is sorted", () => {
      expect(misses(id, W[id], "sort_the_copy")).toBe(true);
      expect(follows(id, S[id], "sort_the_copy")).toBe(true);
    });
  });

  describe("chapter-10:pulse", () => {
    const id = "chapter-10:pulse";
    test("atomic_counter fires on a plain increment or a mutex", () => {
      expect(misses(id, W[id], "atomic_counter")).toBe(true);
      expect(follows(id, S[id], "atomic_counter")).toBe(true);
    });
    test("atomic_load_pair fires on a plain read of the counter", () => {
      const bad = swap(S[id], `fmt.Println("readings:", atomic.LoadInt64(&total))`, `fmt.Println("readings:", total)`);
      expect(misses(id, bad, "atomic_load_pair")).toBe(true);
      expect(follows(id, S[id], "atomic_load_pair")).toBe(true);
    });
    test("atomic_load_pair fires on a deref inside pulse", () => {
      const bad = swap(S[id], "\twg.Wait()\n}\n\nfunc main", "\twg.Wait()\n\tfmt.Println(*total)\n}\n\nfunc main");
      expect(misses(id, bad, "atomic_load_pair")).toBe(true);
    });
  });

  describe("chapter-10.2:parse", () => {
    const id = "chapter-10.2:parse";
    test("layout_constant fires on an inline layout literal", () => {
      const bad = swap(swap(S[id], `const ghostLayout = "2006-01-02 15:04:05"\n\n`, ""), "time.Parse(ghostLayout, s)", `time.Parse("2006-01-02 15:04:05", s)`);
      expect(misses(id, bad, "layout_constant")).toBe(true);
      expect(follows(id, S[id], "layout_constant")).toBe(true);
    });
    test("layout_constant accepts the time package's own constant", () => {
      expect(follows(id, "func parseGhostTime(s string) (time.Time, error) {\n\treturn time.Parse(time.DateTime, s)\n}", "layout_constant")).toBe(true);
    });
    test("return_parse_error fires when the error is dropped", () => {
      const bad = swap(S[id], "t, err := time.Parse(ghostLayout, s)\n\tif err != nil {\n\t\treturn time.Time{}, err\n\t}", "t, _ := time.Parse(ghostLayout, s)");
      expect(misses(id, bad, "return_parse_error")).toBe(true);
      expect(follows(id, S[id], "return_parse_error")).toBe(true);
    });
  });

  describe("chapter-10.2:deadline", () => {
    const id = "chapter-10.2:deadline";
    test("duration_hours fires on hand-counted seconds", () => {
      const bad = swap(S[id], "breach.Add(time.Duration(hours) * time.Hour)", "breach.Add(time.Duration(hours*3600) * time.Second)");
      expect(misses(id, bad, "duration_hours")).toBe(true);
      expect(follows(id, S[id], "duration_hours")).toBe(true);
    });
    test("duration_math fires on unix arithmetic", () => {
      const bad = swap(S[id], "remaining := dead.Sub(now)", "remaining := time.Duration(dead.Unix()-now.Unix()) * time.Second");
      expect(misses(id, bad, "duration_math")).toBe(true);
      expect(follows(id, S[id], "duration_math")).toBe(true);
    });
    test("expired_guard_first fires when EXPIRED is the else branch", () => {
      const bad = swap(
        S[id],
        `if remaining <= 0 {\n\t\treturn "EXPIRED"\n\t}\n\th := int(remaining.Hours())\n\tm := int(remaining.Minutes()) % 60\n\treturn fmt.Sprintf("%dh%02dm remaining", h, m)`,
        `h := int(remaining.Hours())\n\tm := int(remaining.Minutes()) % 60\n\tif remaining > 0 {\n\t\treturn fmt.Sprintf("%dh%02dm remaining", h, m)\n\t}\n\treturn "EXPIRED"`,
      );
      expect(misses(id, bad, "expired_guard_first")).toBe(true);
      expect(follows(id, S[id], "expired_guard_first")).toBe(true);
    });
  });

  describe("chapter-10.2:log", () => {
    const id = "chapter-10.2:log";
    test("parse_baseline_once fires when the baseline is re-parsed every time round", () => {
      const bad = swap(
        swap(S[id], "\tfirst, _ := parseGhostTime(times[0])\n\tresult", "\tresult"),
        "\t\tt, _ := parseGhostTime(times[i])",
        "\t\tfirst, _ := parseGhostTime(times[0])\n\t\tt, _ := parseGhostTime(times[i])",
      );
      expect(misses(id, bad, "parse_baseline_once")).toBe(true);
      expect(follows(id, S[id], "parse_baseline_once")).toBe(true);
    });
    test("empty_log_guard fires when the work is wrapped in a length check", () => {
      const bad = `func formatLog(events []string, times []string) string {
	result := ""
	if len(events) > 0 {
		first, _ := parseGhostTime(times[0])
		for i, event := range events {
			t, _ := parseGhostTime(times[i])
			result += fmt.Sprintf("[+%dm] %s\\n", int(t.Sub(first).Minutes()), event)
		}
	}
	return result
}`;
      expect(misses(id, bad, "empty_log_guard")).toBe(true);
      expect(follows(id, S[id], "empty_log_guard")).toBe(true);
    });
  });

  describe("chapter-11:location", () => {
    const id = "chapter-11:location";
    test("json_tags_on_fields fires on an untagged or unexported field", () => {
      expect(misses(id, swap(S[id], 'Type    string `json:"type"`', "Type    string"), "json_tags_on_fields")).toBe(true);
      expect(misses(id, swap(S[id], 'Type    string `json:"type"`', 'kind    string `json:"type"`'), "json_tags_on_fields")).toBe(true);
      expect(follows(id, S[id], "json_tags_on_fields")).toBe(true);
    });
    test("unmarshal_pointer fires without the &", () => {
      expect(misses(id, W[id], "unmarshal_pointer")).toBe(true);
      expect(follows(id, S[id], "unmarshal_pointer")).toBe(true);
    });
    test("zero_value_on_error fires on returning the half-filled struct", () => {
      expect(misses(id, swap(S[id], "return Location{}, err", "return loc, err"), "zero_value_on_error")).toBe(true);
      expect(follows(id, S[id], "zero_value_on_error")).toBe(true);
    });
  });

  describe("chapter-11:manifest", () => {
    const id = "chapter-11:manifest";
    test("named_nested_structs fires on an anonymous inline Contact", () => {
      const code = `type Manifest struct {
	Contact struct {
		Name      string     \`json:"name"\`
		Locations []Location \`json:"locations"\`
	} \`json:"contact"\`
	Verified bool \`json:"verified"\`
}`;
      expect(misses(id, code, "named_nested_structs")).toBe(true);
      expect(follows(id, S[id], "named_nested_structs")).toBe(true);
    });
    test("one_unmarshal fires on a second decode in a loop", () => {
      const bad = swap(S[id], "\treturn m, nil\n}", "\tfor i := range m.Contact.Locations {\n\t\t_ = json.Unmarshal(data, &m.Contact.Locations[i])\n\t}\n\treturn m, nil\n}");
      expect(misses(id, bad, "one_unmarshal")).toBe(true);
      expect(follows(id, S[id], "one_unmarshal")).toBe(true);
    });
  });

  describe("chapter-11:fetch", () => {
    const id = "chapter-11:fetch";
    test("defer_close_after_check fires when Close is deferred before the check", () => {
      const bad = swap(S[id], "resp, err := http.Get(url)\n\tif err != nil {\n\t\treturn Manifest{}, err\n\t}\n\tdefer resp.Body.Close()", "resp, err := http.Get(url)\n\tdefer resp.Body.Close()\n\tif err != nil {\n\t\treturn Manifest{}, err\n\t}");
      expect(misses(id, bad, "defer_close_after_check")).toBe(true);
      expect(follows(id, S[id], "defer_close_after_check")).toBe(true);
    });
    test("defer_close_after_check fires when Close is never deferred", () => {
      const bad = swap(S[id], "\tdefer resp.Body.Close()\n", "").replace("body, err := io.ReadAll(resp.Body)", "body, err := io.ReadAll(resp.Body)\n\tresp.Body.Close()");
      expect(misses(id, bad, "defer_close_after_check")).toBe(true);
    });
    test("status_constant fires when the status is ignored or compared to a bare 200", () => {
      expect(misses(id, W[id], "status_constant")).toBe(true);
      expect(misses(id, swap(S[id], "resp.StatusCode != http.StatusOK", "resp.StatusCode != 200"), "status_constant")).toBe(true);
      expect(follows(id, S[id], "status_constant")).toBe(true);
    });
    test("reuse_parse_manifest fires when fetch decodes on its own", () => {
      const bad = swap(S[id], "\treturn parseManifest(body)", "\tvar m Manifest\n\terr = json.Unmarshal(body, &m)\n\treturn m, err");
      expect(misses(id, bad, "reuse_parse_manifest")).toBe(true);
      expect(follows(id, S[id], "reuse_parse_manifest")).toBe(true);
    });
  });

  describe("chapter-11:validate", () => {
    const id = "chapter-11:validate";
    test("quote_in_errors fires on %s", () => {
      expect(misses(id, W[id], "quote_in_errors")).toBe(true);
      expect(follows(id, S[id], "quote_in_errors")).toBe(true);
    });
    test("return_error_not_print fires when validate prints its verdict", () => {
      const bad = swap(S[id], "\t\t\treturn nil\n", '\t\t\tfmt.Println("CLEAR")\n\t\t\treturn nil\n');
      expect(misses(id, bad, "return_error_not_print")).toBe(true);
      expect(follows(id, S[id], "return_error_not_print")).toBe(true);
    });
    test("first_match_returns fires on a found flag", () => {
      const bad = `func validateLocation(loc Location, safeDistricts []string) error {
	found := false
	for _, d := range safeDistricts {
		if strings.Contains(loc.Address, d) {
			found = true
		}
	}
	if !found {
		return fmt.Errorf("address %q is outside safe districts - possible tamper", loc.Address)
	}
	return nil
}`;
      expect(misses(id, bad, "first_match_returns")).toBe(true);
      expect(follows(id, S[id], "first_match_returns")).toBe(true);
    });
  });
});

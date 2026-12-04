import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { DUEL_EXPECTED_OUTPUT, VASIK_DUEL, type DuelBugId } from "@/data/challenges/boss-04";
import { getLanguageService } from "@/lib/lang/registry";
import { usePyodideInNode } from "@/lib/python/node-backend";
import { installLocalRustc } from "@/lib/rust/node-backend";
import type { LanguageId } from "@/types/game";
import {
  currentBug,
  diagnoseRun,
  isRouteDead,
  markProgress,
  mergeBugStates,
  startClock,
  tallyDuel,
  tickClock,
  type BugState,
  type DuelRun,
} from "./debug-duel";

// ── The four fixes, as edits to Vasik's program, per language ──
// Each entry: [find, replace] pairs applied in order. Used to walk every stage.
type Edit = [string, string];
const FIXES: Record<LanguageId, Record<DuelBugId, Edit[]>> = {
  go: {
    crash: [["var router Router", "router := Router{weights: make(map[string]int)}"]],
    hops: [["func (r Router) AddHop()", "func (r *Router) AddHop()"]],
    // Go won't compile a variable that's only ever assigned, so cur goes too.
    clone: [["go func(idx int) {", "go func(idx int, node Node) {"], ["idx, cur.Name, weights[idx])\n\t\t}(i)", "idx, node.Name, weights[idx])\n\t\t}(i, n)"], ["\tvar cur Node\n", ""], ["\t\tcur = n\n", ""]],
    missing: [["\t\tgo func(", "\t\twg.Add(1)\n\t\tgo func("], ["\t\t\twg.Add(1)\n\t\t\tdefer wg.Done()", "\t\t\tdefer wg.Done()"]],
  },
  python: {
    crash: [["self.weights = None", "self.weights = {}"]],
    hops: [["        hops = self.hops\n        hops += 1\n", "        self.hops += 1\n"]],
    clone: [["    async def hop(idx):", "    async def hop(idx, node):"], ["{cur.name}", "{node.name}"], ["hop(i))", "hop(i, n))"]],
    missing: [["    asyncio.gather(*tasks)", "    await asyncio.gather(*tasks)"]],
  },
  javascript: {
    crash: [["this.weights = null;", "this.weights = {};"]],
    hops: [["    let { hops } = this;\n    hops++;\n", "    this.hops++;\n"]],
    clone: [["(async (idx) => {", "(async (idx, node) => {"], ["${cur.name}", "${node.name}"], ["})(i));", "})(i, nodes[i]));"]],
    missing: [["  Promise.all(tasks);", "  await Promise.all(tasks);"]],
  },
  rust: {
    crash: [["weights: None,", "weights: Some(HashMap::new()),"]],
    hops: [["fn bump(mut self)", "fn bump(&mut self)"]],
    clone: [["        let cur = Arc::clone(&cur);\n", "        let node = n.clone();\n"], ["let name = cur.lock().unwrap().name.clone();", "let name = node.name;"]],
    missing: [
      ["    let cur = Arc::new(Mutex::new(nodes[0].clone()));\n", "    let cur = Arc::new(Mutex::new(nodes[0].clone()));\n    let mut handles = Vec::new();\n"],
      ["        thread::spawn(move || {", "        handles.push(thread::spawn(move || {"],
      ["        });\n    }\n\n    for n in &nodes", "        }));\n    }\n    for h in handles {\n        h.join().unwrap();\n    }\n\n    for n in &nodes"],
    ],
  },
};

function applyFixes(language: LanguageId, ids: DuelBugId[]): string {
  let code = VASIK_DUEL[language].program;
  for (const id of ids) {
    for (const [find, replace] of FIXES[language][id]) {
      if (!code.includes(find)) throw new Error(`${language}/${id}: "${find}" not found`);
      code = code.replace(find, replace);
    }
  }
  return code;
}

const COMMENT: Record<LanguageId, string> = { go: "//", python: "#", javascript: "//", rust: "//" };

const hasGo = (() => {
  try {
    execFileSync("go", ["version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

function runGoLocal(code: string): DuelRun {
  const dir = mkdtempSync(join(tmpdir(), "signal-duel-"));
  try {
    writeFileSync(join(dir, "main.go"), code);
    const stdout = execFileSync("go", ["run", "main.go"], {
      cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 60000, env: { ...process.env, GOMAXPROCS: "1" },
    });
    return { status: "ok", stdout, error: "" };
  } catch (e) {
    const err = e as { stdout?: string; stderr?: string };
    return { status: "error", stdout: String(err.stdout ?? ""), error: String(err.stderr ?? "") };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const HAS_RUSTC = installLocalRustc();

async function run(language: LanguageId, code: string): Promise<DuelRun> {
  if (language === "go") return runGoLocal(code);
  const res = await getLanguageService(language).run({ code });
  return { status: res.status, stdout: res.stdout, error: res.error };
}

const canRun = (language: LanguageId) => (language === "go" ? hasGo : language === "rust" ? HAS_RUSTC : true);

beforeAll(() => {
  usePyodideInNode();
});

const ALL: DuelBugId[] = ["crash", "hops", "clone", "missing"];

describe.each(["go", "python", "javascript", "rust"] as const)("Vasik's program on the real runtime · %s", (language) => {
  const r = VASIK_DUEL[language];
  const diag = async (ids: DuelBugId[]) => {
    const code = applyFixes(language, ids);
    return diagnoseRun(r, code, await run(language, code), COMMENT[language]);
  };

  it.skipIf(!canRun(language))("as delivered: it crashes (bug 1)", async () => {
    const d = await diag([]);
    expect(d.bugs.crash).toBe("present");
    expect(d.otherError).toBe(false);
    expect(d.won).toBe(false);
  }, 120000);

  it.skipIf(!canRun(language))("crash fixed: blank hops and a dead counter", async () => {
    const d = await diag(["crash"]);
    expect(d.bugs).toMatchObject({ crash: "fixed", hops: "present", missing: "present" });
  }, 120000);

  it.skipIf(!canRun(language))("crash + missing fixed: every hop is PIER-GATE", async () => {
    const d = await diag(["crash", "missing"]);
    expect(d.bugs).toMatchObject({ crash: "fixed", missing: "fixed", clone: "present", hops: "present" });
  }, 120000);

  it.skipIf(!canRun(language))("crash + hops + clone fixed: still blank without the wait", async () => {
    const d = await diag(["crash", "hops", "clone"]);
    expect(d.bugs).toMatchObject({ crash: "fixed", hops: "fixed", missing: "present" });
  }, 120000);

  it.skipIf(!canRun(language))("all four fixed: the exact route, and the win", async () => {
    const d = await diag(ALL);
    expect(d.bugs).toEqual({ crash: "fixed", hops: "fixed", clone: "fixed", missing: "fixed" });
    expect(d.won).toBe(true);
  }, 120000);

  it.skipIf(!canRun(language))("the reference fix wins too", async () => {
    const d = diagnoseRun(r, r.reference, await run(language, r.reference), COMMENT[language]);
    expect(d.won).toBe(true);
  }, 120000);

  it("printing the route by hand is tampering, not a win", () => {
    const fake: DuelRun = { status: "ok", stdout: DUEL_EXPECTED_OUTPUT + "\n", error: "" };
    const d = diagnoseRun(r, "print the answer", fake, COMMENT[language]);
    expect(d.tampered).toBe(true);
    expect(d.won).toBe(false);
  });

  it("the editor's linter accepts Vasik's program (it must compile/parse clean)", () => {
    const errors = getLanguageService(language).diagnose(r.program).filter((x) => x.severity === "error");
    expect(errors).toEqual([]);
  });
});

describe("diagnosis details", () => {
  const go = VASIK_DUEL.go;
  it("a Go race that came out right on one run still needs Add before launch", () => {
    const code = applyFixes("go", ["crash", "hops", "clone"]);
    const lucky: DuelRun = { status: "ok", stdout: DUEL_EXPECTED_OUTPUT, error: "" };
    const d = diagnoseRun(go, code, lucky, "//");
    expect(d.bugs.missing).toBe("present");
    expect(d.won).toBe(false);
  });

  it("a typo is another error, not bug 1", () => {
    const d = diagnoseRun(go, go.program, { status: "error", stdout: "", error: "./prog.go:3:1: syntax error" }, "//");
    expect(d.otherError).toBe(true);
    expect(d.bugs.crash).toBe("unknown");
  });

  it("offline runs tell us nothing", () => {
    expect(diagnoseRun(go, go.program, { status: "offline", stdout: "", error: "" }, "//").offline).toBe(true);
  });

  it("merging keeps what earlier runs proved unless a run shows the bug again", () => {
    const prev: Record<DuelBugId, BugState> = { crash: "fixed", hops: "fixed", clone: "unknown", missing: "present" };
    const next: Record<DuelBugId, BugState> = { crash: "unknown", hops: "present", clone: "fixed", missing: "unknown" };
    expect(mergeBugStates(prev, next)).toEqual({ crash: "fixed", hops: "present", clone: "fixed", missing: "present" });
    expect(currentBug({ crash: "fixed", hops: "present", clone: "fixed", missing: "present" })).toBe("hops");
  });
});

describe("the clock", () => {
  it("seals a door every 25s of no progress, each costing 10s", () => {
    let c = startClock();
    let sealed = 0;
    for (let t = 0; t < 50; t++) {
      const r = tickClock(c, 1);
      c = r.clock;
      sealed += r.sealedNow;
    }
    expect(sealed).toBe(2);
    expect(c.remaining).toBe(140 - 50 - 20);
  });

  it("progress resets the idle timer", () => {
    let c = tickClock(startClock(), 24).clock;
    c = markProgress(c);
    expect(tickClock(c, 24).sealedNow).toBe(0);
  });

  it("the route dies at zero or with every door sealed", () => {
    expect(isRouteDead({ remaining: 0, idle: 0, sealed: 0, elapsed: 140 })).toBe(true);
    expect(isRouteDead({ remaining: 50, idle: 0, sealed: 5, elapsed: 60 })).toBe(true);
    expect(isRouteDead(startClock())).toBe(false);
  });
});

describe("XP", () => {
  const all: Record<DuelBugId, BugState> = { crash: "fixed", hops: "fixed", clone: "fixed", missing: "fixed" };
  it("pays every bug, plus 250 under par and two tokens on a win", () => {
    expect(tallyDuel(all, true, 100)).toEqual({ bugs: 600, underPar: 250, total: 850, tokens: 2 });
    expect(tallyDuel(all, true, 130)).toEqual({ bugs: 600, underPar: 0, total: 600, tokens: 2 });
  });
  it("pays partial progress on a loss, without tokens", () => {
    expect(tallyDuel({ ...all, clone: "present", missing: "present" }, false, 140)).toEqual({ bugs: 260, underPar: 0, total: 260, tokens: 0 });
  });
});

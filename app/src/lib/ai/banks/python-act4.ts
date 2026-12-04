// ── Maya's answer banks · Python · Act IV ──
// Ch 10 SENSOR SWEEP, Ch 10.2 COUNTDOWN CLOCK, Ch 11 CONTACT RETRIEVAL, agreeing
// with src/data/challenges/python/act-4.ts. Same shape and rules as the Act III
// banks in ./python.ts: when the interpreter can't load, the engine grades with
// codePatterns (first match wins, the last one is the ||COMPLETE|| line), and
// outputPatterns give targeted feedback on a real run's wrong output.
// Self-contained on purpose: python.ts imports this map, so importing helpers
// back from it would be circular.

import { tokenize } from "@/lib/python/tokenizer";
import { blockAt, maskPy } from "@/lib/game/zen-python";
import type { CodePattern, StepBank } from "./types";

// ══════════════════════════════════════════════════════════════
//  Shape helpers
// ══════════════════════════════════════════════════════════════

/** The code with comments blanked (strings kept), offsets preserved. */
function noComments(code: string): string {
  let out = "";
  let prev = 0;
  for (const t of tokenize(code)) {
    out += code.slice(prev, t.start) + (t.type === "comment" ? " ".repeat(t.value.length) : t.value);
    prev = t.end;
  }
  return out + code.slice(prev);
}

/** Visible text of every string literal (f-string fields kept, quotes dropped). */
function literals(code: string): string[] {
  return tokenize(code)
    .filter((t) => t.type === "string")
    .map((t) => t.value.replace(/^[rRbBuUfF]{0,2}("""|'''|"|')/, "").replace(/("""|'''|"|')$/, ""));
}

const printsSomething = (code: string) => /\bprint\s*\(/.test(maskPy(code));

const indentOf = (line: string) => (line.match(/^[ \t]*/) ?? [""])[0].length;

const DEF_LINE = /^(\s*)(async\s+)?def\s+(\w+)\s*\(([^)]*)\)/;

interface PyFn {
  isAsync: boolean;
  params: string[];
  /** Masked body (strings blanked, comments gone). */
  body: string;
  /** Body with strings kept, comments blanked. Same lines as `body`. */
  raw: string;
}

/** `def name(...)` or `async def name(...)` anywhere in the program (methods too), or null. */
function pyFn(code: string, name: string): PyFn | null {
  const masked = maskPy(code).split("\n");
  const at = masked.findIndex((l) => l.match(DEF_LINE)?.[3] === name);
  if (at === -1) return null;
  const m = masked[at].match(DEF_LINE)!;
  return {
    isAsync: !!m[2],
    params: m[4].split(",").map((p) => p.replace(/[:=].*$/, "").replace(/^\*+/, "").trim()).filter(Boolean),
    body: blockAt(masked, at),
    raw: blockAt(noComments(code).split("\n"), at),
  };
}

/** Masked body of `class Name`, or null. */
function pyClass(code: string, name: string): string | null {
  const lines = maskPy(code).split("\n");
  const re = new RegExp(`^\\s*class\\s+${name}\\b`);
  const at = lines.findIndex((l) => re.test(l));
  return at === -1 ? null : blockAt(lines, at);
}

/** True when `class Name` sits right under an `@dataclass` line. */
function isDataclass(code: string, name: string): boolean {
  return new RegExp(`^\\s*@(dataclasses\\s*\\.\\s*)?dataclass\\b[^\\n]*\\n\\s*class\\s+${name}\\b`, "m").test(maskPy(code));
}

/** Lines of the first block opened by `opener` in `body`, or "". */
function clause(body: string, opener: RegExp): string {
  const lines = body.split("\n");
  const at = lines.findIndex((l) => opener.test(l));
  return at === -1 ? "" : blockAt(lines, at);
}

/** `body` with the block opened by the first line matching `opener` cut out. */
function outside(body: string, opener: RegExp): string {
  const lines = body.split("\n");
  const at = lines.findIndex((l) => opener.test(l));
  if (at === -1) return body;
  const base = indentOf(lines[at]);
  let end = at + 1;
  while (end < lines.length && (!lines[end].trim() || indentOf(lines[end]) > base)) end++;
  return [...lines.slice(0, at), ...lines.slice(end)].join("\n");
}

/** A `for` loop whose block awaits — one at a time. */
function awaitsInLoop(body: string): boolean {
  const lines = body.split("\n");
  return lines.some((l, i) => /^\s*(async\s+)?for\b/.test(l) && /\bawait\b/.test(blockAt(lines, i)));
}

/** A class-level `name = [...]` / `{...}` / `call()` — state every instance would share. */
function sharedClassState(classBody: string): boolean {
  const lines = classBody.split("\n").filter((l) => l.trim());
  if (lines.length === 0) return false;
  const base = Math.min(...lines.map(indentOf));
  return lines.some((l) => indentOf(l) === base && /^\s*\w+\s*(:[^=\n]*)?=(?!=)\s*(\[|\{|[\w.]+\s*\()/.test(l));
}

const imports = (code: string, mod: string) =>
  new RegExp(`^\\s*(import\\s+[^\\n]*\\b${mod}\\b|from\\s+${mod}\\s+import\\b)`, "m").test(maskPy(code));

const importsName = (code: string, mod: string, name: string) =>
  new RegExp(`^\\s*from\\s+${mod}\\s+import\\s+[^\\n]*\\b${name}\\b`, "m").test(maskPy(code));

type Check<K extends string> = (code: string) => K | null;

/** One pattern per issue a step's check can find (first issue wins), then `done` when it finds none. */
function checkPatterns<K extends string>(check: Check<K>, messages: Record<K, string>, done: string): CodePattern[] {
  let last: { code: string; issue: K | null } | null = null;
  const run = (code: string) => {
    if (last?.code !== code) last = { code, issue: check(code) };
    return last.issue;
  };
  return [
    ...(Object.keys(messages) as K[]).map((k) => ({ match: (code: string) => run(code) === k, response: messages[k] })),
    { match: (code: string) => run(code) === null, response: done },
  ];
}

// ══════════════════════════════════════════════════════════════
//  Scaffolds
// ══════════════════════════════════════════════════════════════

const HELLO_RE = /\bprint\s*\(\s*(?:(["'])Hello World\1|(["'])Hello\2\s*,\s*(["'])World\3)\s*\)/;

function scaffoldPatterns(done: string): CodePattern[] {
  return [
    {
      match: (code) => /\bconsole\s*\.\s*log\b/.test(maskPy(code)),
      response: "`console.log` is javascript. python prints with `print(...)`.",
    },
    {
      match: (code) => /\b(fmt|System)\s*\./.test(maskPy(code)),
      response: "that's another language's print. python just has `print(...)` — no package, no import.",
    },
    { match: (code) => HELLO_RE.test(noComments(code)), response: done },
    {
      match: (code) => /\b(Print|PRINT|printf|println|echo)\s*\(/.test(maskPy(code)),
      response: "python is case-sensitive and spells it exactly one way: `print`, all lowercase.",
    },
    {
      match: (code) => printsSomething(code) && literals(code).some((s) => /hello\W*world/i.test(s)),
      response: "close. the terminal matches exactly — capital H, capital W, one space: `Hello World`.",
    },
    {
      match: (code) => !printsSomething(code),
      response: "nothing's printing. `print(\"Hello World\")` — that one line is the whole program.",
    },
  ];
}

const SCAFFOLD_GENERIC = [
  "the terminal didn't get `Hello World`. one line: `print(\"Hello World\")`.",
  "not quite. text in quotes, inside the brackets of `print`. that's all.",
];

function scaffoldBank(intro: string, done: string, nextTopic: { keywords: string[]; response: string }, deflection: string): StepBank {
  return {
    intro,
    conceptFAQ: [
      { keywords: ["print", "output", "hello"], response: "`print(\"Hello World\")` — the same one-liner as every terminal so far." },
      { keywords: ["import", "package", "setup", "skeleton", "scaffold"], response: "nothing to import for one print. the imports arrive with the step that needs them." },
      nextTopic,
      { keywords: ["main", "entry", "start"], response: "python starts at the top of the file and runs down. no main needed." },
    ],
    codePatterns: scaffoldPatterns(done),
    correctResponse: done,
    genericWrong: SCAFFOLD_GENERIC,
    rushDialogue: [],
    stuckResponses: ["same as every time: `print(\"Hello World\")`.", "lowercase `print`, round brackets, the text in quotes. one line."],
    deflections: [deflection],
  };
}

// ══════════════════════════════════════════════════════════════
//  Chapter 10 — SENSOR SWEEP
// ══════════════════════════════════════════════════════════════

const CH10_SCAFFOLD_DONE =
  "sensor tap's live. ten feeds coming in — stairwell, corridor, doors. and every one of them writes to the same log.\n\n||COMPLETE||";

const ch10Scaffold = scaffoldBank(
  "the sensor grid between me and the exit sees everything. i need to see what it sees. wake the tap: print `Hello World`.",
  CH10_SCAFFOLD_DONE,
  { keywords: ["lock", "sensor", "log", "grid"], response: "the log comes next step. wake the tap first." },
  "tap first. the grid's watching the corridor either way.",
);

// ── chapter-10:lock ──

/** The read, the await and the write all inside `async with`. */
function lockSpansAwait(body: string): boolean {
  const inside = clause(body, /^\s*async\s+with\b/);
  return /\bawait\b/.test(inside) && /self\s*\.\s*entries/.test(inside) && !/self\s*\.\s*entries/.test(outside(body, /^\s*async\s+with\b/));
}

type LockIssue =
  | "otherLang" | "byHand" | "noClass" | "noInit" | "classState" | "noImport" | "noLock" | "noRecord" | "noSelf"
  | "syncRecord" | "plainWith" | "noAsyncWith" | "noSleep" | "awaitOutside" | "noCount" | "asyncCount" | "noCountReturn";

function lockCheck(code: string): LockIssue | null {
  const m = maskPy(code);
  if (/\bsync\s*\.\s*Mutex\b|\bstruct\s*\{|\bthis\s*\./.test(m)) return "otherLang";
  const cls = pyClass(code, "SensorLog");
  if (!cls) return printsSomething(code) && literals(code).some((s) => /entries:\s*3/.test(s)) ? "byHand" : "noClass";
  if (!/^\s*def\s+__init__\s*\(\s*self\b/m.test(cls)) return sharedClassState(cls) ? "classState" : "noInit";
  if (sharedClassState(cls)) return "classState";
  if (!imports(code, "asyncio")) return "noImport";
  if (!/\basyncio\s*\.\s*Lock\s*\(\s*\)/.test(m)) return "noLock";
  const record = pyFn(code, "record");
  if (!record) return "noRecord";
  if (record.params[0] !== "self") return "noSelf";
  if (!record.isAsync) return "syncRecord";
  if (!/^\s*async\s+with\b/m.test(record.body)) return /^\s*with\b/m.test(record.body) ? "plainWith" : "noAsyncWith";
  if (!/\basyncio\s*\.\s*sleep\s*\(/.test(record.body)) return "noSleep";
  if (!lockSpansAwait(record.body)) return "awaitOutside";
  const count = pyFn(code, "count");
  if (!count) return "noCount";
  if (count.isAsync) return "asyncCount";
  if (!/\breturn\b[^\n]*\blen\s*\(/.test(count.body)) return "noCountReturn";
  return null;
}

const LOCK_MESSAGES: Record<LockIssue, string> = {
  otherLang: "that's another language's lock. python's is `asyncio.Lock()`, kept on the instance as `self.lock`, taken with `async with self.lock:`.",
  byHand: "you're printing the count yourself. the terminal builds a `SensorLog`, records three entries and asks it — it needs the class.",
  noClass: "i need a class: `class SensorLog:` — the blueprint for the log, with an `__init__` and two methods.",
  noInit: "every log needs its own lock and its own list. that happens in `def __init__(self):` — `self.lock = asyncio.Lock()` and `self.entries = []`.",
  classState:
    "the list or the lock is written straight into the class body. that makes one shared by every log ever built. put them in `__init__` on `self` so each log owns its own.",
  noImport: "`asyncio.Lock` lives in the asyncio module — `import asyncio` at the top.",
  noLock: "the log needs a lock: `self.lock = asyncio.Lock()` in `__init__`.",
  noRecord: "i need `async def record(self, entry):` inside the class — the only way anything writes to the log.",
  noSelf: "a method's first parameter is the instance itself: `def record(self, entry):`. python fills `self` in when you call `log.record(...)`.",
  syncRecord: "record waits for the wire, so it has to be `async def record(self, entry):` — the terminal awaits it.",
  plainWith: "it's an asyncio lock, so it's `async with self.lock:` — a plain `with` can't wait for it.",
  noAsyncWith: "record never takes the lock. wrap its body in `async with self.lock:` — only one writer at a time gets past that line.",
  noSleep:
    "the mirror is on the wire: read the page, wait for the wire, write it back. the wait is `await asyncio.sleep(0)` — between `page = self.entries` and `self.entries = page + [entry]`.",
  awaitOutside:
    "part of the read-wait-write sits outside the lock. the `await` is where another task gets in — so the read, the await and the write all go inside `async with self.lock:`.",
  noCount: "i need `def count(self):` that returns how many entries there are.",
  asyncCount: "count never waits, so keep it a plain `def count(self):` — the terminal calls it without `await`, and an async count would hand back a coroutine instead of a number.",
  noCountReturn: "count has to hand the number back: `return len(self.entries)`.",
};

const CH10_LOCK_DONE =
  "three entries, and the lock held for every one. only one writer gets between `async with` and the end of the block.\n\nnow let all ten sensors at it at once.\n\n||COMPLETE||";

const ch10Lock: StepBank = {
  intro:
    "ten sensors are about to write into one log at once, and i need a door on it that lets one writer through at a time. write `class SensorLog` — `__init__` gives it `self.lock = asyncio.Lock()` and `self.entries = []`. `async def record(self, entry)` does the wire's three moves inside `async with self.lock:` — `page = self.entries`, `await asyncio.sleep(0)`, `self.entries = page + [entry]`. and `def count(self)` returns `len(self.entries)`.",

  conceptFAQ: [
    {
      keywords: ["class", "blueprint", "instance", "object"],
      response: "a class is a blueprint. `class SensorLog:` says what every log holds and does. `SensorLog()` builds one — an instance — with its own attributes.",
    },
    {
      keywords: ["self"],
      response: "`self` is the instance the method was called on. `log.record(x)` runs record with `self` set to `log`, so `self.entries` is that log's own list.",
    },
    {
      keywords: ["__init__", "init", "constructor"],
      response: "`__init__` runs the moment you build an instance. it's where each log gets its own lock and list: `self.lock = asyncio.Lock()`, `self.entries = []`.",
    },
    {
      keywords: ["one thread", "why a lock", "why lock", "race", "thread"],
      response: "one task runs at a time — but a task hands over its turn at every `await`. record reads the page, then waits for the wire. while it waits, another task reads the same old page. the lock keeps everyone else out until the write lands.",
    },
    {
      keywords: ["async with", "lock", "mutex"],
      response: "`async with self.lock:` waits until nobody holds the lock, takes it, runs the block, and hands it back on the way out — even if something raises in there.",
    },
    {
      keywords: ["count", "len", "how many"],
      response: "`def count(self): return len(self.entries)`. no await in it, so nothing can interrupt it — it doesn't need the lock.",
    },
    {
      keywords: ["what do i do", "what should i do", "what now", "where do i start"],
      response: "`class SensorLog:` with `__init__`, an `async def record(self, entry)` that does the read, the wait and the write inside `async with self.lock:`, and `def count(self)`.",
    },
  ],

  outputPatterns: [
    {
      match: (out) => /<coroutine object|<bound method/.test(out),
      response: "the terminal printed a coroutine or a method instead of a number. count should be a plain `def count(self):` that returns `len(self.entries)`.",
    },
    {
      match: (out) => /^entries: (?!3$)\d+$/m.test(out),
      response: "the count is off — every record should add exactly one entry. `self.entries = page + [entry]` puts the new one on the end of the page you read.",
    },
  ],

  codePatterns: checkPatterns(lockCheck, LOCK_MESSAGES, CH10_LOCK_DONE),
  correctResponse: CH10_LOCK_DONE,

  genericWrong: [
    "not matching. the terminal records three entries, then needs `entries: 3`.",
    "check the class: `__init__` with the lock and the list, `record` under the lock, `count` returning the length.",
  ],

  rushDialogue: [],

  stuckResponses: [
    "```\nclass SensorLog:\n    def __init__(self):\n        self.lock = asyncio.Lock()\n        self.entries = []\n\n    async def record(self, entry):\n        async with self.lock:\n            page = self.entries\n            await asyncio.sleep(0)\n            self.entries = page + [entry]\n\n    def count(self):\n        return len(self.entries)\n```",
    "every method takes `self` first. the lock and the list belong to `self`, set in `__init__`.",
  ],

  deflections: ["later. if my mirror tears i'm walking reeves into a sweep team blind.", "focus. one log, one lock."],
};

// ── chapter-10:sweep ──

type SweepIssue = "noDef" | "sync" | "arity" | "loop" | "noGather" | "noAwait" | "noRecord" | "noPad" | "unguarded";

function sweepCheck(code: string): SweepIssue | null {
  const f = pyFn(code, "sweep");
  if (!f) return "noDef";
  if (!f.isAsync) return "sync";
  if (f.params.length !== 2) return "arity";
  if (!/\.\s*record\s*\(/.test(f.body)) return "noRecord";
  if (awaitsInLoop(f.body)) return "loop";
  if (!/\bgather\s*\(/.test(f.body)) return "noGather";
  if (!/\bawait\b[^\n]*\bgather\s*\(|\breturn\s+[^\n]*\bgather\s*\(/.test(f.body)) return "noAwait";
  if (!/\{[^{}\n]*:0?2d?\}|\.\s*zfill\s*\(/.test(f.raw)) return "noPad";
  const record = pyFn(code, "record");
  if (record && !lockSpansAwait(record.body)) return "unguarded";
  return null;
}

const SWEEP_MESSAGES: Record<SweepIssue, string> = {
  noDef: "i need `async def sweep(log, sensors):` — the log, and how many sensors write to it.",
  sync: "the terminal awaits the sweep, so it's `async def sweep(log, sensors):`.",
  arity: "two things go in: `async def sweep(log, sensors):`.",
  noRecord: "every sensor writes through the lock: `log.record(f\"sensor {i:02d}: clear\")`. touching `log.entries` directly skips the door.",
  loop:
    "awaiting each record inside a loop writes them one after another — the lock never gets tested. hand all ten to `asyncio.gather` so they really write at once.",
  noGather: "one `log.record(...)` per sensor, all handed to `asyncio.gather(*(...))`.",
  noAwait: "`await` the gather — otherwise sweep returns before a single sensor has written.",
  noPad: "the sensor numbers are two digits: `f\"sensor {i:02d}: clear\"` — `02d` pads with a zero.",
  unguarded:
    "record isn't holding the lock across its wait anymore. ten sensors at once is exactly when that matters — read, await and write all inside `async with self.lock:`.",
};

const CH10_SWEEP_DONE =
  "ten sensors, ten entries. they all hit the log at once and the lock let them through one at a time. not one write lost.\n\nnow reeves needs to read it while it's still moving.\n\n||COMPLETE||";

const ch10Sweep: StepBank = {
  intro:
    "all ten sensors report at the same moment, and not one report can go missing — a lost entry is a corridor i think is empty. write `async def sweep(log, sensors)`: one `log.record(f\"sensor {i:02d}: clear\")` per sensor, numbered from 1, all run together with `asyncio.gather`. await it, so sweep only returns once they've all written.",

  conceptFAQ: [
    {
      keywords: ["chapter 8", "same as", "again", "fan out", "fanout"],
      response: "the same fan-out as the breakers. the difference: there every breaker returned its own line. here all ten write into one growing list — that's what the lock is for.",
    },
    {
      keywords: ["without the lock", "no lock", "what goes wrong", "lost", "torn"],
      response: "without it, all ten read the empty page, all ten wait for the wire, all ten write back a page with only their own entry. the last one wins. nothing crashes — nine writes just vanish.",
    },
    {
      keywords: ["02", "two digits", "pad", "zero"],
      response: "a format spec: `f\"sensor {i:02d}: clear\"`. `02d` means a whole number, two digits wide, padded with zeros.",
    },
    {
      keywords: ["gather", "star", "*", "unpack"],
      response: "`await asyncio.gather(*(log.record(...) for i in range(1, sensors + 1)))` — the star unpacks the coroutines into separate arguments.",
    },
    {
      keywords: ["range", "from 1", "1 to 10"],
      response: "`range(1, sensors + 1)` — range stops before its end, so add one to reach sensor 10.",
    },
  ],

  outputPatterns: [
    {
      match: (out) => /mirror torn/.test(out) && /^entries: [1-9]$/m.test(out),
      response:
        "writes lost — that's the race. every sensor read the same old page while the others waited for the wire. record has to hold the lock across its whole read, wait and write.",
    },
    {
      match: (out) => /^entries: 0$/m.test(out),
      response: "nothing got written before the terminal counted. sweep has to `await` the gather, so it only returns once every sensor is done.",
    },
  ],

  codePatterns: checkPatterns(sweepCheck, SWEEP_MESSAGES, CH10_SWEEP_DONE),
  correctResponse: CH10_SWEEP_DONE,

  genericWrong: [
    "not matching. ten entries, then `mirror intact: no writes lost`.",
    "one record per sensor, all gathered at once, and the lock inside record does the protecting.",
  ],

  rushDialogue: ["sweep team's on the grid. ten writers, one door — now.", "hurry. gather them, await it, done."],

  stuckResponses: [
    "```\nasync def sweep(log, sensors):\n    await asyncio.gather(*(log.record(f\"sensor {i:02d}: clear\") for i in range(1, sensors + 1)))\n```",
    "the lock lives in record. sweep only has to start ten records at once and wait for them.",
  ],

  deflections: ["not now. the sweep team's moving.", "focus — ten sensors, nothing lost."],
};

// ── chapter-10:snapshot ──

type SnapshotIssue = "noDef" | "notMethod" | "async" | "live" | "inPlace" | "noSorted" | "noReturn";

function snapshotCheck(code: string): SnapshotIssue | null {
  const f = pyFn(code, "snapshot");
  if (!f) return "noDef";
  if (f.params[0] !== "self") return "notMethod";
  if (f.isAsync) return "async";
  if (/self\s*\.\s*entries\s*\.\s*sort\s*\(/.test(f.body)) return "inPlace";
  if (/\breturn\s+self\s*\.\s*entries\s*$/m.test(f.body)) return "live";
  if (!/\bsorted\s*\(/.test(f.body)) return "noSorted";
  if (!/\breturn\b/.test(f.body)) return "noReturn";
  return null;
}

const SNAPSHOT_MESSAGES: Record<SnapshotIssue, string> = {
  noDef: "i need a method on the log: `def snapshot(self):` inside `class SensorLog`.",
  notMethod: "snapshot belongs to the log — indent it inside the class, with `self` first: `def snapshot(self):`.",
  async: "snapshot never waits, so keep it a plain `def` — the terminal calls `log.snapshot()` without `await`.",
  inPlace:
    "`self.entries.sort()` rearranges the live log, and then you hand that same list out. whoever holds it can change the log itself. `return sorted(self.entries)` builds a new list instead.",
  live: "`return self.entries` hands out the live list — the terminal changes your copy and the log changes with it. return `sorted(self.entries)`, a new list.",
  noSorted: "the copy should come back sorted: `sorted(self.entries)` builds a new, ordered list and leaves the log alone.",
  noReturn: "snapshot has to hand the copy back: `return sorted(self.entries)`.",
};

const CH10_SNAPSHOT_DONE =
  "reeves has her copy. ten sensors, in order, and when the terminal scribbled on it the log didn't flinch.\n\nthe entry timestamps still look wrong. later.\n\n||COMPLETE||";

const ch10Snapshot: StepBank = {
  intro:
    "reeves needs to read the mirror while sensors are still writing — a frozen, ordered copy, never the live log. add `def snapshot(self)` to the class: `return sorted(self.entries)`. sorted builds a brand-new list. never hand out `self.entries` itself.",

  conceptFAQ: [
    {
      keywords: ["why not", "self.entries", "return the list", "live"],
      response: "that hands out the live list. whoever holds it can change the log — the terminal does exactly that, then takes a second snapshot. kira's encoder bug, pointed the other way.",
    },
    {
      keywords: ["sort", "sorted", "difference", ".sort"],
      response: "`sorted(x)` builds a new list and leaves x alone. `x.sort()` rearranges x itself and returns `None`.",
    },
    {
      keywords: ["lock", "need the lock", "await"],
      response: "no await in snapshot, so nothing can run in the middle of it. on one event loop, `sorted(self.entries)` sees the log whole — no lock needed.",
    },
    {
      keywords: ["why sort", "order"],
      response: "the order things finish in isn't something to lean on. sorting the copy gives the same output every run.",
    },
  ],

  outputPatterns: [
    {
      match: (out) => /TAMPERED/.test(out),
      response:
        "the tamper reached the log. snapshot handed out the live list, so when the terminal changed its copy it changed the log. `return sorted(self.entries)` — a new list nobody else can touch.",
    },
  ],

  codePatterns: checkPatterns(snapshotCheck, SNAPSHOT_MESSAGES, CH10_SNAPSHOT_DONE),
  correctResponse: CH10_SNAPSHOT_DONE,

  genericWrong: [
    "not matching. ten clear sensors in order, then `grid mirror: STABLE`.",
    "snapshot hands out a new sorted list — never `self.entries`.",
  ],

  rushDialogue: [],

  stuckResponses: ["```\n    def snapshot(self):\n        return sorted(self.entries)\n```", "indent it inside the class, under count."],

  deflections: ["mirror first. reeves is waiting on it.", "later — the copy, then everything else."],
};

// ── chapter-10:pulse ──

type PulseIssue = "noDef" | "sync" | "arity" | "split" | "noIncrement" | "noGather" | "noAwait";

function pulseCheck(code: string): PulseIssue | null {
  const f = pyFn(code, "pulse");
  if (!f) return "noDef";
  if (!f.isAsync) return "sync";
  if (f.params.length !== 3) return "arity";
  const all = maskPy(code);
  if (/\]\s*=(?!=)\s*\w+\s*\+\s*1\b/.test(all)) return "split";
  if (!/\+=\s*1\b/.test(all)) return "noIncrement";
  if (!/\bgather\s*\(/.test(f.body)) return "noGather";
  if (!/\bawait\b[^\n]*\bgather\s*\(|\breturn\s+[^\n]*\bgather\s*\(/.test(f.body)) return "noAwait";
  return null;
}

const PULSE_MESSAGES: Record<PulseIssue, string> = {
  noDef: "i need `async def pulse(counter, sensors, readings):`.",
  sync: "the terminal awaits it: `async def pulse(counter, sensors, readings):`.",
  arity: "three things go in: `async def pulse(counter, sensors, readings):`.",
  split:
    "the count reads the total, waits, then writes it back — every sensor reads the same number while the others wait, and pulses vanish. keep it one statement with no await inside: `counter[\"total\"] += 1`, then pause.",
  noIncrement: "each pulse adds one to the shared count: `counter[\"total\"] += 1`.",
  noGather: "one coroutine per sensor, all run with `asyncio.gather` — chapter 8's fan-out.",
  noAwait: "`await` the gather, or pulse returns before a single pulse is counted.",
};

const CH10_PULSE_DONE =
  "ten thousand. seventy-five hundred on the recount. every pulse landed and nothing needed a lock — the update never paused halfway.\n\ngrid image: complete.\n\n||COMPLETE||";

const ch10Pulse: StepBank = {
  intro:
    "every sensor fires a thousand pulses, and the mirror is only trusted if not one is lost in the count. write `async def pulse(counter, sensors, readings)`: one coroutine per sensor, gathered, each doing `counter[\"total\"] += 1` for every reading with `await asyncio.sleep(0)` after it. no lock — a statement with no await inside can't be interrupted.",

  conceptFAQ: [
    {
      keywords: ["why is", "safe", "no lock", "atomic", "+= 1"],
      response: "one task runs at a time, and a task only hands over its turn at an `await`. `counter[\"total\"] += 1` has no await in it, so nobody can step in halfway.",
    },
    {
      keywords: ["break", "lose", "torn", "split", "n + 1"],
      response: "split it across a pause — `n = counter[\"total\"]`, `await asyncio.sleep(0)`, `counter[\"total\"] = n + 1` — and every task reads the same n while the others wait. pulses vanish.",
    },
    {
      keywords: ["dict", "why a dict", "number", "counter"],
      response: "a number passed in is just a value — changing it inside does nothing outside. a dict is shared: every task changes the same `counter[\"total\"]`.",
    },
    {
      keywords: ["_", "underscore", "unused"],
      response: "`for _ in range(readings):` — `_` names a loop variable you never read. only the count matters.",
    },
    {
      keywords: ["helper", "inner", "sensor"],
      response: "an inner `async def sensor():` that loops the readings, then `await asyncio.gather(*(sensor() for _ in range(sensors)))`.",
    },
  ],

  outputPatterns: [
    {
      match: (out) => /grid image: TORN/.test(out) || /^readings: (?!10000$|7500$)\d+$/m.test(out),
      response:
        "pulses lost. somewhere the count reads the total, waits, and writes it back — and while it waits, the others read the same number. keep the update whole: `counter[\"total\"] += 1`, and put the await after it.",
    },
  ],

  codePatterns: checkPatterns(pulseCheck, PULSE_MESSAGES, CH10_PULSE_DONE),
  correctResponse: CH10_PULSE_DONE,

  genericWrong: [
    "not matching. `readings: 10000`, `grid image: COMPLETE`, then `readings: 7500` on the recount.",
    "each sensor adds one per reading — and the `+= 1` has to stay whole.",
  ],

  rushDialogue: ["recalibration sweep's coming. count them all.", "hurry — one coroutine per sensor, `+= 1`, pause, gather."],

  stuckResponses: [
    "```\nasync def pulse(counter, sensors, readings):\n    async def sensor():\n        for _ in range(readings):\n            counter[\"total\"] += 1\n            await asyncio.sleep(0)\n\n    await asyncio.gather(*(sensor() for _ in range(sensors)))\n```",
    "the await goes after the `+= 1`, never in the middle of it.",
  ],

  deflections: ["not now. a torn image is a lie, and i'm walking through it.", "count first."],
};

// ══════════════════════════════════════════════════════════════
//  Chapter 10.2 — COUNTDOWN CLOCK
// ══════════════════════════════════════════════════════════════

const CH10_2_SCAFFOLD_DONE =
  "hub terminal's up. ghost's countdown is on every screen in here. i'm not trusting any of it until i've done the math myself.\n\n||COMPLETE||";

const ch10_2Scaffold = scaffoldBank(
  "the hub's clock terminal is the only way to check ghost's countdown myself. wake it: print `Hello World`.",
  CH10_2_SCAFFOLD_DONE,
  { keywords: ["time", "datetime", "clock", "countdown", "timestamp"], response: "the timestamps come next step. wake the terminal first." },
  "terminal first. every second counts, and i don't trust ghost's seconds.",
);

// ── chapter-10.2:parse ──

const GHOST_FORMAT = "%Y-%m-%d %H:%M:%S";

type ParseIssue = "goLayout" | "noImport" | "moduleNotClass" | "noDef" | "arity" | "slicing" | "noStrptime" | "format" | "swallows" | "noReturn";

function parseCheck(code: string): ParseIssue | null {
  if (literals(code).some((s) => /2006-01-02/.test(s))) return "goLayout";
  if (!imports(code, "datetime")) return "noImport";
  const f = pyFn(code, "parse_ghost_time");
  if (!f) return "noDef";
  if (f.params.length !== 1) return "arity";
  if (!importsName(code, "datetime", "datetime") && /\bdatetime\s*\.\s*strptime\s*\(/.test(f.body)) return "moduleNotClass";
  if (!/\bstrptime\s*\(/.test(f.body)) return /\w\s*\[\s*-?\d*\s*:\s*-?\d*\s*\]|\.\s*split\s*\(/.test(f.body) ? "slicing" : "noStrptime";
  if (!literals(f.raw).includes(GHOST_FORMAT)) return "format";
  if (/^\s*except\b/m.test(f.body) || /\breturn\s+None\b/.test(f.body)) return "swallows";
  if (!/\breturn\b/.test(f.body)) return "noReturn";
  return null;
}

const PARSE_MESSAGES: Record<ParseIssue, string> = {
  goLayout: "`2006-01-02` is another language's way to write a layout. python uses % codes: `\"%Y-%m-%d %H:%M:%S\"`.",
  noImport: "the datetime class lives in a module of the same name: `from datetime import datetime` at the top.",
  noDef: "i need `def parse_ghost_time(s):` — it takes one stamp and returns a datetime.",
  arity: "one stamp goes in: `def parse_ghost_time(s):`.",
  moduleNotClass:
    "`import datetime` gives you the module, and the module has no strptime — the class inside it does. write `from datetime import datetime` and `datetime.strptime(...)` works.",
  slicing:
    "cutting the stamp up by position trusts it to be well-formed — ghost's clock doesn't deserve that. `datetime.strptime(s, \"%Y-%m-%d %H:%M:%S\")` checks every piece.",
  noStrptime: "parse it against a format: `datetime.strptime(s, \"%Y-%m-%d %H:%M:%S\")`.",
  format: "the format has to match the stamps exactly: `\"%Y-%m-%d %H:%M:%S\"` — year, month, day with dashes, a space, then hour, minute, second with colons.",
  swallows:
    "you're catching the error yourself. let strptime raise — the hub catches the ValueError and prints `bad stamp rejected`. a parser that returns None hands the caller a trap.",
  noReturn: "parse_ghost_time has to hand the datetime back: `return datetime.strptime(...)`.",
};

const CH10_2_PARSE_DONE =
  "two thirty in the morning — the breach. three ten this afternoon — the sweep team. and the garbled stamp bounced.\n\nnow how long have i got.\n\n||COMPLETE||";

const ch10_2Parse: StepBank = {
  intro:
    "the hub logs every event as a raw timestamp — i have to read them as real times before i can trust any of them. `from datetime import datetime`, then write `parse_ghost_time(s)` that returns `datetime.strptime(s, \"%Y-%m-%d %H:%M:%S\")`. a stamp that doesn't fit raises ValueError. let it.",

  conceptFAQ: [
    {
      keywords: ["%", "codes", "format", "%y", "%m", "%d", "%h"],
      response: "each % code is one piece: `%Y` four-digit year, `%m` month, `%d` day, `%H` hour 00 to 23, `%M` minute, `%S` second. the dashes, space and colons match as written.",
    },
    {
      keywords: ["slice", "split", "why not", "strptime"],
      response: "slicing trusts the stamp. strptime checks it — month 13, a slash where a dash goes — and raises instead of handing you garbage.",
    },
    {
      keywords: ["bad", "error", "valueerror", "raise", "except", "try"],
      response: "strptime raises ValueError on a stamp that doesn't fit. don't catch it — the hub does, and prints `bad stamp rejected`.",
    },
    {
      keywords: ["import", "from datetime", "module"],
      response: "the module and the class share a name. `from datetime import datetime` pulls the class out, so `datetime.strptime(...)` works.",
    },
    {
      keywords: ["print", "mar 15", "am", "pm", "display"],
      response: "the hub formats the times itself — your function only returns the datetime.",
    },
  ],

  outputPatterns: [
    {
      match: (out) => /Mar 15, 3:10 PM/.test(out) && !/bad stamp rejected/.test(out),
      response:
        "the two good stamps read fine, but the garbled one didn't bounce. something swallowed the error — let strptime raise, and the hub prints `bad stamp rejected` itself.",
    },
  ],

  codePatterns: checkPatterns(parseCheck, PARSE_MESSAGES, CH10_2_PARSE_DONE),
  correctResponse: CH10_2_PARSE_DONE,

  genericWrong: [
    "not matching. two times — `Mar 15, 2:30 AM`, `Mar 15, 3:10 PM` — then `bad stamp rejected`.",
    "strptime with `\"%Y-%m-%d %H:%M:%S\"`, and let a bad stamp raise.",
  ],

  rushDialogue: [],

  stuckResponses: [
    "```\nfrom datetime import datetime\n\n\ndef parse_ghost_time(s):\n    return datetime.strptime(s, \"%Y-%m-%d %H:%M:%S\")\n```",
    "no try, no except. the raise is the rejection.",
  ],

  deflections: ["reeves is right — trust arithmetic, not displays. parse first.", "later. the stamps."],
};

// ── chapter-10.2:deadline ──

type DeadlineIssue =
  | "noDeadline" | "replace" | "noTimedelta" | "positional" | "noImport" | "noRemaining" | "noExpired" | "noPad" | "noReturn";

function deadlineCheck(code: string): DeadlineIssue | null {
  const d = pyFn(code, "deadline");
  if (!d) return "noDeadline";
  if (/\.\s*replace\s*\(/.test(d.body)) return "replace";
  if (!/\btimedelta\s*\(/.test(d.body)) return "noTimedelta";
  if (/\btimedelta\s*\(\s*\w+\s*\)/.test(d.body)) return "positional";
  if (!importsName(code, "datetime", "timedelta") && !/\bdatetime\s*\.\s*timedelta\b/.test(maskPy(code))) return "noImport";
  const r = pyFn(code, "time_remaining");
  if (!r) return "noRemaining";
  if (!literals(r.raw).some((s) => s === "EXPIRED")) return "noExpired";
  if (!/\{[^{}\n]*:0?2d?\}/.test(r.raw) && !/\.\s*zfill\s*\(/.test(r.raw)) return "noPad";
  if (!/\breturn\b/.test(d.body)) return "noReturn";
  return null;
}

const DEADLINE_MESSAGES: Record<DeadlineIssue, string> = {
  noDeadline: "i need `def deadline(breach, hours):` — the breach plus that many hours.",
  replace:
    "changing the hour field breaks the moment it passes midnight — a breach at 10pm plus twelve hours isn't hour 34. add a duration: `breach + timedelta(hours=hours)`.",
  noTimedelta: "add a duration to the breach: `breach + timedelta(hours=hours)`.",
  positional: "`timedelta(hours)` with no name means days — its first slot is days. name it: `timedelta(hours=hours)`.",
  noImport: "timedelta lives next to datetime: `from datetime import datetime, timedelta`.",
  noRemaining: "i need `def time_remaining(now, dead):` too — how long is left, or EXPIRED.",
  noExpired: "once the deadline's passed, time_remaining returns `\"EXPIRED\"` — check `if dead - now <= timedelta(0):` first.",
  noPad: "the minutes are always two digits — `0h02m`, not `0h2m`. use `{minutes:02d}` in the f-string.",
  noReturn: "deadline has to hand the new time back: `return breach + timedelta(hours=hours)`.",
};

const CH10_2_DEADLINE_DONE =
  "two thirty this afternoon. five and a half hours from nine, two minutes from two twenty-eight. that's the real clock — mine.\n\n||COMPLETE||";

const ch10_2Deadline: StepBank = {
  intro:
    "twelve hours from the breach, the doors seal for good — i need the exact moment, and how long i've got at any point. `deadline(breach, hours)` returns `breach + timedelta(hours=hours)`. `time_remaining(now, dead)` returns `5h30m remaining` style — minutes always two digits — or `EXPIRED` once `dead - now` hits zero.",

  conceptFAQ: [
    {
      keywords: ["timedelta", "add hours", "duration", "add"],
      response: "a timedelta is a length of time. `breach + timedelta(hours=12)` is twelve hours later — it rolls over midnight and month ends for you.",
    },
    {
      keywords: ["gap", "subtract", "difference", "between"],
      response: "subtract them: `dead - now` is a timedelta. if it's `<= timedelta(0)`, the deadline's passed.",
    },
    {
      keywords: ["hours and minutes", "split", "divmod", "330", "total_seconds", "minutes"],
      response: "`int(remaining.total_seconds() // 60)` is whole minutes — 330 for five and a half hours. `divmod(330, 60)` gives `(5, 30)`.",
    },
    {
      keywords: ["02", "two digits", "pad", "zero"],
      response: "`f\"{hours}h{minutes:02d}m remaining\"` — `02d` pads the minutes to two digits.",
    },
    {
      keywords: ["expired", "passed", "negative"],
      response: "check first: `if remaining <= timedelta(0): return \"EXPIRED\"`. a negative timedelta would print as something like `-1 day, 23:30:00`.",
    },
  ],

  outputPatterns: [
    {
      match: (out) => /^Mar (2[0-9]|1[6-9]|3[01]), /m.test(out) || /^Mar 27/m.test(out),
      response: "the deadline landed days away, not hours. `timedelta(hours)` without the name means days — write `timedelta(hours=hours)`.",
    },
    {
      match: (out) => /\dh\dm remaining/.test(out),
      response: "the minutes need two digits — `0h02m`, not `0h2m`. `{minutes:02d}` in the f-string.",
    },
    {
      match: (out) => /-\d|day/.test(out) && !/EXPIRED/.test(out),
      response: "after the deadline the gap goes negative. check `if remaining <= timedelta(0): return \"EXPIRED\"` before formatting anything.",
    },
    {
      match: (out) => /\d+\.\d+/.test(out),
      response: "there's a fraction in the time. turn it into whole minutes first — `int(remaining.total_seconds() // 60)` — then split it with `divmod`.",
    },
  ],

  codePatterns: checkPatterns(deadlineCheck, DEADLINE_MESSAGES, CH10_2_DEADLINE_DONE),
  correctResponse: CH10_2_DEADLINE_DONE,

  genericWrong: [
    "not matching. `Mar 15, 2:30 PM`, then three times remaining with one EXPIRED, then `1h30m remaining`.",
    "add a timedelta for the deadline; subtract for what's left.",
  ],

  rushDialogue: ["the clock's ticking — literally. add, subtract, format.", "hurry. timedelta in, timedelta out."],

  stuckResponses: [
    "```\ndef deadline(breach, hours):\n    return breach + timedelta(hours=hours)\n\n\ndef time_remaining(now, dead):\n    remaining = dead - now\n    if remaining <= timedelta(0):\n        return \"EXPIRED\"\n    hours, minutes = divmod(int(remaining.total_seconds() // 60), 60)\n    return f\"{hours}h{minutes:02d}m remaining\"\n```",
    "`from datetime import datetime, timedelta` — both, on one line.",
  ],

  deflections: ["not now. i need the real deadline, not ghost's.", "math first."],
};

// ── chapter-10.2:log ──

type LogIssue = "noDef" | "arity" | "noEmpty" | "noParse" | "prints" | "noNewline" | "noBracket" | "float" | "noReturn";

function logCheck(code: string): LogIssue | null {
  const f = pyFn(code, "format_log");
  if (!f) return "noDef";
  if (f.params.length !== 2) return "arity";
  if (!/\bif\s+not\s+(events|times)\b|\blen\s*\(\s*(events|times)\s*\)\s*(==|<)\s*[01]\b/.test(f.body)) return "noEmpty";
  if (!/\bparse_ghost_time\s*\(/.test(f.body)) return "noParse";
  if (/\bprint\s*\(/.test(f.body) && !/\breturn\s+\S/.test(f.body)) return "prints";
  const lits = literals(f.raw);
  if (!lits.some((s) => /\[\+/.test(s))) return "noBracket";
  if (!lits.some((s) => /\\n/.test(s))) return "noNewline";
  if (/total_seconds\s*\(\s*\)\s*\/(?!\/)/.test(f.body) && !/\bint\s*\(/.test(f.body)) return "float";
  if (!/\breturn\b/.test(f.body)) return "noReturn";
  return null;
}

const LOG_MESSAGES: Record<LogIssue, string> = {
  noDef: "i need `def format_log(events, times):` — the events and their stamps, side by side.",
  arity: "two lists go in: `def format_log(events, times):`.",
  noEmpty: "an empty log has no first time to measure from — `times[0]` would raise. start with `if not events: return \"\"`.",
  noParse: "parse every stamp with your own `parse_ghost_time` — the first one is the start, the rest are measured against it.",
  prints: "you're printing inside format_log. the hub prints what you return — build the text and `return` it.",
  noBracket: "each line reads `[+Nm] event`: `f\"[+{minutes}m] {event}\\n\"`.",
  noNewline: "each line needs a `\\n` on the end — the hub prints the whole text in one go.",
  float: "plain `/` leaves a fraction — `8.5`. round down to whole minutes: `int(seconds // 60)`.",
  noReturn: "format_log has to hand the text back: `return \"\".join(lines)`.",
};

const CH10_2_LOG_DONE =
  "there. shaft at plus forty-five, floor two at plus two twenty-five. three hours between them. that climb took me twenty minutes.\n\nsomeone moved the clock while i was in the walls.\n\n||COMPLETE||";

const ch10_2Log: StepBank = {
  intro:
    "the hub's raw log hides the gaps — laid out as minutes since the first event, a stolen hour shows up at a glance. write `format_log(events, times)`: if there are no events return `\"\"`; otherwise parse `times[0]` as the start and give each event a line `[+Nm] event` with a `\\n`, N in whole minutes, rounded down.",

  conceptFAQ: [
    {
      keywords: ["two lists", "together", "zip", "pair"],
      response: "`for event, stamp in zip(events, times):` hands you each event with its own stamp.",
    },
    {
      keywords: ["whole minutes", "round", "floor", "8.5", "minutes"],
      response: "`(t - start).total_seconds()` is seconds — 510.0 for eight and a half minutes. `// 60` rounds down to 8.0, `int(...)` makes it 8.",
    },
    {
      keywords: ["build", "text", "join", "string"],
      response: "collect each line in a list, then `\"\".join(lines)` glues them into one string.",
    },
    {
      keywords: ["empty", "no events", "nothing"],
      response: "`if not events: return \"\"` first — an empty list is false, and there's no start to measure from.",
    },
  ],

  outputPatterns: [
    {
      match: (out) => /\[\+\d+\.\d+m\]/.test(out),
      response: "the minutes have a fraction — round them down to whole ones: `int((t - start).total_seconds() // 60)`.",
    },
    {
      match: (out) => /m\] [^\n]*\[\+/.test(out),
      response: "the lines are running together. put `\\n` on the end of each one.",
    },
    {
      match: (out) => /\[\+0m\] cell breach/.test(out) && !/grid tap/.test(out),
      response: "the first log came out, then something stopped. check the second log measures from its own first stamp, and that an empty log returns `\"\"`.",
    },
  ],

  codePatterns: checkPatterns(logCheck, LOG_MESSAGES, CH10_2_LOG_DONE),
  correctResponse: CH10_2_LOG_DONE,

  genericWrong: [
    "not matching. each line is `[+Nm] event`, N in whole minutes since the first stamp.",
    "parse the first stamp once, measure every other one against it.",
  ],

  rushDialogue: [],

  stuckResponses: [
    "```\ndef format_log(events, times):\n    if not events:\n        return \"\"\n    start = parse_ghost_time(times[0])\n    lines = []\n    for event, stamp in zip(events, times):\n        minutes = int((parse_ghost_time(stamp) - start).total_seconds() // 60)\n        lines.append(f\"[+{minutes}m] {event}\\n\")\n    return \"\".join(lines)\n```",
    "whole minutes, rounded down, and a newline after every line.",
  ],

  deflections: ["later. something's wrong with these gaps.", "the log first."],
};

// ══════════════════════════════════════════════════════════════
//  Chapter 11 — CONTACT RETRIEVAL
// ══════════════════════════════════════════════════════════════

const CH11_SCAFFOLD_DONE =
  "uplink's up. ferryman's manifest is sitting on the dead-drop relay. let's go get it.\n\n||COMPLETE||";

const ch11Scaffold = scaffoldBank(
  "the building's uplink is my only way to reach the safe house's dead drop. bring it up: print `Hello World`.",
  CH11_SCAFFOLD_DONE,
  { keywords: ["json", "relay", "manifest", "http", "network"], response: "the manifest comes next step. bring the uplink up first." },
  "uplink first. the relay won't wait.",
);

// ── chapter-11:location ──

type LocationIssue = "noImport" | "noDataclassImport" | "noClass" | "notDataclass" | "fields" | "noDef" | "load" | "noLoads" | "swallows" | "noReturn";

function locationCheck(code: string): LocationIssue | null {
  if (!imports(code, "json")) return "noImport";
  const cls = pyClass(code, "Location");
  if (!cls) return "noClass";
  if (isDataclass(code, "Location")) {
    if (!imports(code, "dataclasses")) return "noDataclassImport";
    if (!/^\s*type\s*:/m.test(cls) || !/^\s*address\s*:/m.test(cls)) return "fields";
  } else if (!/^\s*def\s+__init__\b/m.test(cls)) {
    return "notDataclass";
  } else if (!/\bself\s*\.\s*address\b/.test(cls)) {
    return "fields";
  }
  return locationRest(code);
}

function locationRest(code: string): LocationIssue | null {
  const f = pyFn(code, "parse_location");
  if (!f) return "noDef";
  if (/\bjson\s*\.\s*load\s*\(/.test(f.body)) return "load";
  if (!/\bjson\s*\.\s*loads\s*\(/.test(f.body)) return "noLoads";
  if (/^\s*except\b/m.test(f.body)) return "swallows";
  if (!/\breturn\b/.test(f.body)) return "noReturn";
  return null;
}

const LOCATION_MESSAGES: Record<LocationIssue, string> = {
  noImport: "`json.loads` lives in the json module — `import json` at the top.",
  noDataclassImport: "`@dataclass` has to be imported: `from dataclasses import dataclass`.",
  noClass: "i need a class for the record: `@dataclass` then `class Location:` with `type: str` and `address: str`.",
  notDataclass: "put `@dataclass` on the line above `class Location:` — it writes the `__init__` for you from the fields.",
  fields: "the Location has two fields, named like the json keys: `type: str` and `address: str`, indented under the class.",
  noDef: "i need `def parse_location(data):` — text in, Location out.",
  load: "`json.load` reads from a file. the frame is already text — `json.loads(data)`, with the s.",
  noLoads: "decode the text first: `d = json.loads(data)` gives you a dict.",
  swallows: "don't catch the decode error — the terminal catches it and prints `corrupt frame rejected`. a corrupt frame should raise.",
  noReturn: "parse_location has to hand the record back: `return Location(type=d[\"type\"], address=d[\"address\"])`.",
};

const CH11_LOCATION_DONE =
  "rell foundry, district seven. a real record now, not a string — and the garbled frame got thrown out at the door.\n\n||COMPLETE||";

const ch11Location: StepBank = {
  intro:
    "the safe house sends its addresses as raw text — i need each one as a real record i can check, and garbled frames thrown out. `import json`, `from dataclasses import dataclass`. a `@dataclass class Location` with `type: str` and `address: str`. then `parse_location(data)`: `d = json.loads(data)`, `return Location(type=d[\"type\"], address=d[\"address\"])`. a corrupt frame raises on its own.",

  conceptFAQ: [
    {
      keywords: ["json.loads", "loads", "decode", "json"],
      response: "`json.loads(text)` turns json into plain python — an object becomes a dict, an array a list, `true` becomes `True`.",
    },
    {
      keywords: ["dataclass", "decorator", "@"],
      response: "`@dataclass` is a decorator — a line above a class that adds to it. list the fields with their types and python writes the `__init__` for you.",
    },
    {
      keywords: ["why not", "dict", "keep the dict"],
      response: "a dict takes any key, typo or not. a Location has exactly two fields, and a typo like `loc.adress` fails loudly.",
    },
    {
      keywords: ["broken", "corrupt", "error", "except", "try"],
      response: "`json.loads` raises `json.JSONDecodeError` — a kind of ValueError. the terminal catches it. you don't need a try.",
    },
    {
      keywords: ["get", ".get", "missing key"],
      response: "`d[\"address\"]` raises if the key's missing — that's what you want for a required field. `.get` would quietly give you None.",
    },
  ],

  outputPatterns: [
    {
      match: (out) => /Rell Foundry/.test(out) && !/corrupt frame rejected/.test(out),
      response: "the good frame decoded, but the corrupt one didn't bounce. something swallowed the error — let `json.loads` raise.",
    },
    {
      match: (out) => /None -> None/.test(out),
      response: "the fields came out empty. the json keys are `\"type\"` and `\"address\"` — read them with `d[\"type\"]`, `d[\"address\"]`.",
    },
  ],

  codePatterns: checkPatterns(locationCheck, LOCATION_MESSAGES, CH11_LOCATION_DONE),
  correctResponse: CH11_LOCATION_DONE,

  genericWrong: [
    "not matching. `backup -> Unit 6, Rell Foundry, District 7`, then `corrupt frame rejected`.",
    "json.loads the text, build a Location from the two keys, and let a broken frame raise.",
  ],

  rushDialogue: [],

  stuckResponses: [
    "```\nimport json\nfrom dataclasses import dataclass\n\n\n@dataclass\nclass Location:\n    type: str\n    address: str\n\n\ndef parse_location(data):\n    d = json.loads(data)\n    return Location(type=d[\"type\"], address=d[\"address\"])\n```",
    "the decorator goes on its own line, straight above the class.",
  ],

  deflections: ["the manifest's nested. reeves says model it exactly. let's start with one address.", "later — one record first."],
};

// ── chapter-11:manifest ──

type ManifestIssue = "noContact" | "noManifest" | "notDataclass" | "noDef" | "noLoads" | "star" | "noBuild" | "noReturn";

function manifestCheck(code: string): ManifestIssue | null {
  if (!pyClass(code, "Contact")) return "noContact";
  if (!pyClass(code, "Manifest")) return "noManifest";
  if (!isDataclass(code, "Contact") || !isDataclass(code, "Manifest")) return "notDataclass";
  const f = pyFn(code, "parse_manifest");
  if (!f) return "noDef";
  if (!/\bjson\s*\.\s*loads\s*\(/.test(f.body)) return "noLoads";
  if (/\bManifest\s*\(\s*\*\*/.test(f.body)) return "star";
  if (!/\bLocation\s*\(/.test(f.body) && !/\bparse_location\b/.test(f.body)) return "noBuild";
  if (!/\breturn\b/.test(f.body)) return "noReturn";
  return null;
}

const MANIFEST_MESSAGES: Record<ManifestIssue, string> = {
  noContact: "i need `@dataclass class Contact` with `name: str` and `locations: list[Location]`.",
  noManifest: "i need `@dataclass class Manifest` with `contact: Contact` and `verified: bool`.",
  notDataclass: "both new classes need `@dataclass` on the line above them.",
  noDef: "i need `def parse_manifest(data):` — the whole manifest text in, a Manifest out.",
  noLoads: "one `json.loads(data)` decodes the whole manifest into nested dicts and lists.",
  star:
    "`Manifest(**d)` passes the inner dicts straight through — `contact` stays a dict, and `m.contact.name` fails. json.loads only knows dicts and lists. build each level yourself.",
  noBuild: "the locations are still dicts. make a Location from each: `[Location(type=x[\"type\"], address=x[\"address\"]) for x in c[\"locations\"]]`.",
  noReturn: "parse_manifest has to hand the tree back: `return Manifest(contact=..., verified=d[\"verified\"])`.",
};

const CH11_MANIFEST_DONE =
  "ferryman. verified. pier nine first, rell foundry as the backup. the whole manifest, one read.\n\nnow pull the live one off the relay.\n\n||COMPLETE||";

const ch11Manifest: StepBank = {
  intro:
    "ferryman's manifest holds a contact and every place to meet — i need all of it in one read. two more dataclasses: `Contact` (`name: str`, `locations: list[Location]`) and `Manifest` (`contact: Contact`, `verified: bool`). `parse_manifest(data)`: one `json.loads`, then build the tree yourself — Locations, a Contact around them, a Manifest around that.",

  conceptFAQ: [
    {
      keywords: ["nested", "inside", "model", "tree"],
      response: "a dataclass inside a dataclass. Manifest has a `contact: Contact` field, Contact has `locations: list[Location]` — the same shape as the json.",
    },
    {
      keywords: ["fill", "automatically", "doesn't json", "classes for me"],
      response: "json.loads only makes dicts and lists. `d[\"contact\"]` is a dict — you turn it into a Contact yourself.",
    },
    {
      keywords: ["list of", "locations", "comprehension", "loop"],
      response: "`[Location(type=x[\"type\"], address=x[\"address\"]) for x in c[\"locations\"]]` — one Location per dict.",
    },
    {
      keywords: ["true", "lowercase", "verified", "bool"],
      response: "the terminal writes `verified` back out the way json spells it. keep it the real bool json.loads gave you — `d[\"verified\"]`.",
    },
    {
      keywords: ["list[", "annotation", "type hint"],
      response: "`locations: list[Location]` says what the list holds. python won't check it, but every reader will use it.",
    },
  ],

  outputPatterns: [
    {
      match: (out) => /verified: "/.test(out),
      response: "`verified` came out as text. keep the bool json.loads gave you — `verified=d[\"verified\"]`, no quotes, no str().",
    },
  ],

  codePatterns: checkPatterns(manifestCheck, MANIFEST_MESSAGES, CH11_MANIFEST_DONE),
  correctResponse: CH11_MANIFEST_DONE,

  genericWrong: [
    "not matching. contact, verified, then both locations as `type -> address`.",
    "one json.loads, then Locations, a Contact, a Manifest — built by hand.",
  ],

  rushDialogue: [],

  stuckResponses: [
    "```\n@dataclass\nclass Contact:\n    name: str\n    locations: list[Location]\n\n\n@dataclass\nclass Manifest:\n    contact: Contact\n    verified: bool\n\n\ndef parse_manifest(data):\n    d = json.loads(data)\n    c = d[\"contact\"]\n    locations = [Location(type=x[\"type\"], address=x[\"address\"]) for x in c[\"locations\"]]\n    return Manifest(contact=Contact(name=c[\"name\"], locations=locations), verified=d[\"verified\"])\n```",
    "Location has to be defined above Contact — python reads the annotation when it builds the class.",
  ],

  deflections: ["the audit sweep's in sector four. decode it before it reaches us.", "later. the manifest."],
};

// ── chapter-11:fetch ──

type FetchIssue = "otherClient" | "noImport" | "noDef" | "noGet" | "noStatus" | "returnsNone" | "noRaise" | "valueError" | "noParse";

function fetchCheck(code: string): FetchIssue | null {
  const m = maskPy(code);
  if (/\b(requests|urllib|http\.client|fetch)\b/.test(m.replace(/^\s*import\s+relay\b.*$/m, ""))) return "otherClient";
  if (!/^\s*(import\s+relay\b|from\s+relay\s+import\b)/m.test(m)) return "noImport";
  const f = pyFn(code, "fetch_manifest");
  if (!f) return "noDef";
  if (!/\brelay\s*\.\s*get\s*\(/.test(f.body)) return "noGet";
  if (!/\bstatus_code\b|\.\s*ok\b/.test(f.body)) return "noStatus";
  if (/\breturn\s+None\b/.test(f.body)) return "returnsNone";
  if (!/\braise\b/.test(f.body)) return "noRaise";
  if (/\braise\s+(ValueError|KeyError|TypeError)\b/.test(f.body)) return "valueError";
  if (!/\bparse_manifest\s*\(/.test(f.body)) return "noParse";
  return null;
}

const FETCH_MESSAGES: Record<FetchIssue, string> = {
  otherClient: "there's no open internet from this closet — only the relay. `import relay` and `relay.get(url)`.",
  noImport: "the relay network ships as a module: `import relay` at the top.",
  noDef: "i need `def fetch_manifest(url):` — a url in, a Manifest out.",
  noGet: "ask the relay: `with relay.get(url) as resp:`.",
  noStatus:
    "a dead relay still answers — with a 503 and an empty body. `relay.get` only raises when nobody answers at all. check `resp.status_code` before you trust the body.",
  returnsNone: "returning None on a bad status hands the caller a trap. raise: `raise ConnectionError(f\"relay returned {resp.status_code}\")`.",
  noRaise: "when the status isn't 200, raise: `raise ConnectionError(f\"relay returned {resp.status_code}\")`.",
  valueError: "a dead relay is a connection problem, not a bad value — `raise ConnectionError(...)`. the terminal treats it like any network failure.",
  noParse: "the body is step 2's job: `return parse_manifest(resp.text)`.",
};

const CH11_FETCH_DONE =
  "manifest's down. ferryman, two locations. and when the relay was dead, we knew it was dead — no empty manifest pretending to be real.\n\n||COMPLETE||";

const ch11Fetch: StepBank = {
  intro:
    "the manifest sits on a dead-drop relay across the network — i have to pull it down, and know a dead relay when i hit one. `import relay`. `fetch_manifest(url)`: `with relay.get(url) as resp:` — if `resp.status_code` isn't 200, `raise ConnectionError(f\"relay returned {resp.status_code}\")`; otherwise `return parse_manifest(resp.text)`.",

  conceptFAQ: [
    {
      keywords: ["503", "no error", "didn't raise", "status"],
      response: "`relay.get` only raises when nobody answers. a relay that answers 503 answered — check `resp.status_code` yourself.",
    },
    {
      keywords: ["with", "close", "as resp"],
      response: "`with relay.get(url) as resp:` closes the response when the block ends — on the return, on the raise, any way out.",
    },
    {
      keywords: ["which error", "raise", "connectionerror", "exception"],
      response: "`ConnectionError` — python's own error for a failed connection. the terminal catches it like any network failure.",
    },
    {
      keywords: ["response", "text", "json()", "body"],
      response: "`resp.status_code` is the status, `resp.text` the body as a string, `resp.json()` the body decoded. parse_manifest already takes text.",
    },
    {
      keywords: ["requests", "library", "real"],
      response: "relay is shaped like python's requests library — `requests.get(url)` gives you the same status_code, text and json(). learn this one, you know that one.",
    },
  ],

  outputPatterns: [
    {
      match: (out) => /locations: 2/.test(out) && !/dead relay rejected/.test(out),
      response: "the live relay worked, but the dead one slipped through. a 503 isn't an exception on its own — check `resp.status_code` and raise `ConnectionError`.",
    },
  ],

  codePatterns: checkPatterns(fetchCheck, FETCH_MESSAGES, CH11_FETCH_DONE),
  correctResponse: CH11_FETCH_DONE,

  genericWrong: [
    "not matching. `contact: FERRYMAN`, `locations: 2`, then `dead relay rejected`.",
    "get it, check the status, raise on a dead relay, parse the text.",
  ],

  rushDialogue: ["audit sweep's coming down the hall. pull it now.", "hurry — get, check the status, parse."],

  stuckResponses: [
    "```\nimport relay\n\n\ndef fetch_manifest(url):\n    with relay.get(url) as resp:\n        if resp.status_code != 200:\n            raise ConnectionError(f\"relay returned {resp.status_code}\")\n        return parse_manifest(resp.text)\n```",
    "a 503 is an answer, not an exception. you have to look.",
  ],

  deflections: ["ghost just logged the request. pull it before anyone traces it.", "not now. the relay."],
};

// ── chapter-11:validate ──

type ValidateIssue = "noDef" | "arity" | "prints" | "returnsBool" | "blacklist" | "noLoop" | "noRaise" | "quotes" | "message";

function validateCheck(code: string): ValidateIssue | null {
  const f = pyFn(code, "validate_location");
  if (!f) return "noDef";
  if (f.params.length !== 2) return "arity";
  if (/\bprint\s*\(/.test(f.body)) return "prints";
  if (/\breturn\s+(True|False)\b/.test(f.body) && !/\braise\b/.test(f.body)) return "returnsBool";
  if (literals(f.raw).some((s) => /District 4|Corvin|Warehouse/.test(s))) return "blacklist";
  if (!new RegExp(`\\bin\\s+${f.params[1]}\\b`).test(f.body)) return "noLoop";
  if (!/\braise\b/.test(f.body)) return "noRaise";
  if (/\{\s*\w+\.address\s*!r\s*\}/.test(f.raw) || /'\{\s*\w+\.address\s*\}'/.test(f.raw)) return "quotes";
  if (!literals(f.raw).some((s) => /is outside safe districts - possible tamper/.test(s))) return "message";
  return null;
}

const VALIDATE_MESSAGES: Record<ValidateIssue, string> = {
  noDef: "i need `def validate_location(loc, safe_districts):`.",
  arity: "two things go in: `def validate_location(loc, safe_districts):`.",
  prints: "you're printing inside validate. raise instead — the terminal decides what to print, and it can't tell a printed warning from a clean address.",
  returnsBool: "returning True or False makes the caller remember to check. raise a ValueError on a tampered address — a clean one just returns.",
  blacklist:
    "you're checking for the one bad district you've seen. vasik picks a new one next time. check against the safe list: an address is clean only if a safe district is in it.",
  noLoop: "check the address against every safe district: `any(d in loc.address for d in safe_districts)`.",
  noRaise: "nothing matched means tampered: `raise ValueError(...)`.",
  quotes: "the log wants double quotes round the address. `!r` and `'...'` give single ones — write `\"{loc.address}\"` inside a single-quoted f-string.",
  message: "the message is exact: `f'address \"{loc.address}\" is outside safe districts - possible tamper'` — a plain hyphen.",
};

const CH11_VALIDATE_DONE =
  "rejected. pier nine became a warehouse in district four somewhere between ferryman and me. the backup's clean — rell foundry.\n\nwe stop trusting this network. completely.\n\n||COMPLETE||";

const ch11Validate: StepBank = {
  intro:
    "vasik owns this network — before i walk anywhere, every address gets checked against the districts i know are safe. `validate_location(loc, safe_districts)`: if any safe district is in the address, just return. otherwise `raise ValueError(f'address \"{loc.address}\" is outside safe districts - possible tamper')`.",

  conceptFAQ: [
    {
      keywords: ["any", "check", "list", "contains", "in"],
      response: "`any(d in loc.address for d in safe_districts)` is true if at least one safe district is inside the address. `in` between two strings asks: is this text inside that one?",
    },
    {
      keywords: ["nothing matches", "tamper", "after"],
      response: "nothing matched means the address was rewritten. raise the ValueError with the exact message — the terminal prints it.",
    },
    {
      keywords: ["quotes", "double", "!r", "repr"],
      response: "the log shows the address in double quotes. single quotes outside the f-string, double inside: `f'address \"{loc.address}\" is ...'`.",
    },
    {
      keywords: ["why raise", "print", "return false"],
      response: "your function only says clean or not, and why. the caller decides what happens next — print it, reroute, abort.",
    },
    {
      keywords: ["return", "clean", "none"],
      response: "a clean address just returns — no value needed. falling off the end of a function returns None, and the terminal reads that as clear.",
    },
  ],

  outputPatterns: [
    {
      match: (out) => /primary CLEAR: Warehouse/.test(out),
      response: "the tampered address got through. district four isn't on the safe list — if no safe district is in the address, raise.",
    },
    {
      match: (out) => /REJECT: address '/.test(out),
      response: "the address is in single quotes. the log wants double: `f'address \"{loc.address}\" is outside safe districts - possible tamper'`.",
    },
    {
      match: (out) => /REJECT:/.test(out) && !/is outside safe districts - possible tamper/.test(out),
      response: "the reject fired, but the message is off. exactly: `address \"...\" is outside safe districts - possible tamper`, with a plain hyphen.",
    },
  ],

  codePatterns: checkPatterns(validateCheck, VALIDATE_MESSAGES, CH11_VALIDATE_DONE),
  correctResponse: CH11_VALIDATE_DONE,

  genericWrong: [
    "not matching. the primary gets rejected with the full message, the backup and the pier come back clear.",
    "check the address against the safe list, raise when nothing matches.",
  ],

  rushDialogue: ["he's rewriting it while we watch. verify it now.", "hurry — any safe district, or raise."],

  stuckResponses: [
    "```\ndef validate_location(loc, safe_districts):\n    if not any(d in loc.address for d in safe_districts):\n        raise ValueError(f'address \"{loc.address}\" is outside safe districts - possible tamper')\n```",
    "single quotes around the f-string, double quotes around the address inside it.",
  ],

  deflections: ["vasik's watching this channel. check the address.", "not now. one wrong street and we're in district four."],
};

// ── Registry ──

export const PYTHON_ACT4_BANKS: Record<string, StepBank> = {
  "chapter-10:scaffold": ch10Scaffold,
  "chapter-10:lock": ch10Lock,
  "chapter-10:sweep": ch10Sweep,
  "chapter-10:snapshot": ch10Snapshot,
  "chapter-10:pulse": ch10Pulse,
  "chapter-10.2:scaffold": ch10_2Scaffold,
  "chapter-10.2:parse": ch10_2Parse,
  "chapter-10.2:deadline": ch10_2Deadline,
  "chapter-10.2:log": ch10_2Log,
  "chapter-11:scaffold": ch11Scaffold,
  "chapter-11:location": ch11Location,
  "chapter-11:manifest": ch11Manifest,
  "chapter-11:fetch": ch11Fetch,
  "chapter-11:validate": ch11Validate,
};

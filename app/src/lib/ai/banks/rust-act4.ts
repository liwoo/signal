// ── Maya's answer banks · Rust · Act IV (Ch 10 SENSOR SWEEP, Ch 10.2, Ch 11) ──
// Same story beats and stakes as the other languages' banks, teaching Rust and
// agreeing with src/data/challenges/rust/act-4.ts. Offline, the engine grades
// by these codePatterns: each step's check returns the first thing wrong (or
// null), and null is the ||COMPLETE|| pattern — so the reference solutions
// complete and the hardcoded shortcuts get their targeted line instead.
// Voice rule: every `!` (println!, macros) lives inside backticks.

import type { CodePattern, StepBank } from "./types";
import { maskRs, matchClose, noComments, scaffoldPatterns, SCAFFOLD_GENERIC, splitArgs, stringsOf } from "./rust-read";

// ══════════════════════════════════════════════════════════════
//  Reading Act IV Rust — structs, methods, locks, parsing, json
// ══════════════════════════════════════════════════════════════

interface Fn {
  params: string;
  ret: string | null;
  /** Body with comments removed and string contents blanked. */
  body: string;
  /** Body with comments removed, strings kept. */
  raw: string;
}

/** `fn name(…) -> ret { body }` anywhere in the file — free functions and methods alike. */
function fnNamed(code: string, name: string): Fn | null {
  const masked = maskRs(code);
  const raw = noComments(code);
  const m = new RegExp(`\\bfn\\s+${name}\\s*(?:<[^>{(]*>)?\\s*\\(`).exec(masked);
  if (!m) return null;
  const open = m.index + m[0].length - 1;
  const close = matchClose(masked, open);
  const brace = masked.indexOf("{", close);
  if (brace === -1) return null;
  const ret = masked.slice(close, brace).match(/->\s*([\s\S]+?)\s*$/)?.[1]?.trim() ?? null;
  const end = matchClose(masked, brace);
  return {
    params: masked.slice(open + 1, close - 1).trim(),
    ret,
    body: masked.slice(brace + 1, end - 1),
    raw: raw.slice(brace + 1, end - 1),
  };
}

/** The `{ … }` of `struct Name`, masked — or null. */
function structBody(code: string, name: string): string | null {
  const masked = maskRs(code);
  const m = new RegExp(`\\bstruct\\s+${name}\\b[^{;(]*\\{`).exec(masked);
  if (!m) return null;
  const open = m.index + m[0].length - 1;
  return masked.slice(open + 1, matchClose(masked, open) - 1);
}

/** Everything but `fn main` — what the harness keeps of the player's file. */
function withoutMain(code: string): string {
  const masked = maskRs(code);
  const m = /\bfn\s+main\s*\(\s*\)[^{]*\{/.exec(masked);
  if (!m) return masked;
  const end = matchClose(masked, m.index + m[0].length - 1);
  return masked.slice(0, m.index) + masked.slice(end);
}

interface Span {
  start: number;
  end: number;
  inner: string;
}

/** Every `spawn(...)` call: where it sits and the closure inside it. */
function spawnCalls(src: string): Span[] {
  const out: Span[] = [];
  for (const m of src.matchAll(/\bspawn\s*\(/g)) {
    const open = m.index! + m[0].length - 1;
    const end = matchClose(src, open);
    out.push({ start: m.index!, end, inner: src.slice(open + 1, end - 1) });
  }
  return out;
}

/** Bodies of every `for … in … { }` loop. */
function forBodies(src: string): string[] {
  const out: string[] = [];
  for (const m of src.matchAll(/\bfor\b[^{;]*?\bin\b[^{;]*\{/g)) {
    const open = m.index! + m[0].length - 1;
    out.push(src.slice(open + 1, matchClose(src, open) - 1));
  }
  return out;
}

const JOIN = /\.\s*join\s*\(\s*\)/;
const UNWRAPS = /\.\s*(unwrap|expect)\s*\(|\bpanic!\s*\(/;
const joinsAsItSpawns = (src: string) => forBodies(src).some((b) => /\bspawn\s*\(/.test(b) && JOIN.test(b));
const spawnsWithoutMove = (src: string) => spawnCalls(src).some((s) => !/^\s*move\b/.test(s.inner));
const clonesHandle = (src: string) => /\bArc\s*::\s*clone\s*\(|\.\s*clone\s*\(\s*\)/.test(src);

/** A `.lock()` whose Result is used as if it were the guard. */
const lockUnopened = (src: string) => /\.\s*lock\s*\(\s*\)\s*\.\s*(?!unwrap\b|expect\b)\w+/.test(src);

/** Strings in a fn's raw body. */
const stringsIn = (f: Fn) => stringsOf(f.raw);

/** One pattern per issue, then the completion when the check finds nothing wrong. */
function checked<K extends string>(check: (code: string) => K | null, messages: Record<K, string>, done: string): CodePattern[] {
  return [
    ...(Object.keys(messages) as K[]).map((k) => ({ match: (code: string) => check(code) === k, response: messages[k] })),
    { match: (code: string) => check(code) === null, response: done },
  ];
}

// ══════════════════════════════════════════════════════════════
//  Chapter 10 — SENSOR SWEEP
// ══════════════════════════════════════════════════════════════

const CH10_SCAFFOLD_DONE =
  "sensor tap's live. ten feeds, one shared log, and every one of them wants to write at once.\n\nnext: a lock on that log.\n\n||COMPLETE||";

const ch10Scaffold: StepBank = {
  intro:
    "i need to see what the corridor sensors see, and their feed runs through this terminal. wake it: print `Hello World`.",
  conceptFAQ: [
    { keywords: ["print", "output"], response: "`println!(\"Hello World\");` inside `fn main` — same as every terminal." },
    {
      keywords: ["import", "use", "sync", "mutex", "setup", "skeleton", "scaffold"],
      response: "nothing to `use` for the greeting. `std::sync::Mutex` joins next step, with the lock.",
    },
    { keywords: ["sensor", "grid", "corridor", "feed"], response: "ten sensors, one log. we wire them in next step. wake the terminal first." },
    { keywords: ["main", "entry", "start", "fn"], response: "`fn main() { }` is still where it starts." },
  ],
  codePatterns: scaffoldPatterns(CH10_SCAFFOLD_DONE),
  correctResponse: CH10_SCAFFOLD_DONE,
  genericWrong: SCAFFOLD_GENERIC,
  rushDialogue: [],
  stuckResponses: [
    "same as every time:\n```\nfn main() {\n    println!(\"Hello World\");\n}\n```",
    "`fn main`, braces, one `println!` with the text in double quotes.",
  ],
  deflections: ["wake the tap first. the grid's watching."],
};

// ── chapter-10:lock ──

type LockIssue =
  | "goLock" | "refCell" | "noStruct" | "noMutex" | "beside" | "noImpl" | "noNew" | "noRecord" | "noCount"
  | "mutSelf" | "noLock" | "lockResult" | "noPush" | "noLen" | "noCountRet";

function lockCheck(code: string): LockIssue | null {
  const src = withoutMain(code);
  if (/\bsync\s*\.\s*Mutex\b|\.\s*(Lock|Unlock)\s*\(|\bdefer\b/.test(src)) return "goLock";
  if (/\b(RefCell|Cell)\s*</.test(src)) return "refCell";
  const fields = structBody(code, "SensorLog");
  if (fields === null) return "noStruct";
  if (!/\bMutex\s*</.test(fields)) return "noMutex";
  if (/\bMutex\s*<\s*(\(\s*\)|bool)\s*>/.test(fields)) return "beside";
  if (!/\bimpl\s+SensorLog\b/.test(src)) return "noImpl";
  if (!fnNamed(code, "new")) return "noNew";
  const record = fnNamed(code, "record");
  if (!record) return "noRecord";
  const count = fnNamed(code, "count");
  if (!count) return "noCount";
  if (/&\s*mut\s+self/.test(record.params) || /&\s*mut\s+self/.test(count.params)) return "mutSelf";
  if (!/\.\s*lock\s*\(\s*\)/.test(record.body) || !/\.\s*lock\s*\(\s*\)/.test(count.body)) return "noLock";
  if (lockUnopened(record.body) || lockUnopened(count.body)) return "lockResult";
  if (!/\.\s*push\s*\(/.test(record.body)) return "noPush";
  if (!/\.\s*len\s*\(\s*\)/.test(count.body)) return "noLen";
  if (!count.ret) return "noCountRet";
  return null;
}

const LOCK_MESSAGES: Record<LockIssue, string> = {
  goLock:
    "that's another language's lock — a mutex beside the data, locked and unlocked by hand. in rust the lock wraps the data: `entries: Mutex<Vec<String>>`, and `.lock()` (lowercase) hands you the Vec. it unlocks itself when the guard goes away.",
  refCell:
    "`RefCell` is a one-thread tool — rust won't let it cross into another thread. ten sensors write at once, so the entries live in a `Mutex`: `entries: Mutex<Vec<String>>`.",
  noStruct: "i need `struct SensorLog` with one field: `entries: Mutex<Vec<String>>`.",
  noMutex:
    "the entries have to live inside the lock: `entries: Mutex<Vec<String>>`. then nobody can touch them without locking first. `use std::sync::Mutex;` at the top.",
  beside:
    "a `Mutex<()>` beside the Vec guards nothing — rust can't tell what it's for. put the data in it: `entries: Mutex<Vec<String>>`.",
  noImpl: "the functions live in an `impl SensorLog { ... }` block — that's what makes `SensorLog::new()` and `log.count()` work.",
  noNew: "the terminal builds the log with `SensorLog::new()`: `fn new() -> SensorLog { SensorLog { entries: Mutex::new(Vec::new()) } }`.",
  noRecord: "i need `fn record(&self, entry: String)` in the impl — lock, then push.",
  noCount: "i need `fn count(&self) -> usize` in the impl — lock, then the length.",
  mutSelf:
    "`&mut self` means one caller at a time, and ten threads are about to share this log. take `&self` — the mutex is what lets a shared log change safely.",
  noLock: "every touch goes through the lock: `self.entries.lock().unwrap()` gives you the Vec, in record and in count.",
  lockResult: "`.lock()` answers with a `Result` — open it first: `self.entries.lock().unwrap().push(entry)`.",
  noPush: "record adds the entry: `self.entries.lock().unwrap().push(entry);`.",
  noLen: "count hands back how many: `self.entries.lock().unwrap().len()`.",
  noCountRet: "say what count hands back: `fn count(&self) -> usize`.",
};

const CH10_LOCK_DONE =
  "three entries, three writers, no tearing. the log has a door now and only one sensor fits through it at a time.\n\n||COMPLETE||";

const ch10Lock: StepBank = {
  intro:
    "ten sensors are about to write into one log at the same moment, and if my mirror of it tears i'm walking reeves into a sweep team blind. build `SensorLog` with the entries inside a lock — `entries: Mutex<Vec<String>>` — and in `impl SensorLog`: `new()`, `record(&self, entry: String)`, `count(&self) -> usize`.",
  conceptFAQ: [
    {
      keywords: ["mutex", "lock", "what is"],
      response: "a lock around a value. `.lock()` waits until no one else holds it, then hands you a guard — the value itself, borrowed. the guard goes away at the end of the line or block, and the lock opens.",
    },
    {
      keywords: ["inside", "wrap", "why the vec", "field"],
      response: "the Vec lives inside the Mutex, so there's no path to the entries that skips the lock. the compiler enforces it, not a comment.",
    },
    { keywords: ["unwrap", "result", "poison"], response: "`.lock()` gives a `Result` — `Err` only if a thread panicked while holding it. nothing panics here, so `.unwrap()`." },
    {
      keywords: ["&self", "self", "mut self", "method"],
      response: "a method takes `&self` — the log it was called on. `&self`, not `&mut self`: many threads will share it, and the mutex is what makes changing a shared log safe.",
    },
    {
      keywords: ["impl", "new", "constructor", "associated"],
      response: "`impl SensorLog { ... }` holds the struct's functions. `fn new() -> SensorLog` takes no self — call it `SensorLog::new()`. the ones with `&self` are called on a log: `log.count()`.",
    },
    {
      keywords: ["what do i do", "what should i do", "where do i start", "what now"],
      response: "`use std::sync::Mutex;`, the struct with its one field, then the impl: new builds `Mutex::new(Vec::new())`, record locks and pushes, count locks and gives `len()`.",
    },
  ],
  codePatterns: checked(lockCheck, LOCK_MESSAGES, CH10_LOCK_DONE),
  correctResponse: CH10_LOCK_DONE,
  genericWrong: [
    "not matching. three records in, `entries: 3` out.",
    "check that record pushes into the locked Vec and count reads its length.",
  ],
  rushDialogue: [],
  stuckResponses: [
    "```\nuse std::sync::Mutex;\n\nstruct SensorLog {\n    entries: Mutex<Vec<String>>,\n}\n\nimpl SensorLog {\n    fn new() -> SensorLog {\n        SensorLog { entries: Mutex::new(Vec::new()) }\n    }\n\n    fn record(&self, entry: String) {\n        self.entries.lock().unwrap().push(entry);\n    }\n\n    fn count(&self) -> usize {\n        self.entries.lock().unwrap().len()\n    }\n}\n```",
    "the data lives inside the lock. lock, use it, let the guard go — that's the whole ritual.",
  ],
  deflections: ["lock first. talk after.", "not now — the grid's about to wake up."],
};

// ── chapter-10:sweep ──

type SweepIssue =
  | LockIssue | "goRoutine" | "noDef" | "noThreads" | "scope" | "noMove" | "noHandle" | "bypass" | "recordOutside"
  | "noJoin" | "joinsInLoop" | "noPad";

function sweepOwn(code: string): SweepIssue | null {
  const src = withoutMain(code);
  if (/^\s*go\s+[\w(]/m.test(src) || /\bWaitGroup\b/.test(src)) return "goRoutine";
  const sweep = fnNamed(code, "sweep");
  if (!sweep) return "noDef";
  const body = sweep.body;
  if (!/\bspawn\s*\(/.test(body)) return "noThreads";
  if (/\bscope\s*\(/.test(body) && !JOIN.test(body)) return "scope";
  if (spawnsWithoutMove(body)) return "noMove";
  if (!clonesHandle(body)) return "noHandle";
  if (/\.\s*lock\s*\(/.test(body)) return "bypass";
  if (!spawnCalls(body).some((s) => /\.\s*record\s*\(/.test(s.inner))) return "recordOutside";
  if (!JOIN.test(body)) return "noJoin";
  if (joinsAsItSpawns(body)) return "joinsInLoop";
  if (!stringsIn(sweep).some((s) => /sensor \{\w*:0>?2\}: clear/.test(s))) return "noPad";
  return null;
}

const sweepCheck = (code: string): SweepIssue | null => lockCheck(code) ?? sweepOwn(code);

const SWEEP_MESSAGES: Record<SweepIssue, string> = {
  ...LOCK_MESSAGES,
  goRoutine: "that's another language's concurrency. in rust a sensor gets its own thread with `thread::spawn(move || ...)`, and you keep its `JoinHandle`.",
  noDef: "i need `fn sweep(log: &Arc<SensorLog>, sensors: u32)` — the terminal hands it the shared log and the sensor count.",
  noThreads:
    "every sensor records from this one thread — one after another, nothing at the same time. the grid writes all at once: one `thread::spawn` per sensor.",
  scope:
    "`thread::scope` would work — it joins for you. this terminal wants the chapter 8 shape you know: keep every `JoinHandle` and `.join()` them yourself.",
  noMove: "the thread can't borrow from sweep — it might outlive it. `move ||` hands the thread its own handle on the log.",
  noHandle:
    "each thread needs its own handle on the log. `let log = Arc::clone(log);` inside the loop makes one — same log, another owner — then `move` it in.",
  bypass: "sweep shouldn't touch the lock itself. call `log.record(...)` — record already locks. one door, one place it's guarded.",
  recordOutside: "the record has to happen inside the thread: `thread::spawn(move || log.record(format!(\"sensor {:02}: clear\", id)))`.",
  noJoin: "sweep returns before the sensors finish, and the count comes up short. keep the handles and `.join()` every one before returning.",
  joinsInLoop:
    "joining inside the spawning loop waits for each sensor before starting the next — one at a time. push the handles into a Vec, join them after the loop.",
  noPad: "two-digit sensor numbers: `format!(\"sensor {:02}: clear\", id)` — `:02` pads 1 to `01`.",
};

const CH10_SWEEP_DONE =
  "ten sensors, ten entries, not one lost. the mirror holds.\n\n||COMPLETE||";

const ch10Sweep: StepBank = {
  intro:
    "all ten sensors report at the same moment, and not one report can go missing or i walk into a corridor i think is empty. write `sweep(log: &Arc<SensorLog>, sensors: u32)`: one thread per sensor, each recording `sensor 01: clear`… through `record`. give each thread `Arc::clone(log)`, keep the handles, join them all.",
  conceptFAQ: [
    {
      keywords: ["arc", "share", "shared", "clone"],
      response: "`Arc` is shared ownership across threads. `Arc::clone(log)` doesn't copy the log — it's another handle on the same one, and the log lives until the last handle is gone.",
    },
    {
      keywords: ["borrow", "&log", "reference", "lifetime", "outlive"],
      response: "a spawned thread might outlive the borrow, so rust won't let you pass `&log` in. move an `Arc` handle in instead.",
    },
    { keywords: ["chapter 8", "same as", "different"], response: "same skeleton as chapter 8. the difference is that every thread writes into the same Vec — that's why record locks." },
    { keywords: ["pad", "two digit", "01", "format"], response: "`format!(\"sensor {:02}: clear\", id)` — `:02` pads with a zero." },
    {
      keywords: ["without the lock", "race", "lost", "why lock"],
      response: "without the mutex rust wouldn't compile it at all — ten threads can't share a Vec they all change. other languages would run it and quietly lose entries.",
    },
    {
      keywords: ["what do i do", "where do i start", "what now"],
      response: "`use std::sync::{Arc, Mutex};` and `use std::thread;`. loop `1..=sensors`: clone the Arc, spawn with `move`, record inside, push the handle. then join every handle.",
    },
  ],
  outputPatterns: [
    {
      match: (out) => /mirror torn/.test(out),
      response: "writes went missing — sweep returned before every thread finished. join every handle before sweep returns.",
    },
  ],
  codePatterns: checked(sweepCheck, SWEEP_MESSAGES, CH10_SWEEP_DONE),
  correctResponse: CH10_SWEEP_DONE,
  genericWrong: [
    "not matching. ten entries in the log, then `mirror intact: no writes lost`.",
    "one thread per sensor, a handle each, all joined before sweep returns.",
  ],
  rushDialogue: ["sweep team's on the grid. spawn, record, join.", "now. ten sensors, ten threads."],
  stuckResponses: [
    "```\nfn sweep(log: &Arc<SensorLog>, sensors: u32) {\n    let mut handles = Vec::new();\n    for id in 1..=sensors {\n        let log = Arc::clone(log);\n        handles.push(thread::spawn(move || log.record(format!(\"sensor {:02}: clear\", id))));\n    }\n    for h in handles {\n        h.join().unwrap();\n    }\n}\n```",
    "a handle per thread, record inside the thread, join after the loop.",
  ],
  deflections: ["not now. the sweep team's moving.", "later. ten sensors first."],
};

// ── chapter-10:snapshot ──

type SnapshotIssue = SweepIssue | "snapNoDef" | "snapSelf" | "returnsRef" | "notFromLog" | "noCopy" | "noSort" | "sortsLog";

function snapshotOwn(code: string): SnapshotIssue | null {
  const snap = fnNamed(code, "snapshot");
  if (!snap) return "snapNoDef";
  if (!/^&\s*self$/.test(snap.params)) return "snapSelf";
  if (snap.ret && /^&|MutexGuard/.test(snap.ret)) return "returnsRef";
  if (!/\.\s*lock\s*\(/.test(snap.body)) return "notFromLog";
  if (!/\.\s*(clone|to_vec|to_owned)\s*\(\s*\)|\.\s*cloned\s*\(\s*\)/.test(snap.body)) return "noCopy";
  if (!/\.\s*sort(_unstable)?\s*\(/.test(snap.body)) return "noSort";
  if (/\.\s*lock\s*\(\s*\)\s*\.\s*unwrap\s*\(\s*\)\s*\.\s*sort/.test(snap.body)) return "sortsLog";
  const guard = snap.body.match(/\blet\s+(?:mut\s+)?(\w+)\s*=\s*self\s*\.\s*entries\s*\.\s*lock\s*\(\s*\)\s*\.\s*unwrap\s*\(\s*\)\s*;/);
  if (guard && new RegExp(`\\b${guard[1]}\\s*\\.\\s*sort`).test(snap.body)) return "sortsLog";
  return null;
}

const snapshotCheck = (code: string): SnapshotIssue | null => sweepCheck(code) ?? snapshotOwn(code);

const SNAPSHOT_MESSAGES: Record<SnapshotIssue, string> = {
  ...SWEEP_MESSAGES,
  snapNoDef: "i need a `fn snapshot(&self) -> Vec<String>` in `impl SensorLog`.",
  snapSelf: "snapshot reads the log it's called on: `fn snapshot(&self) -> Vec<String>`.",
  returnsRef:
    "a reference into the locked Vec dies with the guard — rust won't let it out of the function. that's kira's alias bug, refused at compile time. return an owned copy: `-> Vec<String>`.",
  notFromLog: "the snapshot has to come from the log itself: `self.entries.lock().unwrap()` — not a list you build on your own.",
  noCopy: "copy the entries out while you hold the lock: `let mut out = self.entries.lock().unwrap().clone();`.",
  noSort: "threads finish in any order. sort the copy, `out.sort();`, so every run reads the same.",
  sortsLog: "that sorts the live log while you hold it — reading rearranges everyone's data. clone first, then sort the copy.",
};

const CH10_SNAPSHOT_DONE =
  "a frozen copy, in order. reeves can read it while the sensors keep writing, and nothing she does touches the real log.\n\n||COMPLETE||";

const ch10Snapshot: StepBank = {
  intro:
    "reeves needs to read the mirror while the sensors are still writing. she gets a frozen, ordered copy, never the live log. add `snapshot(&self) -> Vec<String>` to `SensorLog`: lock, clone, sort the clone, hand it back.",
  conceptFAQ: [
    {
      keywords: ["reference", "return the vec", "why copy", "alias"],
      response: "the Vec lives inside the lock, and a reference to it can't outlive the guard. rust makes you copy — kira's alias bug simply doesn't compile here.",
    },
    {
      keywords: ["clone", "copy", "how do i copy"],
      response: "`self.entries.lock().unwrap().clone()` — a new Vec with its own Strings. the guard drops at the end of that statement, so the lock is held only for the copy.",
    },
    { keywords: ["sort", "order", "why sort"], response: "`out.sort();` sorts in place — the copy, never the log. same output every run is the only kind you can check." },
    {
      keywords: ["tampered", "sensor 00", "scribble", "harness"],
      response: "the terminal writes over the first snapshot and prints a second. with a real copy the second one is clean.",
    },
    { keywords: ["what do i do", "where do i start"], response: "`fn snapshot(&self) -> Vec<String> { let mut out = self.entries.lock().unwrap().clone(); out.sort(); out }`." },
  ],
  outputPatterns: [
    {
      match: (out) => /snapshot is not reading the log/.test(out),
      response: "the snapshot doesn't match what was recorded — it has to copy `self.entries`, not build its own list.",
    },
    { match: (out) => /TAMPERED/.test(out), response: "the scribble on the first snapshot reached the second. hand out a copy, not the log." },
  ],
  codePatterns: checked(snapshotCheck, SNAPSHOT_MESSAGES, CH10_SNAPSHOT_DONE),
  correctResponse: CH10_SNAPSHOT_DONE,
  genericWrong: [
    "not matching. `entries: 10`, then sensors 01 to 10 in order, then `grid mirror: STABLE`.",
    "lock, clone, sort the clone, return it.",
  ],
  rushDialogue: [],
  stuckResponses: [
    "```\nfn snapshot(&self) -> Vec<String> {\n    let mut out = self.entries.lock().unwrap().clone();\n    out.sort();\n    out\n}\n```",
    "hold the lock for the copy, sort outside it, hand back what you own.",
  ],
  deflections: ["mirror first.", "later. reeves is waiting on that copy."],
};

// ── chapter-10:pulse ──

type PulseIssue =
  | "noDef" | "mutexCounter" | "loadStore" | "storesAnswer" | "noFetchAdd" | "noThreads" | "addsOutside" | "noMove"
  | "noHandle" | "noJoin" | "joinsInLoop";

function pulseCheck(code: string): PulseIssue | null {
  const pulse = fnNamed(code, "pulse");
  if (!pulse) return "noDef";
  const body = pulse.body;
  if (/\bMutex\b/.test(pulse.params + body)) return "mutexCounter";
  if (!/\.\s*fetch_add\s*\(/.test(body)) {
    if (/\.\s*store\s*\(/.test(body) && /\.\s*load\s*\(/.test(body)) return "loadStore";
    if (/\.\s*store\s*\(/.test(body)) return "storesAnswer";
    return "noFetchAdd";
  }
  if (!/\bspawn\s*\(/.test(body)) return "noThreads";
  if (!spawnCalls(body).some((s) => /\.\s*fetch_add\s*\(/.test(s.inner))) return "addsOutside";
  if (spawnsWithoutMove(body)) return "noMove";
  if (!clonesHandle(body)) return "noHandle";
  if (!JOIN.test(body)) return "noJoin";
  if (joinsAsItSpawns(body)) return "joinsInLoop";
  return null;
}

const PULSE_MESSAGES: Record<PulseIssue, string> = {
  noDef: "i need `fn pulse(total: &Arc<AtomicU64>, sensors: u32, readings: u32)`.",
  mutexCounter:
    "a `Mutex` would be correct — but one number is exactly what atomics are for. the counter is an `AtomicU64`: `total.fetch_add(1, Ordering::SeqCst)`.",
  loadStore:
    "`load` then `store` is two steps — two threads both read 41 and both write 42, and a pulse vanishes. `fetch_add` does the read and the add as one step.",
  storesAnswer: "storing the product writes down the answer instead of counting the pulses. each sensor adds its own: `total.fetch_add(1, Ordering::SeqCst)`.",
  noFetchAdd: "every pulse goes into the counter with `total.fetch_add(1, Ordering::SeqCst)` — `use std::sync::atomic::{AtomicU64, Ordering};`.",
  noThreads: "one thread per sensor, like the sweep: `thread::spawn` in the loop.",
  addsOutside: "the adding happens inside each sensor's thread — `fetch_add` goes in the closure you spawn.",
  noMove: "the thread needs its own handle on the counter: `move ||`.",
  noHandle: "give each thread its own handle: `let total = Arc::clone(total);` inside the loop, then `move` it in.",
  noJoin: "pulse returns before the sensors finish, and the count comes up short. join every handle.",
  joinsInLoop: "joining inside the spawning loop runs the sensors one at a time. keep the handles, join after the loop.",
};

const CH10_PULSE_DONE =
  "ten thousand out of ten thousand. then seventy-five hundred on the recount — it works for any grid, not just this one. the image is whole.\n\n||COMPLETE||";

const ch10Pulse: StepBank = {
  intro:
    "every sensor fires a thousand pulses, and the mirror only counts if not one is lost. write `pulse(total: &Arc<AtomicU64>, sensors: u32, readings: u32)`: one thread per sensor, each doing `total.fetch_add(1, Ordering::SeqCst)` `readings` times. no mutex. join them all.",
  conceptFAQ: [
    {
      keywords: ["atomic", "fetch_add", "what is"],
      response: "an `AtomicU64` is a number threads can change without a lock. `fetch_add(1, ...)` reads, adds and writes as one step no other thread can split.",
    },
    {
      keywords: ["+= 1", "plain", "u64", "why not"],
      response: "rust won't let ten threads hold `&mut` to one number — it doesn't compile. and load-then-store by hand loses pulses when two threads read the same value.",
    },
    { keywords: ["mutex", "lock instead"], response: "a mutex would be correct. but a single counter is what atomics are for — a lock for many moving parts, an atomic for one number." },
    {
      keywords: ["ordering", "seqcst", "relaxed"],
      response: "`Ordering` says how strictly this step lines up with other threads. `SeqCst` is the strictest and easiest to reason about. for a pure counter `Relaxed` is fine too — joining the threads already makes every add visible before the terminal reads.",
    },
    { keywords: ["read", "load", "total"], response: "the terminal reads it back with `total.load(Ordering::SeqCst)` after pulse returns." },
    { keywords: ["what do i do", "where do i start"], response: "sweep's shape again: clone the Arc per thread, spawn with `move`, an inner `for _ in 0..readings` loop of `fetch_add`, join them all." },
  ],
  outputPatterns: [
    { match: (out) => /grid image: TORN/.test(out), response: "the count came up short. every thread has to finish before pulse returns — join them all." },
    { match: (out) => /readings: 10000[\s\S]*readings: (?!7500)\d+/.test(out), response: "ten thousand, but the recount's wrong. use `sensors` and `readings`, not the numbers from the first run." },
  ],
  codePatterns: checked(pulseCheck, PULSE_MESSAGES, CH10_PULSE_DONE),
  correctResponse: CH10_PULSE_DONE,
  genericWrong: [
    "not matching. `readings: 10000`, `grid image: COMPLETE`, then `readings: 7500` for the recount.",
    "one thread per sensor, `fetch_add` inside, join them all.",
  ],
  rushDialogue: ["recalibration sweep's coming. count the pulses.", "now. `fetch_add`, join, done."],
  stuckResponses: [
    "```\nfn pulse(total: &Arc<AtomicU64>, sensors: u32, readings: u32) {\n    let mut handles = Vec::new();\n    for _ in 0..sensors {\n        let total = Arc::clone(total);\n        handles.push(thread::spawn(move || {\n            for _ in 0..readings {\n                total.fetch_add(1, Ordering::SeqCst);\n            }\n        }));\n    }\n    for h in handles {\n        h.join().unwrap();\n    }\n}\n```",
    "one number, many threads: an atomic. many moving parts: a mutex. that's the rule.",
  ],
  deflections: ["count first.", "not now — the grid's recalibrating."],
};

// ══════════════════════════════════════════════════════════════
//  Chapter 10.2 — COUNTDOWN CLOCK
// ══════════════════════════════════════════════════════════════

const CH10_2_SCAFFOLD_DONE =
  "hub clock's awake. now we check ghost's countdown with our own arithmetic.\n\n||COMPLETE||";

const ch10_2Scaffold: StepBank = {
  intro:
    "ghost's countdown started when i left the cell, and i don't trust its seconds anymore. wake the hub's clock terminal: print `Hello World`.",
  conceptFAQ: [
    { keywords: ["print", "output"], response: "`println!(\"Hello World\");` inside `fn main`." },
    { keywords: ["import", "use", "time", "duration", "chrono", "setup"], response: "nothing to `use` yet. `std::time::Duration` joins in step 1 — and no crates on this terminal." },
    { keywords: ["clock", "countdown", "ghost", "time"], response: "we'll read ghost's stamps ourselves next step. wake the terminal first." },
  ],
  codePatterns: scaffoldPatterns(CH10_2_SCAFFOLD_DONE),
  correctResponse: CH10_2_SCAFFOLD_DONE,
  genericWrong: SCAFFOLD_GENERIC,
  rushDialogue: [],
  stuckResponses: [
    "same as every time:\n```\nfn main() {\n    println!(\"Hello World\");\n}\n```",
    "`fn main`, braces, one `println!`, text in double quotes.",
  ],
  deflections: ["wake the clock first."],
};

// ── chapter-10.2:parse ──

type ParseIssue =
  | "crate" | "foreignTime" | "noStruct" | "noClock" | "noDef" | "noResult" | "noParse" | "noFromSecs" | "unwraps" | "noLenCheck";

function parseCheck(code: string): ParseIssue | null {
  const src = withoutMain(code);
  if (/\bchrono\b|\bextern\s+crate\b/.test(src)) return "crate";
  if (/\btime\s*\.\s*Parse\b|\bstrptime\b|\bnew\s+Date\b|\bdatetime\b/.test(src)) return "foreignTime";
  const fields = structBody(code, "GhostTime");
  if (fields === null) return "noStruct";
  if (!/\bclock\s*:\s*(std\s*::\s*time\s*::\s*)?Duration\b/.test(fields)) return "noClock";
  const parse = fnNamed(code, "parse_ghost_time");
  if (!parse) return "noDef";
  if (!parse.ret || !/\bResult\s*</.test(parse.ret)) return "noResult";
  if (!/\.\s*parse\b/.test(src)) return "noParse";
  if (!/\bDuration\s*::\s*from_secs\s*\(/.test(src)) return "noFromSecs";
  if (UNWRAPS.test(parse.body)) return "unwraps";
  const indexes = /\w\s*\[\s*[12]\s*\]/.test(parse.body);
  const checks = /\.\s*len\s*\(\s*\)|\.\s*get\s*\(|\.\s*next\s*\(\s*\)|\bsplit_once\b[\s\S]*\bsplit_once\b|\bmatch\b[\s\S]*\[\s*\w+\s*,/.test(parse.body);
  if (indexes && !checks) return "noLenCheck";
  return null;
}

const PARSE_MESSAGES: Record<ParseIssue, string> = {
  crate: "`chrono` is what real projects use — but this terminal has no crates. split the stamp yourself and build a `Duration`.",
  foreignTime: "that's another language's date parser. rust's standard library has no calendar: split the stamp, `parse::<u64>()` each piece, build `clock` with `Duration::from_secs`.",
  noStruct: "i need `struct GhostTime { month: u64, day: u64, clock: Duration }` — the hub reads those three fields.",
  noClock: "the time of day lives in `clock: Duration` — seconds since midnight. `use std::time::Duration;` at the top.",
  noDef: "i need `fn parse_ghost_time(s: &str) -> Result<GhostTime, String>`.",
  noResult: "a stamp can be garbage, so parse_ghost_time answers with a `Result`: `-> Result<GhostTime, String>`.",
  noParse: "read the numbers out of the stamp — `piece.parse::<u64>()` for each one. matching whole stamps only works for the stamps you've already seen.",
  noFromSecs: "build the clock from seconds: `Duration::from_secs(h * 3600 + m * 60 + s)`.",
  unwraps:
    "an `unwrap` on ghost's stamp means one bad stamp crashes the hub. hand it back as an error instead: `.map_err(|e| e.to_string())?` and `.ok_or(\"...\")?`.",
  noLenCheck:
    "`15/03/2024 02:30` has no `-` in it — one piece, and `date[1]` crashes. check `date.len() == 3` (and the time's pieces) before you index, and return an `Err`.",
};

const CH10_2_PARSE_DONE =
  "two thirty in the morning, three ten in the afternoon, and the garbage stamp thrown out instead of crashing the hub. now the times are ours.\n\n||COMPLETE||";

const ch10_2Parse: StepBank = {
  intro:
    "the hub logs everything as raw stamps, and i have to read them as real times before i trust any of them. no calendar in rust's standard library, so we do it by hand: `struct GhostTime { month: u64, day: u64, clock: Duration }` and `parse_ghost_time(s: &str) -> Result<GhostTime, String>`. split, `parse::<u64>()`, `Duration::from_secs`. a bad stamp is an `Err`, never a crash.",
  conceptFAQ: [
    {
      keywords: ["split", "cut", "pieces", "space"],
      response: "`s.split_once(' ')` gives `Some((date, time))`. then `date.split('-').collect::<Vec<&str>>()` and `time.split(':')` the same way.",
    },
    { keywords: ["parse", "number", "u64"], response: "`piece.parse::<u64>()` is a `Result` — `Ok(15)` or `Err` when the piece isn't a number. `?` it." },
    {
      keywords: ["map_err", "error type", "string", "parseinterror", "convert"],
      response: "parse's error isn't a String. `.map_err(|e| e.to_string())` turns it into one, so `?` can hand it back from a function returning `Result<_, String>`.",
    },
    { keywords: ["duration", "from_secs", "clock", "midnight"], response: "`Duration::from_secs(h * 3600 + m * 60 + s)` — the time since midnight, as a length of time." },
    { keywords: ["chrono", "crate", "calendar", "library"], response: "real code reaches for the `chrono` crate. no crates here, and doing it once by hand shows you what chrono does." },
    { keywords: ["crash", "panic", "index", "bad stamp", "len"], response: "a bad stamp splits into the wrong number of pieces. check `len() == 3` before you index, and return an `Err`." },
    { keywords: ["what do i do", "where do i start"], response: "struct first, then split at the space, split each half, check the lengths, parse each piece, build the GhostTime." },
  ],
  outputPatterns: [
    { match: (out) => /Mar 15/.test(out) && !/bad stamp rejected/.test(out), response: "the times read right, but the bad stamp wasn't rejected. it has to come back as an `Err`." },
  ],
  codePatterns: checked(parseCheck, PARSE_MESSAGES, CH10_2_PARSE_DONE),
  correctResponse: CH10_2_PARSE_DONE,
  genericWrong: [
    "not matching. `Mar 15, 2:30 AM`, `Mar 15, 3:10 PM`, then `bad stamp rejected`.",
    "check the clock is seconds since midnight — hours times 3600, minutes times 60.",
  ],
  rushDialogue: [],
  stuckResponses: [
    "```\nuse std::time::Duration;\n\nstruct GhostTime {\n    month: u64,\n    day: u64,\n    clock: Duration,\n}\n\nfn num(piece: &str) -> Result<u64, String> {\n    piece.parse::<u64>().map_err(|e| e.to_string())\n}\n\nfn parse_ghost_time(s: &str) -> Result<GhostTime, String> {\n    let (date, time) = s.split_once(' ').ok_or(\"no space\")?;\n    let date: Vec<&str> = date.split('-').collect();\n    let time: Vec<&str> = time.split(':').collect();\n    if date.len() != 3 || time.len() != 3 {\n        return Err(format!(\"bad stamp: {}\", s));\n    }\n    let secs = num(time[0])? * 3600 + num(time[1])? * 60 + num(time[2])?;\n    Ok(GhostTime { month: num(date[1])?, day: num(date[2])?, clock: Duration::from_secs(secs) })\n}\n```",
    "split, check, parse, build. every failure is an `Err`, never a crash.",
  ],
  deflections: ["read the stamps first.", "not now — the countdown's running."],
};

// ── chapter-10.2:deadline ──

type DeadlineIssue = ParseIssue | "noDeadline" | "noHours" | "noRemaining" | "noChecked" | "noPad" | "noExpired";

function deadlineOwn(code: string): DeadlineIssue | null {
  const dead = fnNamed(code, "deadline");
  if (!dead) return "noDeadline";
  if (!/\bfrom_secs\s*\(|\bfrom_hours\b/.test(dead.body) || !/\bhours\b/.test(dead.body)) return "noHours";
  const rem = fnNamed(code, "time_remaining");
  if (!rem) return "noRemaining";
  if (!/\.\s*checked_sub\s*\(/.test(rem.body)) return "noChecked";
  if (!stringsIn(rem).includes("EXPIRED")) return "noExpired";
  if (!stringsIn(rem).some((s) => /\{\w*:0>?2\}m/.test(s))) return "noPad";
  return null;
}

const deadlineCheck = (code: string): DeadlineIssue | null => parseCheck(code) ?? deadlineOwn(code);

const DEADLINE_MESSAGES: Record<DeadlineIssue, string> = {
  ...PARSE_MESSAGES,
  noDeadline: "i need `fn deadline(breach: &GhostTime, hours: u64) -> GhostTime`.",
  noHours: "move the clock on by the hours: `breach.clock + Duration::from_secs(hours * 3600)`.",
  noRemaining: "i need `fn time_remaining(now: &GhostTime, dead: &GhostTime) -> String`.",
  noChecked:
    "a `Duration` can't go below zero — compare and subtract by hand and you're doing the type's job. `dead.clock.checked_sub(now.clock)` gives `Some(left)`, or `None` when the deadline's passed.",
  noPad: "minutes are always two digits: `format!(\"{}h{:02}m remaining\", h, m)`.",
  noExpired: "when `checked_sub` gives `None`, hand back `\"EXPIRED\".to_string()`.",
};

const CH10_2_DEADLINE_DONE =
  "two thirty this afternoon. five and a half hours from nine, two minutes from two twenty-eight, gone by three. the doors seal when the arithmetic says, not when the display does.\n\n||COMPLETE||";

const ch10_2Deadline: StepBank = {
  intro:
    "twelve hours from the breach the doors seal for good. i need the exact moment, and how long is left at any point. `deadline(breach: &GhostTime, hours: u64) -> GhostTime` adds the hours. `time_remaining(now, dead) -> String` gives `5h30m remaining`, or `EXPIRED` — `checked_sub` tells you which.",
  conceptFAQ: [
    { keywords: ["add", "hours", "deadline"], response: "`breach.clock + Duration::from_secs(hours * 3600)` — month and day copy across. every stamp tonight is the same day." },
    {
      keywords: ["checked_sub", "negative", "subtract", "minus", "expired"],
      response: "a `Duration` has no negative. `dead.clock - now.clock` crashes once now is later. `checked_sub` asks first: `Some(left)` or `None`.",
    },
    { keywords: ["minutes", "hours", "330", "as_secs"], response: "`left.as_secs() / 60` is total minutes — 330. hours `mins / 60`, leftover minutes `mins % 60`." },
    { keywords: ["pad", "02", "two digits"], response: "`{:02}` pads to two digits: `format!(\"{}h{:02}m remaining\", h, m)`." },
    { keywords: ["what do i do", "where do i start"], response: "deadline builds a new GhostTime with the clock moved on. time_remaining is one `match` on `checked_sub`." },
  ],
  outputPatterns: [
    { match: (out) => /h\dm remaining/.test(out), response: "`0h2m` — the minutes need two digits: `{:02}`." },
  ],
  codePatterns: checked(deadlineCheck, DEADLINE_MESSAGES, CH10_2_DEADLINE_DONE),
  correctResponse: CH10_2_DEADLINE_DONE,
  genericWrong: [
    "not matching. `Mar 15, 2:30 PM`, then `5h30m`, `0h02m`, `EXPIRED`, `1h30m`.",
    "check the deadline adds hours times 3600 seconds, and the remainder pads its minutes.",
  ],
  rushDialogue: ["the clock's ticking. `checked_sub`, then format.", "now. how long have we got."],
  stuckResponses: [
    "```\nfn deadline(breach: &GhostTime, hours: u64) -> GhostTime {\n    GhostTime { month: breach.month, day: breach.day, clock: breach.clock + Duration::from_secs(hours * 3600) }\n}\n\nfn time_remaining(now: &GhostTime, dead: &GhostTime) -> String {\n    match dead.clock.checked_sub(now.clock) {\n        Some(left) => {\n            let mins = left.as_secs() / 60;\n            format!(\"{}h{:02}m remaining\", mins / 60, mins % 60)\n        }\n        None => \"EXPIRED\".to_string(),\n    }\n}\n```",
    "the type that can't go negative tells you when time's up. let it.",
  ],
  deflections: ["deadline first.", "not now. the doors don't wait."],
};

// ── chapter-10.2:log ──

type LogIssue = ParseIssue | "noLogDef" | "noReparse" | "resplits" | "noMinutes" | "noEmpty" | "prints" | "noNewline";

function logOwn(code: string): LogIssue | null {
  const log = fnNamed(code, "format_log");
  if (!log) return "noLogDef";
  if (/\bprint(ln)?!\s*\(/.test(log.body)) return "prints";
  if (!/\bparse_ghost_time\s*\(/.test(log.body)) return /\.\s*split/.test(log.body) ? "resplits" : "noReparse";
  if (!/\.\s*as_secs\s*\(\s*\)/.test(log.body)) return "noMinutes";
  if (/\btimes\s*\[\s*0\s*\]/.test(log.body) && !/\bis_empty\s*\(|\.\s*len\s*\(\s*\)|\.\s*first\s*\(/.test(log.body)) return "noEmpty";
  if (!stringsIn(log).some((s) => /\\n$/.test(s)) && !/\bwriteln!|\bpush\s*\(\s*'\\n'/.test(log.raw)) return "noNewline";
  return null;
}

const logCheck = (code: string): LogIssue | null => parseCheck(code) ?? logOwn(code);

const LOG_MESSAGES: Record<LogIssue, string> = {
  ...PARSE_MESSAGES,
  noLogDef: "i need `fn format_log(events: &[&str], times: &[&str]) -> String`.",
  noReparse: "every offset comes from the stamps: run each one through `parse_ghost_time` and measure from the first.",
  resplits: "you already wrote the stamp reader. call `parse_ghost_time(stamp)` instead of splitting again — one place decides what a stamp means.",
  noMinutes: "the gap is a Duration: `(t.clock - start.clock).as_secs() / 60` whole minutes.",
  noEmpty: "an empty log has no `times[0]` — that index crashes. check `events.is_empty()` first and return an empty String.",
  prints: "format_log hands the text back — the terminal prints it. build a String, don't print inside.",
  noNewline: "each line ends with a newline: `format!(\"[+{}m] {}\\n\", mins, event)`.",
};

const CH10_2_LOG_DONE =
  "shaft at three fifteen, floor two at six fifteen. that climb took twenty minutes, not three hours. someone moved the clock while i was in the walls.\n\n||COMPLETE||";

const ch10_2Log: StepBank = {
  intro:
    "the hub's raw log hides the gaps. laid out as minutes since the first event, a stolen hour shows up at a glance. write `format_log(events: &[&str], times: &[&str]) -> String`: `[+Nm] event` per line, N whole minutes since `times[0]`, using your own `parse_ghost_time`. no events, empty string.",
  conceptFAQ: [
    { keywords: ["zip", "two lists", "together", "walk"], response: "`for (event, stamp) in events.iter().zip(times)` — each event beside its stamp." },
    { keywords: ["minutes", "whole", "as_secs", "gap"], response: "`(t.clock - start.clock).as_secs() / 60` — whole-number division drops the half minute." },
    { keywords: ["string", "build", "push_str", "text"], response: "`let mut out = String::new();` then `out.push_str(&format!(\"[+{}m] {}\\n\", mins, event));`." },
    { keywords: ["error", "bad stamp", "unwrap", "if let"], response: "`if let Ok(t) = parse_ghost_time(stamp)` skips a bad stamp. the start works with `match ... { Ok(t) => t, Err(_) => return out }`." },
    { keywords: ["empty", "no events"], response: "check `events.is_empty()` first — there's no first time to measure from." },
    { keywords: ["subtract", "negative", "-"], response: "every stamp in a log comes after the first, so plain `-` on the clocks is safe here. when it might not be, `checked_sub`." },
  ],
  outputPatterns: [
    { match: (out) => /the log isn't reading its stamps/.test(out), response: "a log i hadn't seen came out wrong. the offsets have to come from the stamps, not from the two logs you know." },
    { match: (out) => /\[\+8\.5m\]|\[\+510/.test(out), response: "whole minutes: `as_secs() / 60`, not seconds and not a fraction." },
  ],
  codePatterns: checked(logCheck, LOG_MESSAGES, CH10_2_LOG_DONE),
  correctResponse: CH10_2_LOG_DONE,
  genericWrong: [
    "not matching. `[+0m] cell breach` through `[+225m] floor 2 reached`, then the grid log, and nothing for the empty one.",
    "parse the first stamp once, measure every stamp from it in whole minutes.",
  ],
  rushDialogue: [],
  stuckResponses: [
    "```\nfn format_log(events: &[&str], times: &[&str]) -> String {\n    let mut out = String::new();\n    if events.is_empty() {\n        return out;\n    }\n    let start = match parse_ghost_time(times[0]) {\n        Ok(t) => t,\n        Err(_) => return out,\n    };\n    for (event, stamp) in events.iter().zip(times) {\n        if let Ok(t) = parse_ghost_time(stamp) {\n            let mins = (t.clock - start.clock).as_secs() / 60;\n            out.push_str(&format!(\"[+{}m] {}\\n\", mins, event));\n        }\n    }\n    out\n}\n```",
    "one baseline, one subtraction per event, whole minutes.",
  ],
  deflections: ["the log first.", "later. find the stolen hours."],
};

// ══════════════════════════════════════════════════════════════
//  Chapter 11 — CONTACT RETRIEVAL
// ══════════════════════════════════════════════════════════════

const CH11_SCAFFOLD_DONE =
  "uplink's up. ferryman's manifest is sitting on the dead drop.\n\nnext: read it.\n\n||COMPLETE||";

const ch11Scaffold: StepBank = {
  intro: "i need to reach the safe house's dead drop, and this uplink is the only way out. bring it up: print `Hello World`.",
  conceptFAQ: [
    { keywords: ["print", "output"], response: "`println!(\"Hello World\");` inside `fn main`." },
    { keywords: ["json", "serde", "import", "use", "mod", "setup"], response: "nothing yet. a `json` module ships with step 1 — `mod json;` plugs it in then." },
    { keywords: ["relay", "manifest", "ferryman", "network"], response: "the manifest comes over the relay in a couple of steps. wake the uplink first." },
  ],
  codePatterns: scaffoldPatterns(CH11_SCAFFOLD_DONE),
  correctResponse: CH11_SCAFFOLD_DONE,
  genericWrong: SCAFFOLD_GENERIC,
  rushDialogue: [],
  stuckResponses: [
    "same as every time:\n```\nfn main() {\n    println!(\"Hello World\");\n}\n```",
    "`fn main`, braces, one `println!`.",
  ],
  deflections: ["uplink first."],
};

// ── chapter-11:location ──

type LocationIssue =
  | "serde" | "foreignJson" | "noMod" | "dotPath" | "noStruct" | "typeField" | "fieldNames" | "noDef" | "noResult"
  | "noFromStr" | "noAsStr" | "unwraps";

function locationCheck(code: string): LocationIssue | null {
  const src = withoutMain(code);
  if (/\bserde\b|\bDeserialize\b/.test(src)) return "serde";
  if (/\bjson\s*\.\s*(loads|Unmarshal|parse)\b|\bJSON\s*\.\s*parse\b/.test(src)) return "foreignJson";
  if (!/^\s*(pub\s+)?mod\s+json\s*;/m.test(src)) return "noMod";
  if (/\bjson\s*\.\s*from_str\b/.test(src)) return "dotPath";
  const fields = structBody(code, "Location");
  if (fields === null) return "noStruct";
  if (/\b(r#)?type\s*:/.test(fields)) return "typeField";
  if (!/\bkind\s*:/.test(fields) || !/\baddress\s*:/.test(fields)) return "fieldNames";
  const parse = fnNamed(code, "parse_location");
  if (!parse) return "noDef";
  if (!parse.ret || !/\bResult\s*</.test(parse.ret)) return "noResult";
  if (!/\bjson\s*::\s*from_str\s*\(/.test(src)) return "noFromStr";
  if (!/\.\s*as_str\s*\(\s*\)/.test(src)) return "noAsStr";
  if (UNWRAPS.test(src)) return "unwraps";
  return null;
}

const LOCATION_MESSAGES: Record<LocationIssue, string> = {
  serde: "serde is the real tool — but this terminal has no crates. the shipped `json` module reads the text: `json::from_str(data)?`, then map each field yourself.",
  foreignJson: "that's another language's json reader. here it's the shipped module: `mod json;` at the top, then `json::from_str(data)`.",
  noMod: "the json reader ships with this step as `json.rs`. declare it at the top of your file: `mod json;`.",
  dotPath: "modules use two colons: `json::from_str(data)`, not a dot.",
  noStruct: "i need `struct Location { kind: String, address: String }`.",
  typeField:
    "`type` is a rust keyword, so it can't be a field name. call the field `kind` — the json still says `type`, your code joins them: `kind: v[\"type\"]...`.",
  fieldNames: "the terminal reads `loc.kind` and `loc.address` — those exact field names, both `String`.",
  noDef: "i need `fn parse_location(data: &str) -> Result<Location, String>`.",
  noResult: "a frame can arrive garbled, so parse_location answers with a `Result`: `-> Result<Location, String>`.",
  noFromStr: "read the frame with the json module, `json::from_str(data)?` — cutting the text apart by hand breaks on the first frame that's shaped differently.",
  noAsStr: "a field comes out of the Value with `.as_str()`: `v[\"address\"].as_str()` is `Some(&str)` or `None`.",
  unwraps:
    "this data came off a hostile network. an `unwrap` on it means one bad frame crashes the uplink. map a missing field to an error and pass it up: `.ok_or(\"missing address\")?`.",
};

const CH11_LOCATION_DONE =
  "rell foundry, district seven, as a real record. and the garbled frame thrown out instead of half-read.\n\n||COMPLETE||";

const ch11Location: StepBank = {
  intro:
    "the safe house sends its addresses as raw text. i need each one as a real record i can check, and garbled frames thrown out. `mod json;` plugs in the shipped reader. define `struct Location { kind: String, address: String }` — `type` is a keyword, so the json's `type` fills `kind` — and `parse_location(data: &str) -> Result<Location, String>`, mapping each field with `.ok_or(...)?`.",
  conceptFAQ: [
    { keywords: ["json", "module", "mod", "where"], response: "it ships as `json.rs`. `mod json;` at the top, then `json::from_str(data)` gives a `Result<json::Value, String>`." },
    { keywords: ["type", "keyword", "kind", "rename"], response: "`type` is a keyword in rust. the field is `kind`; with serde you'd write `#[serde(rename = \"type\")]` above it. here your mapping does the renaming." },
    { keywords: ["as_str", "value", "get a string", "field"], response: "`v[\"address\"]` looks inside — Null if the key's missing. `.as_str()` is `Some(&str)` or `None`, `.ok_or(\"missing address\")?` opens it, `.to_string()` owns it." },
    { keywords: ["unwrap", "crash", "corrupt", "broken"], response: "a broken frame makes `json::from_str` return an `Err`, and `?` hands it straight back. no unwrap on network data." },
    { keywords: ["serde", "crate", "real"], response: "real rust uses `serde` and `serde_json`: derive `Deserialize` and the struct fills itself. the field mapping you write here is what that derive writes for you." },
    { keywords: ["what do i do", "where do i start"], response: "`mod json;`, the struct, then `let v = json::from_str(data)?;` and `Ok(Location { kind: ..., address: ... })`." },
  ],
  codePatterns: checked(locationCheck, LOCATION_MESSAGES, CH11_LOCATION_DONE),
  correctResponse: CH11_LOCATION_DONE,
  genericWrong: [
    "not matching. `backup -> Unit 6, Rell Foundry, District 7`, then `corrupt frame rejected`.",
    "parse with `json::from_str`, map `type` into `kind`, and let the broken frame come back as an `Err`.",
  ],
  rushDialogue: [],
  stuckResponses: [
    "```\nmod json;\n\nstruct Location {\n    kind: String,\n    address: String,\n}\n\nfn parse_location(data: &str) -> Result<Location, String> {\n    let v = json::from_str(data)?;\n    Ok(Location {\n        kind: v[\"type\"].as_str().ok_or(\"missing type\")?.to_string(),\n        address: v[\"address\"].as_str().ok_or(\"missing address\")?.to_string(),\n    })\n}\n```",
    "parse, look up, `ok_or`, `?`. no unwraps on anything that crossed a network.",
  ],
  deflections: ["one address first.", "not now — the frame's coming in."],
};

// ── chapter-11:manifest ──

type ManifestIssue = LocationIssue | "noContact" | "noVec" | "noManifest" | "noManDef" | "noArray" | "noBool" | "trustsFlag";

function manifestOwn(code: string): ManifestIssue | null {
  const contact = structBody(code, "Contact");
  if (contact === null) return "noContact";
  if (!/\bVec\s*<\s*Location\s*>/.test(contact)) return "noVec";
  if (structBody(code, "Manifest") === null) return "noManifest";
  const parse = fnNamed(code, "parse_manifest");
  if (!parse) return "noManDef";
  const own = withoutMain(code);
  if (!/\.\s*as_array\s*\(\s*\)/.test(own)) return "noArray";
  if (/\bverified\s*:\s*(true|false)\b/.test(parse.body)) return "trustsFlag";
  if (!/\.\s*as_bool\s*\(\s*\)/.test(own)) return "noBool";
  return null;
}

const manifestCheck = (code: string): ManifestIssue | null => locationCheck(code) ?? manifestOwn(code);

const MANIFEST_MESSAGES: Record<ManifestIssue, string> = {
  ...LOCATION_MESSAGES,
  noContact: "i need `struct Contact { name: String, locations: Vec<Location> }`.",
  noVec: "a json list becomes a Vec: `locations: Vec<Location>`.",
  noManifest: "i need `struct Manifest { contact: Contact, verified: bool }`.",
  noManDef: "i need `fn parse_manifest(data: &str) -> Result<Manifest, String>`.",
  noArray: "the locations are a json array: `v[\"contact\"][\"locations\"].as_array()` gives the items, or `None`.",
  trustsFlag: "`verified: true` trusts the flag without reading it. read it off the wire: `v[\"verified\"].as_bool().ok_or(\"missing verified\")?`.",
  noBool: "read the flag from the json: `v[\"verified\"].as_bool()`.",
};

const CH11_MANIFEST_DONE =
  "ferryman, verified, two places to meet. the whole manifest in one read.\n\n||COMPLETE||";

const ch11Manifest: StepBank = {
  intro:
    "ferryman's manifest holds a contact and every place to meet, and i need all of it in one read. define `Contact { name, locations: Vec<Location> }` and `Manifest { contact, verified: bool }`, and `parse_manifest(data: &str) -> Result<Manifest, String>`. reuse step 1's location mapping for every item in the array.",
  conceptFAQ: [
    { keywords: ["nest", "inside", "structure", "shape"], response: "structs inside structs, the same shape as the json. Manifest holds Contact holds `Vec<Location>`." },
    { keywords: ["index", "deep", "reach", "contact"], response: "index twice: `v[\"contact\"][\"name\"]`. a missing key anywhere gives Null, and `.as_str()` on Null is `None` — one `ok_or` catches it." },
    { keywords: ["array", "list", "vec", "loop"], response: "`.as_array()` is `Some(&Vec<json::Value>)`. loop it, map each item with `?`, push into a Vec." },
    { keywords: ["reuse", "helper", "from_json", "location_from"], response: "pull step 1's mapping into `fn location_from(v: &json::Value) -> Result<Location, String>` and call it from both parsers. one place decides what a location is." },
    { keywords: ["bool", "verified", "flag"], response: "`v[\"verified\"].as_bool()` — `Some(true)`, `Some(false)` or `None`." },
  ],
  codePatterns: checked(manifestCheck, MANIFEST_MESSAGES, CH11_MANIFEST_DONE),
  correctResponse: CH11_MANIFEST_DONE,
  genericWrong: [
    "not matching. `contact: FERRYMAN`, `verified: true`, then both locations.",
    "one `json::from_str`, then walk the tree: contact, its name, its locations, the flag.",
  ],
  rushDialogue: [],
  stuckResponses: [
    "```\nfn parse_manifest(data: &str) -> Result<Manifest, String> {\n    let v = json::from_str(data)?;\n    let mut locations = Vec::new();\n    for item in v[\"contact\"][\"locations\"].as_array().ok_or(\"missing locations\")? {\n        locations.push(location_from(item)?);\n    }\n    Ok(Manifest {\n        contact: Contact { name: v[\"contact\"][\"name\"].as_str().ok_or(\"missing name\")?.to_string(), locations },\n        verified: v[\"verified\"].as_bool().ok_or(\"missing verified\")?,\n    })\n}\n```",
    "model it exactly, map it exactly, and let `?` carry any missing piece back.",
  ],
  deflections: ["the manifest first.", "not now — the audit sweep's moving."],
};

// ── chapter-11:fetch ──

type FetchIssue = ManifestIssue | "crate" | "foreignHttp" | "noRelayMod" | "noFetchDef" | "noGet" | "unwrapsGet" | "noStatus" | "no200" | "noText" | "noParse";

function fetchOwn(code: string): FetchIssue | null {
  const src = withoutMain(code);
  if (/\breqwest\b|\bureq\b|\bhyper\b/.test(src)) return "crate";
  if (/\bhttp\s*\.\s*Get\b|\brequests\s*\.\s*get\b|(?<![\w.])fetch\s*\(/.test(src)) return "foreignHttp";
  if (!/^\s*(pub\s+)?mod\s+relay\s*;/m.test(src)) return "noRelayMod";
  const fetch = fnNamed(code, "fetch_manifest");
  if (!fetch) return "noFetchDef";
  if (!/\brelay\s*::\s*get\s*\(/.test(fetch.body)) return "noGet";
  if (UNWRAPS.test(fetch.body)) return "unwrapsGet";
  if (!/\.\s*status\s*\(\s*\)/.test(fetch.body)) return "noStatus";
  if (!/\b200\b/.test(fetch.body)) return "no200";
  if (!/\.\s*text\s*\(\s*\)/.test(fetch.body)) return "noText";
  if (!/\bparse_manifest\s*\(/.test(fetch.body)) return "noParse";
  return null;
}

const fetchCheck = (code: string): FetchIssue | null => manifestCheck(code) ?? fetchOwn(code);

const FETCH_MESSAGES: Record<FetchIssue, string> = {
  ...MANIFEST_MESSAGES,
  crate: "`reqwest` is the real client — no crates here. the shipped `relay` module has the same shape: `mod relay;`, then `relay::get(url)?`.",
  foreignHttp: "that's another language's http call. here: `mod relay;` at the top, then `relay::get(url)` — a `Result<relay::Response, String>`.",
  noRelayMod: "the relay client ships with this step as `relay.rs`. declare it beside the json one: `mod relay;`.",
  noFetchDef: "i need `fn fetch_manifest(url: &str) -> Result<Manifest, String>`.",
  noGet: "pull the page with `relay::get(url)?` — an `Err` there means nobody answered at all.",
  unwrapsGet: "an `unwrap` on the network means a dead relay crashes the uplink. `relay::get(url)?` hands the failure back instead.",
  noStatus:
    "a 503 still comes back as `Ok` — the relay answered, it just said no. an empty body happens to fail the parse here, but the next dead relay might send an error page. ask `resp.status()` before you trust the body.",
  no200: "only a 200 means here's your page: `if resp.status() != 200 { return Err(format!(\"relay returned {}\", resp.status())); }`.",
  noText: "the body comes out with `resp.text()` — after the status check, because text takes the response.",
  noParse: "hand the body to step 2's parser: `parse_manifest(&resp.text())`.",
};

const CH11_FETCH_DONE =
  "manifest pulled off the dead drop, and the dead relay called out as dead instead of half-read. outbound request logged, though. ghost saw that.\n\n||COMPLETE||";

const ch11Fetch: StepBank = {
  intro:
    "the manifest sits on a dead-drop relay across the network. i have to pull it down, and know a dead relay when i hit one. `mod relay;` plugs in the shipped client. write `fetch_manifest(url: &str) -> Result<Manifest, String>`: `relay::get(url)?`, an `Err` unless `resp.status()` is 200, then `parse_manifest(&resp.text())`.",
  conceptFAQ: [
    { keywords: ["503", "status", "ok", "error"], response: "`relay::get` only fails when it can't reach a server at all. a server that answers 503 answered — `Ok(resp)`. check `resp.status()` yourself." },
    { keywords: ["text", "body", "read"], response: "`resp.text()` gives the body as a String and uses the response up. read the status first." },
    { keywords: ["reqwest", "crate", "real", "http client"], response: "the real one is `reqwest::blocking::get(url)?` — same shape: a Result for no answer, a status to check, a body to read. the relay module mirrors it." },
    { keywords: ["build", "format", "error message"], response: "`return Err(format!(\"relay returned {}\", resp.status()));` — the caller decides what to do." },
    { keywords: ["what do i do", "where do i start"], response: "`mod relay;`, then get with `?`, check the status, parse the text. four lines." },
  ],
  outputPatterns: [
    { match: (out) => /fetch error/.test(out), response: "the good relay came back as an error. only a non-200 status is a failure — and the url is `http://relay.dead-drop/ferryman`." },
  ],
  codePatterns: checked(fetchCheck, FETCH_MESSAGES, CH11_FETCH_DONE),
  correctResponse: CH11_FETCH_DONE,
  genericWrong: [
    "not matching. `contact: FERRYMAN`, `locations: 2`, then `dead relay rejected`.",
    "get, check the status, parse the body. the dead relay has to come back as an `Err`.",
  ],
  rushDialogue: ["audit sweep's close. get, check, parse.", "now. pull it before the audit lands."],
  stuckResponses: [
    "```\nfn fetch_manifest(url: &str) -> Result<Manifest, String> {\n    let resp = relay::get(url)?;\n    if resp.status() != 200 {\n        return Err(format!(\"relay returned {}\", resp.status()));\n    }\n    parse_manifest(&resp.text())\n}\n```",
    "an answer isn't a yes. ask the status.",
  ],
  deflections: ["pull the manifest first.", "not now. the audit's coming."],
};

// ── chapter-11:validate ──

type ValidateIssue = FetchIssue | "noValDef" | "noValResult" | "noContains" | "knownDistrict" | "ignoresSafe" | "valPrints" | "noQuotes";

function validateOwn(code: string): ValidateIssue | null {
  const val = fnNamed(code, "validate_location");
  if (!val) return "noValDef";
  if (!val.ret || !/\bResult\s*</.test(val.ret)) return "noValResult";
  if (/\bprint(ln)?!\s*\(/.test(val.body)) return "valPrints";
  if (!/\.\s*contains\s*\(/.test(val.body)) return "noContains";
  if (stringsIn(val).some((s) => /District \d|Pier \d|Corvin|Kanal|Rell/.test(s))) return "knownDistrict";
  const safe = splitArgs(val.params)[1]?.match(/^(?:mut\s+)?(\w+)\s*:/)?.[1];
  if (safe && !new RegExp(`\\b${safe}\\b`).test(val.body)) return "ignoresSafe";
  if (!stringsIn(val).some((s) => /\{:\?\}|\\"\{\}\\"/.test(s))) return "noQuotes";
  return null;
}

const validateCheck = (code: string): ValidateIssue | null => fetchCheck(code) ?? validateOwn(code);

const VALIDATE_MESSAGES: Record<ValidateIssue, string> = {
  ...FETCH_MESSAGES,
  noValDef: "i need `fn validate_location(loc: &Location, safe: &[&str]) -> Result<(), String>`.",
  noValResult: "clean or not, and why: `-> Result<(), String>`. `Ok(())` when it's safe, `Err(reason)` when it isn't.",
  valPrints: "validate_location hands back a verdict — the terminal prints it. return `Ok(())` or the `Err`.",
  noContains: "check the address against each safe district: `loc.address.contains(d)`.",
  knownDistrict:
    "a district typed into the check only catches the tamper you already know about. vasik will use a different one next time. check against the `safe` list you're given.",
  ignoresSafe: "the safe districts arrive as the second argument — check the address against every one of them.",
  noQuotes: "the log shows the address exactly as it came over the wire, in quotes: `format!(\"address {:?} is outside safe districts - possible tamper\", loc.address)`.",
};

const CH11_VALIDATE_DONE =
  "the primary was rewritten in flight — district four, not pier nine. the backup's clean. rell foundry it is, and we tell no one on this channel.\n\n||COMPLETE||";

const ch11Validate: StepBank = {
  intro:
    "vasik owns this network. before i walk anywhere, every address gets checked against the districts i know are safe. write `validate_location(loc: &Location, safe: &[&str]) -> Result<(), String>`: `Ok(())` if the address contains any safe district, otherwise the `Err` with the address in quotes — `{:?}` does the quoting.",
  conceptFAQ: [
    { keywords: ["any", "list", "check", "loop"], response: "`safe.iter().any(|d| loc.address.contains(d))` — true as soon as one district matches. a `for` loop returning `Ok(())` on a match works too." },
    { keywords: ["()", "unit", "result<()", "ok(())"], response: "nothing to hand back when it's fine — `Ok(())`, the empty value. when it isn't, `Err` carries the reason." },
    { keywords: ["{:?}", "quote", "debug", "quotes"], response: "`{:?}` prints a String the debug way — in double quotes, exactly what came over the wire." },
    { keywords: ["why err", "print", "return"], response: "the caller decides what to do with a tamper. your function just says clean or not, and why." },
    { keywords: ["what do i do", "where do i start"], response: "`if safe.iter().any(...) { return Ok(()); }` then the `Err(format!(...))` as the last line." },
  ],
  outputPatterns: [
    { match: (out) => /pier cleared without a safe district/.test(out), response: "an address cleared against a list that doesn't hold its district. check the `safe` list you're given, not a district you already know." },
    { match: (out) => /address Warehouse/.test(out), response: "the address needs its quotes: `{:?}`, not `{}`." },
  ],
  codePatterns: checked(validateCheck, VALIDATE_MESSAGES, CH11_VALIDATE_DONE),
  correctResponse: CH11_VALIDATE_DONE,
  genericWrong: [
    "not matching. primary REJECT with the quoted address, backup CLEAR, pier CLEAR.",
    "any safe district in the address is `Ok(())`; none is the tamper `Err`.",
  ],
  rushDialogue: ["he's rewriting it as we speak. check every address.", "now. before he changes it again."],
  stuckResponses: [
    "```\nfn validate_location(loc: &Location, safe: &[&str]) -> Result<(), String> {\n    if safe.iter().any(|d| loc.address.contains(d)) {\n        return Ok(());\n    }\n    Err(format!(\"address {:?} is outside safe districts - possible tamper\", loc.address))\n}\n```",
    "trust the list you know, not the network you're on.",
  ],
  deflections: ["check the addresses first.", "not now. vasik's watching the wire."],
};

// ── Registry ──

export const RUST_ACT4_BANKS: Record<string, StepBank> = {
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

/** The pure checks, for tests that want the reason a program fails. */
export const RUST_ACT4_CHECKS = {
  lockCheck,
  sweepCheck,
  snapshotCheck,
  pulseCheck,
  parseCheck,
  deadlineCheck,
  logCheck,
  locationCheck,
  manifestCheck,
  fetchCheck,
  validateCheck,
};


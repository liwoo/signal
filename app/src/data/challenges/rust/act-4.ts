// ── Act IV in Rust ──
// Same steps, stakes, XP, events and expected output as the Go chapters; the
// code-shaped half is realized here. Divergences
// (spec/infrastructure/languages.md §Divergences):
//   • Ch 10: the data lives INSIDE the lock — `Mutex<Vec<String>>`. Go guards by
//     convention; Rust can't reach the entries without the guard. `&self`
//     methods + `Arc<SensorLog>` shared across `thread::spawn` (Act III's tool:
//     keep the JoinHandles, join them). `snapshot` returns an owned, sorted
//     `Vec` — Kira's live-alias bug can't compile in Rust (a reference into the
//     locked Vec can't outlive the guard), so the harness's tamper line only
//     proves the copy. A lone counter is an `AtomicU64` with `fetch_add`.
//   • Ch 10.2: std has no calendar. The player parses stamps by hand into a
//     small `GhostTime { month, day, clock: Duration }` (`clock` = time since
//     midnight) and a bad stamp is an `Err`, never a panic. The harness owns
//     the `Mar 15, 2:30 AM` formatting. `Duration` can't be negative, so
//     `checked_sub` → `None` IS the expiry check. All test data sits inside one
//     day (no midnight rollover). Real code uses the `chrono` crate.
//   • Ch 11: no crates locally, so two shipped modules stand in for them:
//     `json.rs` (a `Value` with serde_json's reading API) and `relay.rs`
//     (reqwest::blocking-like `relay::get(url) -> Result<Response, String>`).
//     `type` is a keyword, so the field is `kind` (real code:
//     `#[serde(rename = "type")]`). Fields map by hand with `ok_or(...)?`.
// Harnesses name std paths in full so they never collide with the player's
// own `use` lines. A few harnesses add a quiet probe (prints only when the
// code is wrong) where the Go harness's data alone can't catch a hardcode.

import type { ChallengeHint, ChallengeRealization, CompileModule, QuickCheck, StepRealization } from "@/types/game";
import { CH10_LOCK_OUTPUT, CH10_PULSE_OUTPUT, CH10_SNAPSHOT_OUTPUT, CH10_SWEEP_OUTPUT } from "../chapter-10";
import { CH10_2_DEADLINE_OUTPUT, CH10_2_LOG_OUTPUT, CH10_2_PARSE_OUTPUT } from "../chapter-10.2";
import {
  CH11_FETCH_OUTPUT,
  CH11_LOCATION_OUTPUT,
  CH11_MANIFEST_OUTPUT,
  CH11_VALIDATE_OUTPUT,
  MANIFEST_CLEAN,
  MANIFEST_TAMPERED,
} from "../chapter-11";

const helloScaffold = (note: string): StepRealization => ({
  brief: `Wake the terminal: print \`Hello World\`. ${note}`,
  expectedBehavior: "Hello World",
  expectedOutput: "Hello World",
  quickCheck: {
    prompt: "same skeleton, new terminal — tap whatever you need a refresher on.",
    items: [
      { question: "how do i print again?", answer: "`fn main() { println!(\"Hello World\"); }` — the bang, the quotes, the semicolon." },
      { question: "do i need a `use` line yet?", answer: "not for this line. add a `use` at the top when a step first needs something from the standard library." },
    ],
  } satisfies QuickCheck,
  hints: [
    { level: 1, text: "`fn main() { }` is where it starts.", energyCost: 5 },
    { level: 2, text: "inside it, `println!(...)` prints a line.", energyCost: 8 },
    { level: 3, text: "`fn main() { println!(\"Hello World\"); }`", energyCost: 12 },
  ] satisfies ChallengeHint[],
});

// ══════════════════════════════════════════════════════════════
//  Chapter 10 — SENSOR SWEEP
// ══════════════════════════════════════════════════════════════

const SWEEP_HARNESS_HEAD = `    let log = std::sync::Arc::new(SensorLog::new());
    sweep(&log, 10);
    println!("entries: {}", log.count());`;

export const RS_CHAPTER_10: ChallengeRealization = {
  concepts: ["Mutex<T>", "Arc & threads", "Atomics"],
  steps: {
    "chapter-10:scaffold": helloScaffold("`std::sync` joins the `use` lines when the lock does."),
    "chapter-10:lock": {
      brief:
        "Write a `SensorLog` struct with one field — the entries, inside their lock: `entries: Mutex<Vec<String>>`.\n\nIn an `impl SensorLog` block: `new() -> SensorLog` (an empty log), `record(&self, entry: String)` that locks and pushes, and `count(&self) -> usize` that locks and gives the length. `self.entries.lock().unwrap()` hands you the Vec — and only while you hold it.\n\nentries: 3",
      expectedBehavior: CH10_LOCK_OUTPUT,
      testHarness: `fn main() {
    let log = SensorLog::new();
    log.record("sensor 03: motion in stairwell".to_string());
    log.record("sensor 07: corridor clear".to_string());
    log.record("sensor 01: door cycled".to_string());
    println!("entries: {}", log.count());
}`,
      expectedOutput: CH10_LOCK_OUTPUT,
      requiredCode: ["Mutex<Vec<String>>", ".lock()", "&self"],
      quickCheck: {
        prompt: "stuck on the lock? tap the question that's in your head.",
        items: [
          { question: "what is a mutex?", answer: "a lock around a value. `.lock()` waits until nobody else holds it, then hands you a guard — the value, borrowed. when the guard goes away, the lock opens for the next thread." },
          { question: "why is the Vec inside the Mutex?", answer: "so there's no way to touch the entries without the lock. rust won't hand you the Vec until you've locked it — the guard IS the access." },
          { question: "why `.unwrap()` after `.lock()`?", answer: "lock answers with a `Result`: `Err` only if another thread panicked while holding it. nothing here panics, so unwrap is fine." },
          { question: "why `&self` and not `&mut self` in record?", answer: "ten threads will share one log, and you can't hand out ten `&mut`. the mutex lets a shared `&self` change what's inside — one thread at a time." },
          { question: "what's an `impl` block?", answer: "where a struct's functions live. `fn new()` builds one — call it `SensorLog::new()`. a `fn` that takes `&self` is a method — call it `log.count()`." },
        ],
      },
      hints: [
        { level: 1, text: "`use std::sync::Mutex;` then `struct SensorLog { entries: Mutex<Vec<String>> }` — the lock owns the data.", energyCost: 5 },
        { level: 2, text: "`impl SensorLog { fn new() -> SensorLog { SensorLog { entries: Mutex::new(Vec::new()) } } ... }`.", energyCost: 8 },
        { level: 3, text: "`fn record(&self, entry: String) { self.entries.lock().unwrap().push(entry); }` and `fn count(&self) -> usize { self.entries.lock().unwrap().len() }`.", energyCost: 12 },
      ],
    },
    "chapter-10:sweep": {
      brief:
        "Write `sweep(log: &Arc<SensorLog>, sensors: u32)`: one thread per sensor, each recording `sensor 01: clear`, `sensor 02: clear`… through `record`, and return only after every thread has finished.\n\nA thread can't borrow `log` — give each one its own handle: `let log = Arc::clone(log);` and `move` it in. Keep the `JoinHandle`s and join them all.\n\nentries: 10\nmirror intact: no writes lost",
      expectedBehavior: CH10_SWEEP_OUTPUT,
      testHarness: `fn main() {
${SWEEP_HARNESS_HEAD}
    if log.count() == 10 {
        println!("mirror intact: no writes lost");
    } else {
        println!("mirror torn: writes lost");
    }
}`,
      expectedOutput: CH10_SWEEP_OUTPUT,
      requiredCode: ["thread::spawn", ".join()", ".record("],
      quickCheck: {
        prompt: "stuck on the sweep? tap the question that's in your head.",
        items: [
          { question: "isn't this just chapter 8 again?", answer: "almost. in chapter 8 each thread returned its own line. here they all push into the same growing Vec — that's why record holds the lock." },
          { question: "what's Arc for?", answer: "shared ownership across threads. `Arc::clone(log)` doesn't copy the log — it makes another handle on the same one, and the log lives until the last handle is gone." },
          { question: "can't i just pass `&log` into the thread?", answer: "no — a spawned thread might outlive the borrow, so rust refuses. move an `Arc` handle in instead." },
          { question: "how do i make the sensor number two digits?", answer: "`format!(\"sensor {:02}: clear\", id)` — `:02` pads with a zero." },
        ],
      },
      hints: [
        { level: 1, text: "`use std::sync::{Arc, Mutex};` and `use std::thread;`. chapter 8's skeleton: spawn them all, keep the handles, join after.", energyCost: 8 },
        { level: 2, text: "inside the loop: `let log = Arc::clone(log);` then `handles.push(thread::spawn(move || log.record(format!(\"sensor {:02}: clear\", id))));`.", energyCost: 12 },
        { level: 3, text: "`for id in 1..=sensors { ... }` then `for h in handles { h.join().unwrap(); }` — the lock inside record does all the protecting.", energyCost: 20 },
      ],
    },
    "chapter-10:snapshot": {
      brief:
        "Add `snapshot(&self) -> Vec<String>` to `SensorLog`: lock, clone the entries into a new Vec, sort the copy with `.sort()`, return it. The live log stays untouched.\n\nThe harness scribbles on the first snapshot and prints a second one:\n\nentries: 10\nsensor 01: clear\n…\nsensor 10: clear\ngrid mirror: STABLE",
      expectedBehavior: CH10_SNAPSHOT_OUTPUT,
      testHarness: `fn main() {
${SWEEP_HARNESS_HEAD}
    let mut snap = log.snapshot();
    snap[0] = "sensor 00: TAMPERED".to_string();
    for e in log.snapshot() {
        println!("{}", e);
    }
    let probe = SensorLog::new();
    probe.record("sensor 09: probe".to_string());
    probe.record("sensor 02: probe".to_string());
    if probe.snapshot() != ["sensor 02: probe", "sensor 09: probe"] {
        println!("snapshot is not reading the log");
    }
    println!("grid mirror: STABLE");
}`,
      expectedOutput: CH10_SNAPSHOT_OUTPUT,
      requiredCode: [".sort"],
      quickCheck: {
        prompt: "stuck on the snapshot? tap the question that's in your head.",
        items: [
          { question: "why not hand out the Vec itself?", answer: "you can't, and that's the point. the Vec lives inside the lock, and a reference to it dies with the guard. rust makes you copy — kira's alias bug doesn't compile here." },
          { question: "how do i copy it?", answer: "`self.entries.lock().unwrap().clone()` — a new Vec with its own Strings. the guard is dropped at the end of that line, so the lock is held only for the copy." },
          { question: "why sort it?", answer: "threads finish in whatever order they like. sorting the copy gives the same output every run — the only kind you can check." },
          { question: "can i sort the entries in place instead?", answer: "that rearranges the shared log as a side effect of reading it. sort the copy." },
        ],
      },
      hints: [
        { level: 1, text: "a method on `SensorLog`, like count: `fn snapshot(&self) -> Vec<String>`.", energyCost: 8 },
        { level: 2, text: "`let mut out = self.entries.lock().unwrap().clone();` — out is yours, the lock is already open again.", energyCost: 12 },
        { level: 3, text: "`out.sort();` then `out` on the last line, no semicolon.", energyCost: 20 },
      ],
    },
    "chapter-10:pulse": {
      brief:
        "Write `pulse(total: &Arc<AtomicU64>, sensors: u32, readings: u32)`: one thread per sensor, each adding `readings` pulses to the shared counter with `total.fetch_add(1, Ordering::SeqCst)` — no Mutex. Join them all before returning.\n\nreadings: 10000\ngrid image: COMPLETE\nreadings: 7500",
      expectedBehavior: CH10_PULSE_OUTPUT,
      testHarness: `fn main() {
    let total = std::sync::Arc::new(std::sync::atomic::AtomicU64::new(0));
    pulse(&total, 10, 1000);
    let n = total.load(std::sync::atomic::Ordering::SeqCst);
    println!("readings: {}", n);
    if n == 10000 {
        println!("grid image: COMPLETE");
    } else {
        println!("grid image: TORN");
    }
    let recount = std::sync::Arc::new(std::sync::atomic::AtomicU64::new(0));
    pulse(&recount, 3, 2500);
    println!("readings: {}", recount.load(std::sync::atomic::Ordering::SeqCst));
}`,
      expectedOutput: CH10_PULSE_OUTPUT,
      requiredCode: ["fetch_add("],
      quickCheck: {
        prompt: "stuck on the counter? tap the question that's in your head.",
        items: [
          { question: "why not a plain `u64` and `+= 1`?", answer: "rust won't let ten threads hold `&mut` to one number — it won't compile. and load-add-store by hand would lose pulses: two threads read 41, both write 42." },
          { question: "what does fetch_add do differently?", answer: "the read, add and write happen as one step no other thread can split. no lock, nobody waits, nothing lost." },
          { question: "why not `Mutex<u64>`?", answer: "it would be correct. but one number is exactly what atomics are for. a lock for anything with more than one moving part, an atomic for a single counter." },
          { question: "what is `Ordering::SeqCst`?", answer: "how strictly this step lines up with other threads' memory. SeqCst is the strictest and the easiest to reason about. a pure counter would be fine with `Relaxed` too — join already makes every add visible." },
        ],
      },
      hints: [
        { level: 1, text: "`use std::sync::atomic::{AtomicU64, Ordering};`. the counter arrives as an `&Arc<AtomicU64>` — clone a handle per thread, like the log.", energyCost: 8 },
        { level: 2, text: "inside each thread: `for _ in 0..readings { total.fetch_add(1, Ordering::SeqCst); }`.", energyCost: 12 },
        { level: 3, text: "sweep's shape: `let total = Arc::clone(total);`, `move` it into `thread::spawn`, keep the handles, join them all.", energyCost: 20 },
      ],
    },
  },
};

// ══════════════════════════════════════════════════════════════
//  Chapter 10.2 — COUNTDOWN CLOCK
// ══════════════════════════════════════════════════════════════

/** The hub's display, owned by the harness: `Mar 15, 2:30 AM`. */
const HUB_CLOCK = `fn hub_clock(t: &GhostTime) -> String {
    let months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    let mins = t.clock.as_secs() / 60;
    let (h, m) = (mins / 60 % 24, mins % 60);
    let h12 = if h % 12 == 0 { 12 } else { h % 12 };
    let half = if h < 12 { "AM" } else { "PM" };
    format!("{} {}, {}:{:02} {}", months[t.month as usize - 1], t.day, h12, m, half)
}`;

export const RS_CHAPTER_10_2: ChallengeRealization = {
  concepts: ["Parsing into Result", "Duration arithmetic", "checked_sub"],
  steps: {
    "chapter-10.2:scaffold": helloScaffold("`std::time::Duration` joins the `use` lines in step 1."),
    "chapter-10.2:parse": {
      brief:
        "Rust's standard library has no calendar (real projects use the `chrono` crate), so read the stamps yourself.\n\nWrite `struct GhostTime { month: u64, day: u64, clock: Duration }` — `clock` is the time since midnight. Then `parse_ghost_time(s: &str) -> Result<GhostTime, String>` for stamps like `2024-03-15 02:30:00`: split the date from the time at the space, split each on `-` and `:`, `parse::<u64>()` every piece, and build `clock` with `Duration::from_secs(...)`. A stamp that doesn't fit is an `Err` — never a crash.\n\nThe hub prints each time as `Mar 15, 2:30 AM`:\n\nMar 15, 2:30 AM\nMar 15, 3:10 PM\nbad stamp rejected",
      expectedBehavior: CH10_2_PARSE_OUTPUT,
      testHarness: `${HUB_CLOCK}

fn main() {
    let breach = parse_ghost_time("2024-03-15 02:30:00").unwrap();
    println!("{}", hub_clock(&breach));
    let sweep = parse_ghost_time("2024-03-15 15:10:00").unwrap();
    println!("{}", hub_clock(&sweep));
    if parse_ghost_time("15/03/2024 02:30").is_err() {
        println!("bad stamp rejected");
    }
}`,
      expectedOutput: CH10_2_PARSE_OUTPUT,
      requiredCode: [".parse", "Duration::from_secs"],
      quickCheck: {
        prompt: "stuck on the stamp? tap the question that's in your head.",
        items: [
          { question: "how do i cut the stamp in two?", answer: "`s.split_once(' ')` gives `Some((date, time))`, or `None` when there's no space. `.ok_or(\"no time\")?` turns that None into your Err and leaves." },
          { question: "how do i get the numbers out?", answer: "`date.split('-').collect::<Vec<&str>>()` gives the three pieces. each one: `piece.parse::<u64>()` — a Result, so `?` it." },
          { question: "parse's error isn't a String — `?` complains?", answer: "turn it into one on the way: `.map_err(|e| e.to_string())?`. now every error in the function is a String." },
          { question: "why check how many pieces there are?", answer: "`15/03/2024` has no `-` in it — one piece, and `date[1]` would crash. check `len() == 3` first and return an `Err` instead." },
          { question: "how does clock become a Duration?", answer: "seconds since midnight: `Duration::from_secs(h * 3600 + m * 60 + s)`. `use std::time::Duration;` at the top." },
        ],
      },
      hints: [
        { level: 1, text: "`let (date, time) = s.split_once(' ').ok_or(\"no space\")?;` — then split each on `-` and `:` into a `Vec<&str>`.", energyCost: 5 },
        { level: 2, text: "a little helper keeps it short: `fn num(p: &str) -> Result<u64, String> { p.parse::<u64>().map_err(|e| e.to_string()) }`.", energyCost: 8 },
        { level: 3, text: "check both lengths are 3 (else `return Err(...)`), then `Ok(GhostTime { month: num(date[1])?, day: num(date[2])?, clock: Duration::from_secs(num(time[0])? * 3600 + num(time[1])? * 60 + num(time[2])?) })`.", energyCost: 12 },
      ],
    },
    "chapter-10.2:deadline": {
      brief:
        "Two functions.\n\n`deadline(breach: &GhostTime, hours: u64) -> GhostTime` — the same day, `clock` moved on by `Duration::from_secs(hours * 3600)`.\n\n`time_remaining(now: &GhostTime, dead: &GhostTime) -> String` — `5h30m remaining` style (minutes always two digits), or `EXPIRED` once the deadline has passed. A `Duration` can't go below zero: `dead.clock.checked_sub(now.clock)` gives `Some(left)`, or `None` when now is already past it.\n\nMar 15, 2:30 PM\n5h30m remaining\n0h02m remaining\nEXPIRED\n1h30m remaining",
      expectedBehavior: CH10_2_DEADLINE_OUTPUT,
      testHarness: `${HUB_CLOCK}

fn main() {
    let breach = parse_ghost_time("2024-03-15 02:30:00").unwrap();
    let dead = deadline(&breach, 12);
    println!("{}", hub_clock(&dead));

    let now1 = parse_ghost_time("2024-03-15 09:00:00").unwrap();
    println!("{}", time_remaining(&now1, &dead));
    let now2 = parse_ghost_time("2024-03-15 14:28:00").unwrap();
    println!("{}", time_remaining(&now2, &dead));
    let now3 = parse_ghost_time("2024-03-15 15:00:00").unwrap();
    println!("{}", time_remaining(&now3, &dead));

    println!("{}", time_remaining(&now1, &deadline(&breach, 8)));
}`,
      expectedOutput: CH10_2_DEADLINE_OUTPUT,
      requiredCode: ["checked_sub"],
      quickCheck: {
        prompt: "stuck on the arithmetic? tap the question that's in your head.",
        items: [
          { question: "how do i add hours?", answer: "add a Duration: `breach.clock + Duration::from_secs(hours * 3600)`. month and day copy straight across." },
          { question: "why can't i just subtract?", answer: "`dead.clock - now.clock` crashes when now is later — a Duration has no negative. `checked_sub` asks first: `Some(left)` or `None`." },
          { question: "how do i turn the Duration into 5h30m?", answer: "`left.as_secs() / 60` is the total minutes — 330. hours is `mins / 60`, the rest is `mins % 60`." },
          { question: "how do i get the 02 in 0h02m?", answer: "`format!(\"{}h{:02}m remaining\", h, m)` — `:02` pads to two digits." },
        ],
      },
      hints: [
        { level: 1, text: "`fn deadline(breach: &GhostTime, hours: u64) -> GhostTime { GhostTime { month: breach.month, day: breach.day, clock: breach.clock + Duration::from_secs(hours * 3600) } }`.", energyCost: 5 },
        { level: 2, text: "`match dead.clock.checked_sub(now.clock) { Some(left) => ..., None => \"EXPIRED\".to_string() }`.", energyCost: 8 },
        { level: 3, text: "in the Some arm: `let mins = left.as_secs() / 60; format!(\"{}h{:02}m remaining\", mins / 60, mins % 60)`.", energyCost: 12 },
      ],
    },
    "chapter-10.2:log": {
      brief:
        "Write `format_log(events: &[&str], times: &[&str]) -> String`: parse `times[0]` as the start, then for each event add `[+Nm] event` and a newline, where N is whole minutes since the start. No events, empty string.\n\nUse your `parse_ghost_time` for every stamp, and the Durations for the gap: `(t.clock - start.clock).as_secs() / 60`.\n\n[+0m] cell breach\n[+17m] corridor clear\n[+45m] shaft accessed\n[+225m] floor 2 reached\n…",
      expectedBehavior: CH10_2_LOG_OUTPUT,
      testHarness: `fn main() {
    let events = ["cell breach", "corridor clear", "shaft accessed", "floor 2 reached"];
    let times = [
        "2024-03-15 02:30:00",
        "2024-03-15 02:47:00",
        "2024-03-15 03:15:00",
        "2024-03-15 06:15:00",
    ];
    let main_log = format_log(&events, &times);
    let grid_log = format_log(&["grid tap", "sensor 06 flagged"], &["2024-03-15 13:50:00", "2024-03-15 13:58:30"]);
    let empty_log = format_log(&[], &[]);
    print!("{}{}{}", main_log, grid_log, empty_log);
    if format_log(&["probe", "probe two"], &["2024-03-15 20:00:00", "2024-03-15 21:01:59"]) != "[+0m] probe\\n[+61m] probe two\\n" {
        println!("the log isn't reading its stamps");
    }
}`,
      expectedOutput: CH10_2_LOG_OUTPUT,
      requiredCode: [".as_secs()"],
      quickCheck: {
        prompt: "stuck on the log? tap the question that's in your head.",
        items: [
          { question: "how do i walk two lists together?", answer: "`for (event, stamp) in events.iter().zip(times)` — the same position in both lists belongs to the same event." },
          { question: "how do i get whole minutes?", answer: "`(t.clock - start.clock).as_secs() / 60`. whole-number division drops the leftover: 8 and a half minutes is `8`." },
          { question: "how do i build the text?", answer: "`let mut out = String::new();` then `out.push_str(&format!(\"[+{}m] {}\\n\", mins, event));` each time round." },
          { question: "what if a stamp doesn't parse?", answer: "parse_ghost_time gives an `Err` — `if let Ok(t) = parse_ghost_time(stamp)` skips it. the start works the same way with a `match`." },
          { question: "what about an empty log?", answer: "check `events.is_empty()` first and return the empty String — there's no first time to measure from." },
        ],
      },
      hints: [
        { level: 1, text: "parse `times[0]` once — that's the baseline. every event's offset is its clock minus the baseline's.", energyCost: 5 },
        { level: 2, text: "`let mins = (t.clock - start.clock).as_secs() / 60;` then `out.push_str(&format!(\"[+{}m] {}\\n\", mins, event));`.", energyCost: 8 },
        { level: 3, text: "`if events.is_empty() { return String::new(); }`, `let start = match parse_ghost_time(times[0]) { Ok(t) => t, Err(_) => return String::new() };`, then the zip loop.", energyCost: 12 },
      ],
    },
  },
};

// ══════════════════════════════════════════════════════════════
//  Chapter 11 — CONTACT RETRIEVAL
// ══════════════════════════════════════════════════════════════

// Shipped modules. Each is inlined on one line where the player writes
// `mod json;` / `mod relay;`, so: comments on their own lines only, no
// multi-line string literals. String.raw keeps Rust's backslashes as written.

export const JSON_RS = String.raw`// json — a small stand-in for serde_json (no crates on this terminal).
// json::from_str(text) reads JSON into a Value, or an Err with the reason.
// v["key"] and v[0] look inside a Value — Null when the key isn't there.
// as_str / as_bool / as_f64 / as_array ask what the Value holds: Some or None.
#![allow(dead_code)]
use std::ops::Index;

#[derive(Debug, Clone, PartialEq)]
pub enum Value {
    Null,
    Bool(bool),
    Number(f64),
    String(String),
    Array(Vec<Value>),
    Object(Vec<(String, Value)>),
}

static NULL: Value = Value::Null;

impl Value {
    pub fn get(&self, key: &str) -> Option<&Value> {
        match self {
            Value::Object(fields) => fields.iter().find(|(k, _)| k == key).map(|(_, v)| v),
            _ => None,
        }
    }
    pub fn as_str(&self) -> Option<&str> {
        match self {
            Value::String(s) => Some(s),
            _ => None,
        }
    }
    pub fn as_bool(&self) -> Option<bool> {
        match self {
            Value::Bool(b) => Some(*b),
            _ => None,
        }
    }
    pub fn as_f64(&self) -> Option<f64> {
        match self {
            Value::Number(n) => Some(*n),
            _ => None,
        }
    }
    pub fn as_array(&self) -> Option<&Vec<Value>> {
        match self {
            Value::Array(items) => Some(items),
            _ => None,
        }
    }
    pub fn is_null(&self) -> bool {
        matches!(self, Value::Null)
    }
}

impl<'a> Index<&'a str> for Value {
    type Output = Value;
    fn index(&self, key: &'a str) -> &Value {
        self.get(key).unwrap_or(&NULL)
    }
}

impl Index<usize> for Value {
    type Output = Value;
    fn index(&self, i: usize) -> &Value {
        match self {
            Value::Array(items) => items.get(i).unwrap_or(&NULL),
            _ => &NULL,
        }
    }
}

pub fn from_str(text: &str) -> Result<Value, String> {
    let mut p = Parser { chars: text.chars().collect(), at: 0 };
    let v = p.value()?;
    if p.peek().is_some() {
        return Err(format!("trailing characters at column {}", p.at + 1));
    }
    Ok(v)
}

struct Parser {
    chars: Vec<char>,
    at: usize,
}

impl Parser {
    fn peek(&mut self) -> Option<char> {
        while self.at < self.chars.len() && self.chars[self.at].is_whitespace() {
            self.at += 1;
        }
        self.chars.get(self.at).copied()
    }
    fn eat(&mut self, c: char) -> Result<(), String> {
        match self.peek() {
            Some(found) if found == c => {
                self.at += 1;
                Ok(())
            }
            Some(found) => Err(format!("expected '{}' but found '{}' at column {}", c, found, self.at + 1)),
            None => Err(format!("EOF while parsing: expected '{}'", c)),
        }
    }
    fn value(&mut self) -> Result<Value, String> {
        match self.peek() {
            None => Err("EOF while parsing a value".to_string()),
            Some('{') => self.object(),
            Some('[') => self.array(),
            Some('"') => Ok(Value::String(self.string()?)),
            Some('t') => self.word("true", Value::Bool(true)),
            Some('f') => self.word("false", Value::Bool(false)),
            Some('n') => self.word("null", Value::Null),
            Some(c) if c == '-' || c.is_ascii_digit() => self.number(),
            Some(c) => Err(format!("unexpected '{}' at column {}", c, self.at + 1)),
        }
    }
    fn word(&mut self, w: &str, v: Value) -> Result<Value, String> {
        let end = self.at + w.len();
        if end <= self.chars.len() && self.chars[self.at..end].iter().copied().eq(w.chars()) {
            self.at = end;
            Ok(v)
        } else {
            Err(format!("expected {} at column {}", w, self.at + 1))
        }
    }
    fn number(&mut self) -> Result<Value, String> {
        let start = self.at;
        while self.at < self.chars.len() && (self.chars[self.at].is_ascii_digit() || "+-.eE".contains(self.chars[self.at])) {
            self.at += 1;
        }
        let text: String = self.chars[start..self.at].iter().collect();
        text.parse::<f64>().map(Value::Number).map_err(|_| format!("bad number at column {}", start + 1))
    }
    fn string(&mut self) -> Result<String, String> {
        self.eat('"')?;
        let mut out = String::new();
        loop {
            let c = *self.chars.get(self.at).ok_or("EOF while parsing a string")?;
            self.at += 1;
            match c {
                '"' => return Ok(out),
                '\\' => {
                    let e = *self.chars.get(self.at).ok_or("EOF while parsing a string")?;
                    self.at += 1;
                    match e {
                        'n' => out.push('\n'),
                        't' => out.push('\t'),
                        'r' => out.push('\r'),
                        'u' => {
                            let hex: String = self.chars.iter().skip(self.at).take(4).collect();
                            let code = u32::from_str_radix(&hex, 16).map_err(|_| "bad \\u escape".to_string())?;
                            out.push(char::from_u32(code).unwrap_or('\u{fffd}'));
                            self.at += 4;
                        }
                        other => out.push(other),
                    }
                }
                _ => out.push(c),
            }
        }
    }
    fn array(&mut self) -> Result<Value, String> {
        self.eat('[')?;
        let mut items = Vec::new();
        if self.peek() == Some(']') {
            self.at += 1;
            return Ok(Value::Array(items));
        }
        loop {
            items.push(self.value()?);
            match self.peek() {
                Some(',') => self.at += 1,
                Some(']') => {
                    self.at += 1;
                    return Ok(Value::Array(items));
                }
                _ => return Err(format!("expected ',' or ']' at column {}", self.at + 1)),
            }
        }
    }
    fn object(&mut self) -> Result<Value, String> {
        self.eat('{')?;
        let mut fields = Vec::new();
        if self.peek() == Some('}') {
            self.at += 1;
            return Ok(Value::Object(fields));
        }
        loop {
            let key = self.string()?;
            self.eat(':')?;
            let v = self.value()?;
            fields.push((key, v));
            match self.peek() {
                Some(',') => self.at += 1,
                Some('}') => {
                    self.at += 1;
                    return Ok(Value::Object(fields));
                }
                _ => return Err(format!("expected ',' or '}}' at column {}", self.at + 1)),
            }
        }
    }
}
`;

/** The relay network for one step: the dead drop serves `manifest`. */
export const relayRs = (manifest: string) => `// relay — a stand-in for reqwest::blocking (the terminal has no sockets).
// relay::get(url) asks a host for a page. Err means no server answered at all.
// A server that answers — even with a 503 — is Ok(Response): check
// resp.status() yourself before you trust resp.text().
#![allow(dead_code)]

pub struct Response {
    status: u16,
    body: String,
}

impl Response {
    pub fn status(&self) -> u16 {
        self.status
    }
    pub fn text(self) -> String {
        self.body
    }
}

const DEAD_DROP: &str = r#"${manifest}"#;

pub fn get(url: &str) -> Result<Response, String> {
    let host = url.strip_prefix("http://").unwrap_or(url).split('/').next().unwrap_or("");
    match host {
        "relay.dead-drop" => Ok(Response { status: 200, body: DEAD_DROP.to_string() }),
        "relay.offline" => Ok(Response { status: 503, body: String::new() }),
        _ => Err(format!("error sending request for url ({}): no route to host", url)),
    }
}
`;

const jsonModule = (): CompileModule => ({ module: "terminal", files: [{ path: "json.rs", content: JSON_RS }] });
const relayModules = (manifest: string): CompileModule => ({
  module: "terminal",
  files: [
    { path: "json.rs", content: JSON_RS },
    { path: "relay.rs", content: relayRs(manifest) },
  ],
});

/** Fetch the dead drop or print why not — shared by the fetch and validate harnesses. */
const FETCH_OR_STOP = `    let m = match fetch_manifest("http://relay.dead-drop/ferryman") {
        Ok(m) => m,
        Err(e) => {
            println!("fetch error: {:?}", e);
            return;
        }
    };`;

export const RS_CHAPTER_11: ChallengeRealization = {
  concepts: ["JSON into structs", "HTTP client", "Validation with Result"],
  steps: {
    "chapter-11:scaffold": helloScaffold("The `json` module ships in step 1."),
    "chapter-11:location": {
      brief:
        "This terminal ships a `json` module (rust's real one is the `serde_json` crate). Declare it with `mod json;`. `json::from_str(text)` gives a `Result<json::Value, String>`; `v[\"address\"].as_str()` is `Some(&str)`, or `None` when the field is missing or isn't text.\n\nDefine `struct Location { kind: String, address: String }` — `type` is a keyword in rust, so the json key `type` fills the field `kind`. Then write `parse_location(data: &str) -> Result<Location, String>`: parse, then map each field with `.ok_or(...)?`. A corrupt frame is an `Err`.\n\nbackup -> Unit 6, Rell Foundry, District 7\ncorrupt frame rejected",
      expectedBehavior: CH11_LOCATION_OUTPUT,
      testHarness: `fn main() {
    let raw = r#"{"type":"backup","address":"Unit 6, Rell Foundry, District 7"}"#;
    match parse_location(raw) {
        Ok(loc) => println!("{} -> {}", loc.kind, loc.address),
        Err(e) => {
            println!("parse error: {:?}", e);
            return;
        }
    }
    if parse_location(r#"{"type":"#).is_err() {
        println!("corrupt frame rejected");
    }
}`,
      expectedOutput: CH11_LOCATION_OUTPUT,
      requiredCode: ["json::from_str(", ".as_str()"],
      compileModule: jsonModule(),
      quickCheck: {
        prompt: "stuck on the decode? tap the question that's in your head.",
        items: [
          { question: "where does `json` come from?", answer: "it ships with this step as `json.rs`. `mod json;` at the top of your file plugs it in, then `json::from_str(data)` reads text into a `json::Value`." },
          { question: "why `kind` and not `type`?", answer: "`type` is a rust keyword, so it can't be a field name. the json says `type`, your struct says `kind` — your code joins them: `kind: v[\"type\"]...`. with serde you'd write `#[serde(rename = \"type\")]`." },
          { question: "how do i get a String out of a Value?", answer: "`v[\"address\"].as_str()` is an `Option<&str>`. `.ok_or(\"missing address\")?` opens it or leaves with the Err, then `.to_string()` makes it owned." },
          { question: "what happens with a broken frame?", answer: "`json::from_str` returns an `Err`, and `?` hands it straight back to the caller. no unwrap — this data came off a hostile network." },
        ],
      },
      hints: [
        { level: 1, text: "`mod json;` at the top, then `struct Location { kind: String, address: String }`.", energyCost: 5 },
        { level: 2, text: "`let v = json::from_str(data)?;` — then each field: `v[\"type\"].as_str().ok_or(\"missing type\")?.to_string()`.", energyCost: 8 },
        { level: 3, text: "`Ok(Location { kind: v[\"type\"].as_str().ok_or(\"missing type\")?.to_string(), address: v[\"address\"].as_str().ok_or(\"missing address\")?.to_string() })`.", energyCost: 12 },
      ],
    },
    "chapter-11:manifest": {
      brief:
        "Define `struct Contact { name: String, locations: Vec<Location> }` and `struct Manifest { contact: Contact, verified: bool }`. Write `parse_manifest(data: &str) -> Result<Manifest, String>` that fills the whole tree from one `json::from_str`.\n\nThe locations are a json array: `v[\"contact\"][\"locations\"].as_array()` gives the items; map each one the same way step 1 mapped a location (pull that mapping into its own function and call it from both). `verified` comes from `.as_bool()`.\n\ncontact: FERRYMAN\nverified: true\nprimary -> 14 Kanal Street, Pier 9\nbackup -> Unit 6, Rell Foundry, District 7",
      expectedBehavior: CH11_MANIFEST_OUTPUT,
      testHarness: `fn main() {
    let raw = r#"{
        "contact": {
            "name": "FERRYMAN",
            "locations": [
                {"type": "primary", "address": "14 Kanal Street, Pier 9"},
                {"type": "backup", "address": "Unit 6, Rell Foundry, District 7"}
            ]
        },
        "verified": true
    }"#;
    match parse_manifest(raw) {
        Ok(m) => {
            println!("contact: {}", m.contact.name);
            println!("verified: {}", m.verified);
            for loc in &m.contact.locations {
                println!("{} -> {}", loc.kind, loc.address);
            }
        }
        Err(e) => println!("parse error: {:?}", e),
    }
}`,
      expectedOutput: CH11_MANIFEST_OUTPUT,
      requiredCode: ["Vec<Location>", ".as_array()", ".as_bool()"],
      compileModule: jsonModule(),
      quickCheck: {
        prompt: "stuck on the nesting? tap the question that's in your head.",
        items: [
          { question: "how do i model json inside json?", answer: "a struct inside a struct. Manifest has a Contact, Contact has a `Vec<Location>` — the same shape as the json." },
          { question: "how do i reach inside?", answer: "index twice: `v[\"contact\"][\"name\"]`. a missing key gives Null, and `.as_str()` on Null is `None` — so one `ok_or` catches it however deep." },
          { question: "how does a json list become a Vec?", answer: "`.as_array()` is `Some(&Vec<json::Value>)`. loop it, map each item to a Location with `?`, and push it." },
          { question: "why pull the location mapping out?", answer: "one place decides what a valid location is. `fn location_from(v: &json::Value) -> Result<Location, String>` — parse_location and parse_manifest both call it." },
        ],
      },
      hints: [
        { level: 1, text: "the structs nest the way the json nests: Manifest holds Contact holds `Vec<Location>`.", energyCost: 5 },
        { level: 2, text: "`for item in v[\"contact\"][\"locations\"].as_array().ok_or(\"missing locations\")? { locations.push(location_from(item)?); }`.", energyCost: 8 },
        { level: 3, text: "`Ok(Manifest { contact: Contact { name: ..., locations }, verified: v[\"verified\"].as_bool().ok_or(\"missing verified\")? })`.", energyCost: 12 },
      ],
    },
    "chapter-11:fetch": {
      brief:
        "This step also ships a `relay` module — `mod relay;` — standing in for the `reqwest` crate. `relay::get(url)` is a `Result<relay::Response, String>`: `Err` only when nobody answered. `resp.status()` is the status code, `resp.text()` the body.\n\nWrite `fetch_manifest(url: &str) -> Result<Manifest, String>`: get the url with `?`, return `Err(format!(\"relay returned {}\", status))` unless the status is 200, then hand the body to `parse_manifest`.\n\ncontact: FERRYMAN\nlocations: 2\ndead relay rejected",
      expectedBehavior: CH11_FETCH_OUTPUT,
      testHarness: `fn main() {
${FETCH_OR_STOP}
    println!("contact: {}", m.contact.name);
    println!("locations: {}", m.contact.locations.len());
    if fetch_manifest("http://relay.offline/ferryman").is_err() {
        println!("dead relay rejected");
    }
}`,
      expectedOutput: CH11_FETCH_OUTPUT,
      requiredCode: ["relay::get(", ".status()", ".text()"],
      compileModule: relayModules(MANIFEST_CLEAN),
      quickCheck: {
        prompt: "stuck on the fetch? tap the question that's in your head.",
        items: [
          { question: "a 503 came back as `Ok`?", answer: "right — `relay::get` only fails when it can't reach a server at all. a server that answers 503 answered. check `resp.status()` yourself." },
          { question: "why check the status before reading the body?", answer: "a dead relay's body is empty or an error page. reading it as a manifest gives a confusing parse error. the status says what actually happened." },
          { question: "why does `text()` take the response?", answer: "`text(self)` hands you the body and uses the response up. read the status first, then take the text." },
          { question: "how do i build that error?", answer: "`return Err(format!(\"relay returned {}\", resp.status()));` — the caller decides what to do with it." },
        ],
      },
      hints: [
        { level: 1, text: "`mod relay;` beside `mod json;`. `let resp = relay::get(url)?;` — no answer at all is already an Err.", energyCost: 8 },
        { level: 2, text: "`if resp.status() != 200 { return Err(format!(\"relay returned {}\", resp.status())); }`.", energyCost: 12 },
        { level: 3, text: "last line: `parse_manifest(&resp.text())` — no semicolon, its Result is yours.", energyCost: 20 },
      ],
    },
    "chapter-11:validate": {
      brief:
        "Write `validate_location(loc: &Location, safe: &[&str]) -> Result<(), String>`: `Ok(())` if the address contains any safe district (`loc.address.contains(d)`), otherwise `Err(format!(\"address {:?} is outside safe districts - possible tamper\", loc.address))` — `{:?}` prints the address in double quotes, exactly as it came over the wire.\n\nThe harness fetches the live manifest and checks every location:\n\nprimary REJECT: address \"Warehouse 2, Corvin Yard, District 4\" is outside safe districts - possible tamper\nbackup CLEAR: Unit 6, Rell Foundry, District 7\npier CLEAR: 14 Kanal Street, Pier 9",
      expectedBehavior: CH11_VALIDATE_OUTPUT,
      testHarness: `fn main() {
${FETCH_OR_STOP}
    let safe = ["District 7", "Pier 9"];
    for loc in &m.contact.locations {
        match validate_location(loc, &safe) {
            Err(e) => println!("{} REJECT: {}", loc.kind, e),
            Ok(()) => println!("{} CLEAR: {}", loc.kind, loc.address),
        }
    }
    let pier = Location { kind: "pier".to_string(), address: "14 Kanal Street, Pier 9".to_string() };
    if validate_location(&pier, &safe).is_ok() {
        println!("{} CLEAR: {}", pier.kind, pier.address);
    }
    if validate_location(&pier, &["District 7"]).is_ok() {
        println!("pier cleared without a safe district");
    }
}`,
      expectedOutput: CH11_VALIDATE_OUTPUT,
      requiredCode: [".contains("],
      compileModule: relayModules(MANIFEST_TAMPERED),
      quickCheck: {
        prompt: "stuck on the check? tap the question that's in your head.",
        items: [
          { question: "how do i check one address against a list?", answer: "`safe.iter().any(|d| loc.address.contains(d))` — true as soon as one district matches. a `for` loop that returns `Ok(())` on a match works too." },
          { question: "what does `Result<(), String>` mean?", answer: "nothing to hand back when it's fine — `Ok(())`, the empty value. when it's not, `Err` carries the reason." },
          { question: "what does `{:?}` do to a String?", answer: "prints it the debug way — in double quotes. the log shows exactly what came over the wire, spaces and all." },
          { question: "why return an Err instead of printing?", answer: "the caller decides what to do with it. your function just says clean or not, and why." },
        ],
      },
      hints: [
        { level: 1, text: "`if safe.iter().any(|d| loc.address.contains(d)) { return Ok(()); }`.", energyCost: 8 },
        { level: 2, text: "nothing matched = tampered. the last line builds the Err.", energyCost: 12 },
        { level: 3, text: "`Err(format!(\"address {:?} is outside safe districts - possible tamper\", loc.address))` — no semicolon.", energyCost: 20 },
      ],
    },
  },
};

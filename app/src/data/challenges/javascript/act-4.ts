// ── Act IV in JavaScript ──
// Same steps, stakes, XP and events as the Go chapters; the code-shaped half is
// realized here. Divergences (docs/act-4-plan.md §3):
//   • one thread: a race only exists ACROSS an `await`. SensorLog's write is a
//     read → `await wire()` → write, and the lock is a promise chain that runs
//     each write's critical section after the one before it
//   • Go's copied-mutex trap has no twin — class instances are shared references
//   • Promise.all is the WaitGroup; FIFO chains keep entries in call order, so
//     the snapshot harness records sensors out of order to make sorting matter
//   • Atomics.add on an Int32Array: on one event loop `total[0]++` with no await
//     in between is already safe — Atomics is the tool once memory is shared
//     between workers, and the decision rule (one number → atomic, compound
//     state → lock) carries
//   • GHOST stamps are UTC: `new Date(s.replace(" ", "T") + "Z")`. An invalid
//     stamp doesn't throw — it's an Invalid Date — so the player throws
//   • times print through UTC getters in the harness (no Intl: ICU versions
//     disagree on the space before AM/PM)
//   • JSON.parse hands back whatever was sent — picking the fields you trust IS
//     the struct tag; the harnesses send an extra field to prove it
//   • `fetch` comes from a shipped ./relay.js (WHATWG-shaped). A 503 resolves
//     like any answer — check `res.ok` yourself
// Code runs on the sandbox's virtual clock (src/lib/javascript/runtime.ts).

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
    prompt: "same one-liner, new terminal — tap whatever you need a refresher on.",
    items: [
      { question: "how do i print again?", answer: "`console.log(\"Hello World\");` — one line is the whole program." },
      { question: "do i need an import?", answer: "not yet. the file is the program — one line and it runs." },
    ],
  } satisfies QuickCheck,
  hints: [
    { level: 1, text: "`console.log(...)` writes a line to the terminal.", energyCost: 5 },
    { level: 2, text: "text goes in quotes inside the brackets.", energyCost: 8 },
    { level: 3, text: "`console.log(\"Hello World\");`", energyCost: 12 },
  ] satisfies ChallengeHint[],
});

// ══════════════════════════════════════════════════════
//  Chapter 10 · SENSOR SWEEP
// ══════════════════════════════════════════════════════

const SCRAMBLED = "[6, 2, 9, 1, 10, 4, 7, 3, 8, 5]";

export const JS_CHAPTER_10: ChallengeRealization = {
  concepts: ["Classes", "Promise-chain Locks", "Critical Sections", "Atomics"],
  steps: {
    "chapter-10:scaffold": helloScaffold("The sensor log comes next."),
    "chapter-10:lock": {
      brief:
        "The mirror sits across the sensor bus — every write is a round trip. Write `const wire = () => new Promise((resolve) => setTimeout(resolve, 0));` (chapter 9's sleep, zero ms), then a `class SensorLog` with two fields: `entries = [];` and `queue = Promise.resolve();`.\n\n`record(entry)` — the write: `const page = this.entries; await wire(); this.entries = [...page, entry];`. Two records at once would both read the same page, and the second write wipes the first. So chain the write onto the queue: `const write = this.queue.then(async () => { …the three lines… }); this.queue = write; return write;`\n\n`count()` returns `this.entries.length`.\n\nThe terminal sends three records at once:\n\nentries: 3",
      expectedBehavior: CH10_LOCK_OUTPUT,
      testHarness: `const log = new SensorLog();
await Promise.all([
  log.record("sensor 03: motion in stairwell"),
  log.record("sensor 07: corridor clear"),
  log.record("sensor 01: door cycled"),
]);
console.log("entries:", log.count());`,
      expectedOutput: CH10_LOCK_OUTPUT,
      requiredCode: ["this.queue", ".then(", "wire()"],
      quickCheck: {
        prompt: "stuck on the lock? tap the question that's in your head.",
        items: [
          { question: "what is a class?", answer: "a blueprint. `class SensorLog { … }` describes one; `new SensorLog()` builds one. fields like `entries = [];` are what every log starts with; methods like `count() { … }` are what it can do." },
          { question: "what is `this`?", answer: "inside a method, `this` is the object the method was called on. `log.count()` runs count with `this` = log, so `this.entries` is that log's entries." },
          { question: "javascript has one thread — how can writes be lost?", answer: "nothing runs between two lines that don't await. but `await wire()` pauses the write, and while it's paused the other records run. they all read the same old page, and each write wipes the last." },
          { question: "how does the chain make it one at a time?", answer: "`this.queue.then(fn)` runs fn only after the queue settles. you store that new promise as the queue, so the next record waits for this one. a line at a door." },
          { question: "why return `write`?", answer: "so the caller can await it. the terminal waits for all three writes with Promise.all before it counts." },
        ],
      } satisfies QuickCheck,
      hints: [
        { level: 1, text: "start with the fields: `class SensorLog { entries = []; queue = Promise.resolve(); }` — an empty log and a queue nobody is in yet.", energyCost: 5 },
        { level: 2, text: "inside `record(entry)`: `const write = this.queue.then(async () => { … });` — the read, `await wire();` and the write all go inside that arrow.", energyCost: 8 },
        { level: 3, text: "then `this.queue = write; return write;` — and `count() { return this.entries.length; }`.", energyCost: 12 },
      ],
    },
    "chapter-10:sweep": {
      brief:
        "Write `async function sweep(log, sensors)`: one `log.record(...)` per sensor, all started at once, each recording `sensor 01: clear`, `sensor 02: clear`… (two digits: `String(id).padStart(2, \"0\")`). Wait for every one with `Promise.all` before returning.\n\nentries: 10\nmirror intact: no writes lost",
      expectedBehavior: CH10_SWEEP_OUTPUT,
      testHarness: `const log = new SensorLog();
await sweep(log, 10);
console.log("entries:", log.count());
if (log.count() === 10) {
  console.log("mirror intact: no writes lost");
} else {
  console.log("mirror torn: writes lost");
}`,
      expectedOutput: CH10_SWEEP_OUTPUT,
      requiredCode: ["Promise.all", ".record("],
      quickCheck: {
        prompt: "stuck on the sweep? tap the question that's in your head.",
        items: [
          { question: "isn't this just chapter 8 again?", answer: "almost. in chapter 8 every job built its own answer. here they all write into one log — that's why record has the queue." },
          { question: "what goes wrong without the queue?", answer: "all ten read the empty page before any of them writes. each writes its page plus one entry — and the last write wins. one entry survives. nothing crashes." },
          { question: "how do i make the number two digits?", answer: "`String(id).padStart(2, \"0\")` — 1 becomes `01`, 10 stays `10`." },
          { question: "how does sweep know they're done?", answer: "collect the promises record hands back and `await Promise.all(jobs)`." },
        ],
      } satisfies QuickCheck,
      hints: [
        { level: 1, text: "`const jobs = [];` then a loop from 1 to sensors that pushes `log.record(...)` — no `await` inside the loop.", energyCost: 8 },
        { level: 2, text: "the entry is `` `sensor ${String(id).padStart(2, \"0\")}: clear` ``.", energyCost: 12 },
        { level: 3, text: "after the loop: `await Promise.all(jobs);`. the queue inside record does all the protecting.", energyCost: 20 },
      ],
    },
    "chapter-10:snapshot": {
      brief:
        "Add a method `snapshot()` to SensorLog: return a sorted COPY of the entries — `[...this.entries].sort()`. Never `this.entries` itself.\n\nThe terminal has the sensors report out of order, scribbles on the first snapshot it gets, then asks for a fresh one:\n\nentries: 10\nsensor 01: clear\n…\nsensor 10: clear\ngrid mirror: STABLE",
      expectedBehavior: CH10_SNAPSHOT_OUTPUT,
      testHarness: `const log = new SensorLog();
await Promise.all(${SCRAMBLED}.map((n) => log.record(\`sensor \${String(n).padStart(2, "0")}: clear\`)));
console.log("entries:", log.count());
const snap = log.snapshot();
snap[0] = "sensor 00: TAMPERED";
for (const e of log.snapshot()) {
  console.log(e);
}
console.log("grid mirror: STABLE");`,
      expectedOutput: CH10_SNAPSHOT_OUTPUT,
      requiredCode: [".sort("],
      quickCheck: {
        prompt: "stuck on the snapshot? tap the question that's in your head.",
        items: [
          { question: "why not just return this.entries?", answer: "that hands out the live array. whoever holds it can change the log itself — the terminal writes TAMPERED into it to check. kira's bug from her encoder, pointed the other way." },
          { question: "what does `[...this.entries]` do?", answer: "spreads every entry into a brand new array. same strings, different array — change the copy and the log doesn't notice." },
          { question: "why sort it?", answer: "sensors report in whatever order they finish. `.sort()` puts strings in order, so the mirror reads the same every time." },
          { question: "can i sort this.entries instead?", answer: "`.sort()` sorts in place — it rearranges the array you call it on. on the log, that changes everyone's data. sort the copy." },
          { question: "doesn't snapshot need the queue?", answer: "no. it never awaits, so nothing can run in the middle of it. the queue is only for code that pauses halfway." },
        ],
      } satisfies QuickCheck,
      hints: [
        { level: 1, text: "a method is a name, brackets and a body inside the class: `snapshot() { … }`.", energyCost: 8 },
        { level: 2, text: "`[...this.entries]` is a new array. `.sort()` sorts strings in place — fine, because the copy is yours.", energyCost: 12 },
        { level: 3, text: "`snapshot() { return [...this.entries].sort(); }`", energyCost: 20 },
      ],
    },
    "chapter-10:pulse": {
      brief:
        "Write `async function pulse(total, sensors, readings)`. `total` is an `Int32Array(1)` — one shared number. Start one job per sensor: it waits `await wire();` for its burst, then adds `readings` pulses one at a time with `Atomics.add(total, 0, 1)`. `await Promise.all(...)` before returning.\n\nThe terminal reads the count with `Atomics.load(total, 0)`:\n\nreadings: 10000\ngrid image: COMPLETE\nreadings: 7500",
      expectedBehavior: CH10_PULSE_OUTPUT,
      testHarness: `const total = new Int32Array(1);
await pulse(total, 10, 1000);
console.log("readings:", Atomics.load(total, 0));
if (Atomics.load(total, 0) === 10000) {
  console.log("grid image: COMPLETE");
} else {
  console.log("grid image: TORN");
}
const recount = new Int32Array(1);
await pulse(recount, 3, 2500);
console.log("readings:", Atomics.load(recount, 0));`,
      expectedOutput: CH10_PULSE_OUTPUT,
      requiredCode: ["Atomics.add"],
      quickCheck: {
        prompt: "stuck on the counter? tap the question that's in your head.",
        items: [
          { question: "what is an Int32Array?", answer: "a fixed row of whole numbers. `new Int32Array(1)` is one slot, starting at 0. it's the kind of memory javascript can share between workers." },
          { question: "what does Atomics.add do?", answer: "`Atomics.add(total, 0, 1)` adds 1 to slot 0 as one step — read, add and write together, nothing in between." },
          { question: "isn't `total[0]++` fine here?", answer: "on one thread with no await in the middle, yes. but give the array to a worker and two threads can both read 41 and both write 42. Atomics is safe either way." },
          { question: "why not use the queue again?", answer: "you could. but one number is exactly what atomics are for. queue for anything with more than one moving part, atomic for a single counter." },
        ],
      } satisfies QuickCheck,
      hints: [
        { level: 1, text: "the fan-out from sweep: build one job per sensor, `await Promise.all(jobs)`.", energyCost: 8 },
        { level: 2, text: "each job is `(async () => { await wire(); … })()` — an async arrow you call straight away, so it starts now.", energyCost: 12 },
        { level: 3, text: "inside it: `for (let r = 0; r < readings; r++) Atomics.add(total, 0, 1);`", energyCost: 20 },
      ],
    },
  },
};

// ══════════════════════════════════════════════════════
//  Chapter 10.2 · COUNTDOWN CLOCK
// ══════════════════════════════════════════════════════

/** Prints a Date as `Mar 15, 2:30 AM` in UTC — getters, not Intl, so every engine agrees byte for byte. */
const STAMP = `const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const stamp = (d) => {
  const h = d.getUTCHours();
  return \`\${MONTHS[d.getUTCMonth()]} \${d.getUTCDate()}, \${h % 12 || 12}:\${String(d.getUTCMinutes()).padStart(2, "0")} \${h < 12 ? "AM" : "PM"}\`;
};`;

export const JS_CHAPTER_10_2: ChallengeRealization = {
  concepts: ["Date", "UTC Timestamps", "Millisecond Arithmetic"],
  steps: {
    "chapter-10.2:scaffold": helloScaffold("GHOST's clock comes next."),
    "chapter-10.2:parse": {
      brief:
        "Write `parseGhostTime(s)` that reads a stamp like `2024-03-15 02:30:00` and returns a `Date`.\n\nGHOST writes UTC. Turn the stamp into the standard form — a `T` between date and time, a `Z` for UTC on the end: `new Date(s.replace(\" \", \"T\") + \"Z\")`.\n\nA stamp that doesn't fit doesn't throw — you get an Invalid Date. Check `isNaN(d)` and `throw new Error(...)` yourself.\n\nThe hub prints each time in UTC as `Mar 15, 2:30 AM`:\n\nMar 15, 2:30 AM\nMar 15, 3:10 PM\nbad stamp rejected",
      expectedBehavior: CH10_2_PARSE_OUTPUT,
      testHarness: `${STAMP}
console.log(stamp(parseGhostTime("2024-03-15 02:30:00")));
console.log(stamp(parseGhostTime("2024-03-15 15:10:00")));
try {
  parseGhostTime("15/03/2024 02:30");
} catch {
  console.log("bad stamp rejected");
}`,
      expectedOutput: CH10_2_PARSE_OUTPUT,
      requiredCode: ["new Date(", "isNaN(", "throw"],
      quickCheck: {
        prompt: "stuck on the stamp? tap the question that's in your head.",
        items: [
          { question: "why the `T` and the `Z`?", answer: "`2024-03-15T02:30:00Z` is the one shape every javascript engine must read the same way. T joins date and time. Z means UTC — leave it off and the stamp is read as YOUR local time." },
          { question: "what if the stamp is garbage?", answer: "`new Date(\"15/03/2024T02:30Z\")` doesn't throw. it gives an Invalid Date, whose time is NaN. `isNaN(d)` is true for it." },
          { question: "how do i throw my own error?", answer: "`throw new Error(\"bad stamp: \" + s);` — it stops the function on the spot. the terminal catches it with try/catch." },
          { question: "what does replace do?", answer: "`s.replace(\" \", \"T\")` swaps the first space for a T and gives back a new string. strings never change in place." },
        ],
      } satisfies QuickCheck,
      hints: [
        { level: 1, text: "`const d = new Date(s.replace(\" \", \"T\") + \"Z\");` — the Z says the stamp is UTC.", energyCost: 5 },
        { level: 2, text: "an unreadable stamp gives an Invalid Date, not an error. `if (isNaN(d)) throw new Error(...)`.", energyCost: 8 },
        { level: 3, text: "``function parseGhostTime(s) { const d = new Date(s.replace(\" \", \"T\") + \"Z\"); if (isNaN(d)) throw new Error(`bad stamp: ${s}`); return d; }``", energyCost: 12 },
      ],
    },
    "chapter-10.2:deadline": {
      brief:
        "Two functions. Under the hood a Date is a count of milliseconds — `d.getTime()`.\n\n`deadline(breach, hours)` — a NEW Date, that many hours later: `new Date(breach.getTime() + hours * 3_600_000)`. Don't change `breach`.\n\n`timeRemaining(now, dead)` — the gap in milliseconds is `dead.getTime() - now.getTime()`. Zero or less: `EXPIRED`. Otherwise whole minutes with `Math.floor`, then ``${h}h${mm}m remaining`` with the minutes always two digits.\n\nMar 15, 2:30 PM\n5h30m remaining\n0h02m remaining\nEXPIRED\n1h30m remaining",
      expectedBehavior: CH10_2_DEADLINE_OUTPUT,
      testHarness: `${STAMP}
const breach = parseGhostTime("2024-03-15 02:30:00");
const dead = deadline(breach, 12);
console.log(stamp(dead));
const now1 = parseGhostTime("2024-03-15 09:00:00");
console.log(timeRemaining(now1, dead));
console.log(timeRemaining(parseGhostTime("2024-03-15 14:28:00"), dead));
console.log(timeRemaining(parseGhostTime("2024-03-15 15:00:00"), dead));
console.log(timeRemaining(now1, deadline(breach, 8)));`,
      expectedOutput: CH10_2_DEADLINE_OUTPUT,
      requiredCode: ["getTime()", "Math.floor("],
      quickCheck: {
        prompt: "stuck on the arithmetic? tap the question that's in your head.",
        items: [
          { question: "how do i add hours to a Date?", answer: "add milliseconds to its time and build a new one: `new Date(breach.getTime() + hours * 3_600_000)`. an hour is 3,600,000 ms." },
          { question: "what are the underscores in 3_600_000?", answer: "just for your eyes. javascript ignores them — `3_600_000` is `3600000`, easier to count." },
          { question: "why a new Date instead of setHours?", answer: "`setHours` changes the Date you call it on. the terminal reuses `breach` for a second deadline — move it once and every later answer is off." },
          { question: "how do i split minutes into hours?", answer: "`Math.floor(ms / 60_000)` is whole minutes. `Math.floor(mins / 60)` is the hours, `mins % 60` what's left over." },
        ],
      } satisfies QuickCheck,
      hints: [
        { level: 1, text: "`deadline` is one line: `return new Date(breach.getTime() + hours * 3_600_000);`", energyCost: 5 },
        { level: 2, text: "`const ms = dead.getTime() - now.getTime(); if (ms <= 0) return \"EXPIRED\";`", energyCost: 8 },
        { level: 3, text: "``const mins = Math.floor(ms / 60_000); return `${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, \"0\")}m remaining`;``", energyCost: 12 },
      ],
    },
    "chapter-10.2:log": {
      brief:
        "Write `formatLog(events, times)`: parse `times[0]` as the start, then for each event add a line `[+Nm] event` ending in `\\n`, where N is whole minutes since the start (`Math.floor`). No events: return `\"\"`.\n\nThe terminal prints two logs and an empty one:\n\n[+0m] cell breach\n[+17m] corridor clear\n[+45m] shaft accessed\n[+225m] floor 2 reached\n…",
      expectedBehavior: CH10_2_LOG_OUTPUT,
      testHarness: `const events = ["cell breach", "corridor clear", "shaft accessed", "floor 2 reached"];
const times = [
  "2024-03-15 02:30:00",
  "2024-03-15 02:47:00",
  "2024-03-15 03:15:00",
  "2024-03-15 06:15:00",
];
const out =
  formatLog(events, times) +
  formatLog(["grid tap", "sensor 06 flagged"], ["2024-03-15 13:50:00", "2024-03-15 13:58:30"]) +
  formatLog([], []);
console.log(out.trimEnd());`,
      expectedOutput: CH10_2_LOG_OUTPUT,
      requiredCode: ["times[", "Math.floor("],
      quickCheck: {
        prompt: "stuck on the log? tap the question that's in your head.",
        items: [
          { question: "how do i walk two lists together?", answer: "`events.forEach((event, i) => { … })` and read `times[i]` — the same position in both lists belongs to the same event." },
          { question: "how do i get whole minutes?", answer: "`(t.getTime() - start.getTime()) / 60_000` can be `8.5`. `Math.floor` drops the half: `8`. round would say 9 — a minute that hasn't happened." },
          { question: "how do i build the text?", answer: "`let out = \"\";` then ``out += `[+${mins}m] ${event}\\n`;`` each time round." },
          { question: "what about an empty log?", answer: "`if (events.length === 0) return \"\";` first — there's no start time to measure from." },
        ],
      } satisfies QuickCheck,
      hints: [
        { level: 1, text: "parse `times[0]` once — that's the start. every event measures from it, not from the event before.", energyCost: 5 },
        { level: 2, text: "`const mins = Math.floor((parseGhostTime(times[i]).getTime() - start.getTime()) / 60_000);`", energyCost: 8 },
        { level: 3, text: "``if (events.length === 0) return \"\";`` then a loop adding ``[+${mins}m] ${event}\\n`` to a string you return.", energyCost: 12 },
      ],
    },
  },
};

// ══════════════════════════════════════════════════════
//  Chapter 11 · CONTACT RETRIEVAL
// ══════════════════════════════════════════════════════

/** The uplink's HTTP client: the shape of the fetch built into browsers and Node, on a simulated wire. */
const relayModule = (manifest: string): CompileModule => ({
  module: "terminal",
  files: [
    {
      path: "relay.js",
      content: `// relay.js — the uplink's HTTP client. Same shape as the fetch built into
// browsers and Node: fetch(url) resolves to a Response once the relay answers.
// The wire here is simulated; the rules are the real ones.

const ROUTES = {
  "relay.dead-drop": { status: 200, statusText: "OK", body: ${JSON.stringify(manifest)} },
  "relay.offline": { status: 503, statusText: "Service Unavailable", body: "" },
};

class Response {
  #body;

  constructor(status, statusText, body) {
    this.status = status;
    this.statusText = statusText;
    this.ok = status >= 200 && status < 300;
    this.bodyUsed = false;
    this.#body = body;
  }

  // The body arrives once. Read it as text() or json(), not both.
  async text() {
    if (this.bodyUsed) throw new TypeError("Body is unusable: Body has already been read");
    this.bodyUsed = true;
    return this.#body;
  }

  async json() {
    return JSON.parse(await this.text());
  }
}

// fetch resolves for ANY answer the server gives — 200 or 503 alike.
// It only rejects when nothing answers at all.
export async function fetch(url) {
  await new Promise((resolve) => setTimeout(resolve, 40)); // the round trip
  const route = ROUTES[new URL(url).host];
  if (!route) throw new TypeError("fetch failed");
  return new Response(route.status, route.statusText, route.body);
}
`,
    },
  ],
});

const LOCATION_FRAME = `{"type":"backup","address":"Unit 6, Rell Foundry, District 7","route":"via Corvin Yard"}`;

const MANIFEST_FRAME = `{
  "contact": {
    "name": "FERRYMAN",
    "locations": [
      { "type": "primary", "address": "14 Kanal Street, Pier 9" },
      { "type": "backup", "address": "Unit 6, Rell Foundry, District 7" }
    ]
  },
  "verified": true,
  "relay": "dead-drop 7"
}`;

const FETCH_QUICKCHECK_IMPORT = {
  question: "where does fetch come from?",
  answer: "`import { fetch } from \"./relay.js\";` at the top. it's shaped exactly like the fetch built into browsers — the relay just runs the wire for us.",
};

export const JS_CHAPTER_11: ChallengeRealization = {
  concepts: ["JSON.parse", "fetch", "Response Status", "Validation"],
  steps: {
    "chapter-11:scaffold": helloScaffold("The safe house's frames come next."),
    "chapter-11:location": {
      brief:
        "Write `parseLocation(text)`: `JSON.parse(text)` turns the frame into an object — with EVERY field the sender put in it. Return a new object with only the two you trust: `{ type: data.type, address: data.address }`.\n\nA corrupt frame makes JSON.parse throw a `SyntaxError` — let it.\n\nbackup -> Unit 6, Rell Foundry, District 7\ncorrupt frame rejected",
      expectedBehavior: CH11_LOCATION_OUTPUT,
      testHarness: `const loc = parseLocation(${JSON.stringify(LOCATION_FRAME)});
const extra = Object.keys(loc).filter((k) => k !== "type" && k !== "address");
if (extra.length > 0) console.log("untrusted field kept:", extra.join(", "));
console.log(loc.type, "->", loc.address);
try {
  parseLocation('{"type":');
  console.log("corrupt frame accepted");
} catch {
  console.log("corrupt frame rejected");
}`,
      expectedOutput: CH11_LOCATION_OUTPUT,
      requiredCode: ["JSON.parse(", ".address"],
      quickCheck: {
        prompt: "stuck on the decode? tap the question that's in your head.",
        items: [
          { question: "what does JSON.parse give me?", answer: "plain objects, arrays, strings, numbers — whatever the text describes. `JSON.parse('{\"type\":\"backup\"}').type` is `\"backup\"`." },
          { question: "why not return the parsed object?", answer: "it holds everything the sender chose to put in it. this frame carries a `route` nobody asked for. pick the fields you trust and leave the rest behind." },
          { question: "what happens with a broken frame?", answer: "JSON.parse throws a SyntaxError. you don't need a try/catch — let it fly and the terminal catches it." },
          { question: "what's the arrow in the output?", answer: "the terminal prints `loc.type`, `\"->\"` and `loc.address` with spaces between. you only return the object." },
        ],
      } satisfies QuickCheck,
      hints: [
        { level: 1, text: "`const data = JSON.parse(text);` — the frame as an object.", energyCost: 5 },
        { level: 2, text: "return a fresh object with the two fields: `{ type: data.type, address: data.address }`.", energyCost: 8 },
        { level: 3, text: "`function parseLocation(text) { const data = JSON.parse(text); return { type: data.type, address: data.address }; }`", energyCost: 12 },
      ],
    },
    "chapter-11:manifest": {
      brief:
        "Write `parseManifest(text)` — one `JSON.parse`, then build the shape you trust: `{ contact: { name, locations }, verified }`, where every location keeps only `type` and `address` (`data.contact.locations.map(...)`). Anything else in the frame stays behind.\n\ncontact: FERRYMAN\nverified: true\nprimary -> 14 Kanal Street, Pier 9\nbackup -> Unit 6, Rell Foundry, District 7",
      expectedBehavior: CH11_MANIFEST_OUTPUT,
      testHarness: `const m = parseManifest(\`${MANIFEST_FRAME}\`);
const extra = Object.keys(m).filter((k) => k !== "contact" && k !== "verified");
if (extra.length > 0) console.log("untrusted field kept:", extra.join(", "));
console.log("contact:", m.contact.name);
console.log("verified:", m.verified);
for (const loc of m.contact.locations) {
  console.log(loc.type, "->", loc.address);
}`,
      expectedOutput: CH11_MANIFEST_OUTPUT,
      requiredCode: ["JSON.parse(", ".locations"],
      quickCheck: {
        prompt: "stuck on the nesting? tap the question that's in your head.",
        items: [
          { question: "how does json inside json come out?", answer: "objects inside objects. `data.contact.name` reads the name inside contact; `data.contact.locations` is an array of objects." },
          { question: "how do i keep only type and address for every location?", answer: "`data.contact.locations.map((l) => ({ type: l.type, address: l.address }))` — one new object per location. the round brackets around `{ }` make the arrow return an object." },
          { question: "do i need a loop to parse the locations?", answer: "no. one JSON.parse reads the whole tree, arrays and all. the map only picks fields." },
          { question: "why does `verified` print true and not \"true\"?", answer: "json has real booleans. `\"verified\": true` comes out as the value `true`, not a string." },
        ],
      } satisfies QuickCheck,
      hints: [
        { level: 1, text: "`const data = JSON.parse(text);` — then build the object you return, level by level, the way the json nests.", energyCost: 5 },
        { level: 2, text: "`locations: data.contact.locations.map((l) => ({ type: l.type, address: l.address }))`", energyCost: 8 },
        { level: 3, text: "`return { contact: { name: data.contact.name, locations: … }, verified: data.verified };`", energyCost: 12 },
      ],
    },
    "chapter-11:fetch": {
      brief:
        "Import `fetch` from `./relay.js` and write `async function fetchManifest(url)`: `const res = await fetch(url);` — then check it. A relay that answers 503 still resolves; only `res.ok` tells you it worked. If it's not ok, ``throw new Error(`relay returned ${res.status}`)``. Otherwise `parseManifest(await res.text())`.\n\ncontact: FERRYMAN\nlocations: 2\ndead relay rejected",
      expectedBehavior: CH11_FETCH_OUTPUT,
      testHarness: `let m = null;
try {
  m = await fetchManifest("http://relay.dead-drop/ferryman");
} catch (e) {
  console.log("fetch error:", e.message);
}
if (m) {
  console.log("contact:", m.contact.name);
  console.log("locations:", m.contact.locations.length);
  try {
    await fetchManifest("http://relay.offline/ferryman");
  } catch {
    console.log("dead relay rejected");
  }
}`,
      expectedOutput: CH11_FETCH_OUTPUT,
      requiredCode: ["fetch(", ".ok", "throw"],
      compileModule: relayModule(MANIFEST_CLEAN),
      quickCheck: {
        prompt: "stuck on the fetch? tap the question that's in your head.",
        items: [
          FETCH_QUICKCHECK_IMPORT,
          { question: "a 503 came back and nothing threw?", answer: "right — fetch only rejects when nobody answers at all. a server that says 503 answered. check `res.ok` (true for 200–299) yourself." },
          { question: "how do i get the body out?", answer: "`await res.text()` — reading the body takes time too, so it's a promise. then it's step 2's job: `parseManifest(...)`." },
          { question: "why not `res.json()`?", answer: "you could — it parses for you. but parseManifest picks the fields you trust, so hand it the text." },
        ],
      } satisfies QuickCheck,
      hints: [
        { level: 1, text: "`import { fetch } from \"./relay.js\";` at the top. `const res = await fetch(url);` inside an async function.", energyCost: 8 },
        { level: 2, text: "a 503 is NOT an error to fetch. ``if (!res.ok) throw new Error(`relay returned ${res.status}`);``", energyCost: 12 },
        { level: 3, text: "then `return parseManifest(await res.text());`.", energyCost: 20 },
      ],
    },
    "chapter-11:validate": {
      brief:
        "Write `validateLocation(loc, safeDistricts)`: if the address includes any safe district (`loc.address.includes(d)`), return — it's clean. Otherwise throw:\n\n``throw new Error(`address \"${loc.address}\" is outside safe districts - possible tamper`);``\n\nThe terminal fetches the live manifest and checks every location:\n\nprimary REJECT: address \"Warehouse 2, Corvin Yard, District 4\" is outside safe districts - possible tamper\nbackup CLEAR: Unit 6, Rell Foundry, District 7\npier CLEAR: 14 Kanal Street, Pier 9",
      expectedBehavior: CH11_VALIDATE_OUTPUT,
      testHarness: `let m = null;
try {
  m = await fetchManifest("http://relay.dead-drop/ferryman");
} catch (e) {
  console.log("fetch error:", e.message);
}
if (m) {
  const safe = ["District 7", "Pier 9"];
  for (const loc of m.contact.locations) {
    try {
      validateLocation(loc, safe);
      console.log(loc.type, "CLEAR:", loc.address);
    } catch (e) {
      console.log(loc.type, "REJECT:", e.message);
    }
  }
  const pier = { type: "pier", address: "14 Kanal Street, Pier 9" };
  try {
    validateLocation(pier, safe);
    console.log(pier.type, "CLEAR:", pier.address);
  } catch {}
}`,
      expectedOutput: CH11_VALIDATE_OUTPUT,
      requiredCode: [".includes("],
      compileModule: relayModule(MANIFEST_TAMPERED),
      quickCheck: {
        prompt: "stuck on the check? tap the question that's in your head.",
        items: [
          { question: "how do i check one address against a list?", answer: "`safeDistricts.some((d) => loc.address.includes(d))` is true if any district appears in the address." },
          { question: "what if none match?", answer: "that's the tamper. throw the error — the terminal catches it and prints its message." },
          { question: "why throw instead of returning false?", answer: "a false is easy to ignore. a thrown error stops whoever called you until they deal with it — and it carries the reason." },
          { question: "how do the quotes get into the message?", answer: "inside a template literal a plain `\"` is just a character: ``address \"${loc.address}\" is outside…``." },
        ],
      } satisfies QuickCheck,
      hints: [
        { level: 1, text: "`if (safeDistricts.some((d) => loc.address.includes(d))) return;` — clean, nothing to say.", energyCost: 8 },
        { level: 2, text: "no match after that = tampered. build the error with a template literal so the address goes in quotes.", energyCost: 12 },
        { level: 3, text: "``throw new Error(`address \"${loc.address}\" is outside safe districts - possible tamper`);``", energyCost: 20 },
      ],
    },
  },
};

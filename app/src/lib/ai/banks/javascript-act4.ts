// ── Maya's answer banks · JavaScript · Act IV ──
// Ch 10 SENSOR SWEEP, Ch 10.2 COUNTDOWN CLOCK, Ch 11 CONTACT RETRIEVAL.
// Every step grades by expectedOutput on the sandbox's virtual clock, so
// outputPatterns carry the near misses (they run before the generic diff —
// keep them narrow). codePatterns are only the offline fallback; JS never goes
// offline, so they stay short. Spread into JAVASCRIPT_BANKS in javascript.ts —
// this file must not import from there (circular).

import type { StepBank } from "./types";

// ── Helpers (local copies — javascript.ts imports this file) ──

/** Code with comments removed (strings kept). */
function stripComments(code: string): string {
  return code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
}

/** Non-empty, trimmed output lines. */
function lines(output: string): string[] {
  return output
    .trim()
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}

const has = (code: string, re: RegExp) => re.test(stripComments(code));
const hasLog = (code: string) => has(code, /\bconsole\s*\.\s*log\s*\(/);
const hasCapitalConsole = (code: string) => has(code, /\bConsole\s*\./);
const hasForeignPrint = (code: string) => has(code, /(^|[^.\w])print\s*\(/) && !hasLog(code);

/** An Act IV scaffold: same one-liner, new terminal. */
function act4Scaffold(intro: string, done: string, next: { keywords: string[]; response: string }, deflection: string): StepBank {
  const correct = `${done}\n\n||COMPLETE||`;
  return {
    intro,
    conceptFAQ: [
      {
        keywords: ["import", "library", "require", "package", "install"],
        response: "nothing to import yet. the file is the program.",
      },
      {
        keywords: ["main", "setup", "set up", "skeleton", "scaffold", "structure"],
        response: "no setup. one line and it runs.",
      },
      {
        keywords: ["print", "console", "output"],
        response: "`console.log(\"Hello World\");` — the same one-liner as every terminal so far.",
      },
      next,
      {
        keywords: ["kira", "reeves", "vasik", "ghost", "who"],
        response: "later. wake the terminal first — every minute out here is a minute the grid gets to look at us.",
      },
      {
        keywords: ["what do i do", "what should i do", "what now", "where do i start"],
        response: "print `Hello World`. one line of `console.log`.",
      },
    ],
    codePatterns: [
      { match: hasCapitalConsole, response: "lowercase — `console.log`." },
      { match: hasForeignPrint, response: "`print` isn't javascript. use `console.log(...)`." },
      { match: (code) => hasLog(code) && /["'`]Hello World["'`]/.test(code), response: correct },
      { match: (code) => !hasLog(code), response: "nothing came through. javascript prints with `console.log(...)`." },
    ],
    outputPatterns: [
      {
        match: (output) => output.trim() !== "Hello World" && output.trim().toLowerCase() === "hello world",
        response: "capitals — `Hello World`, capital H, capital W.",
      },
      {
        match: (output) => output.includes("Hello World") && lines(output).length > 1,
        response: "just the one line. `Hello World` and nothing else.",
      },
    ],
    correctResponse: correct,
    genericWrong: [
      "the terminal didn't stir. one line: `console.log(\"Hello World\");`",
      "not quite. `console.log`, text in quotes, inside the brackets.",
    ],
    rushDialogue: [],
    stuckResponses: [
      "```\nconsole.log(\"Hello World\");\n```",
      "same one-liner as every terminal so far. `console.log` with `\"Hello World\"` inside.",
    ],
    deflections: [deflection],
  };
}

// ══════════════════════════════════════════════════════
//  Chapter 10 · SENSOR SWEEP
// ══════════════════════════════════════════════════════

const ch10ScaffoldBank = act4Scaffold(
  "the sensor grid sees the whole exit corridor. i want to see what it sees. tap the feed: print `Hello World`.",
  "sensor tap's live. ten feeds, one mirror log. now we make sure that log can't lie to us.",
  {
    keywords: ["sensor", "grid", "log", "mirror", "lock", "class"],
    response: "the sensor log comes next — a class with a lock on it. right now just wake the tap.",
  },
  "tap the feed first. `Hello World`.",
);

const LOCK_CORRECT =
  "three records, three entries. they arrived together and went through the door one at a time. nobody's page got overwritten.\n\n||COMPLETE||";

const queueChain = (code: string) => has(code, /this\s*\.\s*queue\s*\.\s*then\s*\(/) && has(code, /this\s*\.\s*queue\s*=/);

const ch10LockBank: StepBank = {
  intro:
    "ten sensors will write into one mirror log at the same moment. if two writes collide, an entry vanishes and i walk into a corridor i think is empty. so the log gets a door that lets one writer in at a time.\n\nwrite `const wire = () => new Promise((resolve) => setTimeout(resolve, 0));` and a `class SensorLog` with `entries = [];` and `queue = Promise.resolve();`. `record(entry)` reads the page, waits on the wire, writes the page back — chained onto `this.queue` so each write waits for the last. `count()` returns how many entries there are.",

  conceptFAQ: [
    {
      keywords: ["class", "blueprint", "new sensorlog", "what is a class"],
      response:
        "a class is a blueprint. `class SensorLog { … }` describes a log; `new SensorLog()` builds one. the fields at the top — `entries = [];` — are what every new log starts with. the methods below are what it can do.",
    },
    {
      keywords: ["this", "this.entries", "self"],
      response:
        "inside a method, `this` is the object the method was called on. `log.record(x)` runs record with `this` = log, so `this.entries` is that log's entries and nobody else's.",
    },
    {
      keywords: ["method", "function inside", "record(", "count("],
      response:
        "a method is a function that lives in the class: just the name, brackets and a body — `count() { return this.entries.length; }`. no `function` keyword inside a class.",
    },
    {
      keywords: ["one thread", "single thread", "how can", "race", "lost", "collide"],
      response:
        "javascript runs one thing at a time, so two lines with no `await` between them can't be interrupted. but `await wire()` pauses the write in the middle. while it's paused, the other records run, read the same old page, and each write wipes the one before.",
    },
    {
      keywords: ["queue", "then", "chain", "lock", "door", "one at a time"],
      response:
        "`this.queue.then(fn)` runs fn only after everything already in the queue is done. store the promise it gives you back as the new queue, and the next record lines up behind this one. that's the lock — a line at a door.",
    },
    {
      keywords: ["wire", "why await", "round trip", "settimeout"],
      response:
        "the mirror sits across the sensor bus, so every write is a round trip. `wire()` is that trip — chapter 9's sleep with zero ms. it's what makes the write pause halfway, which is exactly where a collision can happen.",
    },
    {
      keywords: ["return write", "why return", "promise.all", "await record"],
      response: "return `write` so the caller can wait for it. the terminal sends three records and waits for all three with `Promise.all` before it counts.",
    },
    {
      keywords: ["what do i do", "what should i do", "what now", "where do i start"],
      response:
        "`const wire = …` first. then `class SensorLog { entries = []; queue = Promise.resolve(); record(entry) { … } count() { … } }`. inside record: `const write = this.queue.then(async () => { …read, await wire(), write… }); this.queue = write; return write;`.",
    },
  ],

  outputPatterns: [
    {
      match: (output) => output.includes("entries: 1"),
      response:
        "one entry. all three records read the empty page before any of them wrote, and the last write won. the read, the `await wire()` and the write all have to sit inside `this.queue.then(async () => { … })`, and `this.queue = write;` after it.",
    },
    {
      match: (output) => output.includes("entries: 0"),
      response:
        "zero — the terminal counted before a single write landed. record has to `return write;` so `Promise.all` has something to wait on.",
    },
    {
      match: (output) => output.includes("entries: undefined"),
      response: "`count()` came back empty. it needs `return this.entries.length;`.",
    },
  ],

  codePatterns: [
    { match: (code) => !has(code, /\bclass\s+SensorLog\b/), response: "i need a `class SensorLog` — capital S, capital L." },
    { match: (code) => !has(code, /\bwire\s*\(\s*\)/), response: "the write crosses the wire — `await wire();` between the read and the write." },
    {
      match: (code) => !queueChain(code),
      response: "no queue yet. chain the write: `const write = this.queue.then(async () => { … }); this.queue = write; return write;`.",
    },
    { match: (code) => queueChain(code), response: LOCK_CORRECT },
  ],

  correctResponse: LOCK_CORRECT,

  genericWrong: [
    "not matching. three records at once have to come out as three entries — every write chained onto the queue.",
    "the terminal fires all three records together. if any of them read the page before another wrote it, an entry goes missing.",
  ],

  rushDialogue: [],

  stuckResponses: [
    "```\nconst wire = () => new Promise((resolve) => setTimeout(resolve, 0));\n\nclass SensorLog {\n  entries = [];\n  queue = Promise.resolve();\n\n  record(entry) {\n    const write = this.queue.then(async () => {\n      const page = this.entries;\n      await wire();\n      this.entries = [...page, entry];\n    });\n    this.queue = write;\n    return write;\n  }\n\n  count() {\n    return this.entries.length;\n  }\n}\n```",
    "the shape: two fields, a record that chains its write onto the queue and stores the chain, and a count that returns the length.",
  ],

  deflections: ["lock the log first. then we talk."],
};

const SWEEP_CORRECT =
  "ten sensors, ten entries. they all wrote at once and the queue let them through one by one. the mirror holds.\n\n||COMPLETE||";

const ch10SweepBank: StepBank = {
  intro:
    "all ten sensors report at the same moment. not one report can go missing, or i walk into a corridor i think is empty.\n\nwrite `async function sweep(log, sensors)`: start one `log.record(...)` per sensor — `sensor 01: clear`, `sensor 02: clear`… — without waiting in between, then `await Promise.all(...)` on all of them before you return.",

  conceptFAQ: [
    {
      keywords: ["chapter 8", "same as", "fan out", "fan-out"],
      response:
        "same fan-out as the breakers. the difference is what they touch: in chapter 8 every job built its own answer. here all ten write into one log, which is why record has the queue.",
    },
    {
      keywords: ["two digits", "01", "pad", "padstart", "zero"],
      response: "`String(id).padStart(2, \"0\")` — 1 becomes `01`, 10 stays `10`.",
    },
    {
      keywords: ["promise.all", "wait", "done", "finished"],
      response: "collect what record hands back — `jobs.push(log.record(...))` — and `await Promise.all(jobs);` after the loop. that's your wait-for-everyone.",
    },
    {
      keywords: ["await in the loop", "await inside", "one at a time", "sequential"],
      response:
        "an `await` inside the loop sends one sensor, waits, sends the next. it'd still count ten, but that's not ten sensors at once. start them all, then wait once.",
    },
    {
      keywords: ["without the queue", "no lock", "what goes wrong"],
      response: "without the queue all ten read the empty page, all ten wait on the wire, and each write wipes the last. one entry survives. nothing crashes — the reports just vanish.",
    },
    {
      keywords: ["what do i do", "what should i do", "what now", "where do i start"],
      response: "`const jobs = [];`, a loop from 1 to `sensors` pushing `log.record(...)`, then `await Promise.all(jobs);`.",
    },
  ],

  outputPatterns: [
    {
      match: (output) => output.includes("entries: 0"),
      response: "zero — sweep returned before any write landed. `await Promise.all(jobs);` at the end, and make sure each `log.record(...)` actually goes into `jobs`.",
    },
    {
      match: (output) => /entries: [1-9]$/m.test(output),
      response: "writes went missing. the queue in `record` is what keeps them apart — check that every record chains onto `this.queue` and stores the chain back.",
    },
  ],

  codePatterns: [
    { match: (code) => !has(code, /\bfunction\s+sweep\s*\(|\bsweep\s*=/), response: "i need a function named `sweep`." },
    { match: (code) => !has(code, /\bPromise\s*\.\s*all\s*\(/), response: "wait for every write with `await Promise.all(jobs);`." },
    { match: (code) => has(code, /\bPromise\s*\.\s*all\s*\(/) && has(code, /\.record\s*\(/), response: SWEEP_CORRECT },
  ],

  correctResponse: SWEEP_CORRECT,

  genericWrong: [
    "not matching. ten records, all started, all waited for — `entries: 10`.",
    "the terminal counts after sweep returns. every write has to have landed by then.",
  ],

  rushDialogue: [
    "sweep team's on the grid. start them all, wait once.",
    "they're moving. ten records, one `Promise.all`.",
  ],

  stuckResponses: [
    "```\nasync function sweep(log, sensors) {\n  const jobs = [];\n  for (let id = 1; id <= sensors; id++) {\n    jobs.push(log.record(`sensor ${String(id).padStart(2, \"0\")}: clear`));\n  }\n  await Promise.all(jobs);\n}\n```",
    "start every record without awaiting it, keep the promises, wait for them together at the end.",
  ],

  deflections: ["the sweep team's moving. ten sensors first."],
};

const SNAPSHOT_CORRECT =
  "ten lines, in order, and the scribble on the first copy never reached the log. reeves gets a frozen picture. nobody gets the live wire.\n\n||COMPLETE||";

const ch10SnapshotBank: StepBank = {
  intro:
    "reeves needs to read the mirror while the sensors are still writing. she gets a frozen, ordered copy — never the live log.\n\nadd a method `snapshot()` to SensorLog that returns `[...this.entries].sort()`. a new array, sorted. the terminal will scribble on the first copy and then ask for another — the log must not notice.",

  conceptFAQ: [
    {
      keywords: ["spread", "...", "copy", "new array"],
      response: "`[...this.entries]` spreads every entry into a brand new array. same strings, different array. whoever holds it can scribble all they like — the log never sees it.",
    },
    {
      keywords: ["sort", "order", "in place", "alphabetical"],
      response:
        "`.sort()` puts strings in order — and it sorts the array you call it on, in place. on the copy that's fine, it's yours. on `this.entries` it would rearrange everyone's log as a side effect.",
    },
    {
      keywords: ["this.entries", "return entries", "why not", "live"],
      response:
        "returning `this.entries` hands out the live array. the terminal writes `sensor 00: TAMPERED` into what you give it — if that's the log itself, the next snapshot shows the tamper. kira's bug from her encoder, pointed the other way.",
    },
    {
      keywords: ["why sort", "out of order", "scrambled"],
      response: "sensors report in the order they finish, not the order they're numbered. the terminal sends them scrambled. sorted, the mirror reads the same every time.",
    },
    {
      keywords: ["queue", "lock", "need the queue", "await"],
      response: "snapshot never awaits, so nothing can run in the middle of it. the queue is only for code that pauses halfway. no pause, no door needed.",
    },
    {
      keywords: ["what do i do", "what should i do", "what now", "where do i start"],
      response: "inside the class, next to count: `snapshot() { return [...this.entries].sort(); }`.",
    },
  ],

  outputPatterns: [
    {
      match: (output) => output.includes("TAMPERED"),
      response:
        "the tamper reached the log. snapshot handed out `this.entries` itself — even `this.entries.sort()` returns the same array. copy first: `[...this.entries].sort()`.",
    },
    {
      match: (output) => output.includes("sensor 06: clear") && lines(output)[1] === "sensor 06: clear",
      response: "the lines came out in arrival order. sort the copy — `[...this.entries].sort()`.",
    },
    {
      match: (output) => output.includes("entries: 10") && !output.includes("sensor "),
      response: "no sensor lines. snapshot has to `return` the sorted copy so the terminal can print it.",
    },
  ],

  codePatterns: [
    { match: (code) => !has(code, /\bsnapshot\s*\(\s*\)\s*\{/), response: "i need a method `snapshot()` inside SensorLog." },
    { match: (code) => !has(code, /\.\s*sort\s*\(/), response: "sort the copy: `[...this.entries].sort()`." },
    { match: (code) => has(code, /\[\s*\.\.\.\s*this\s*\.\s*entries\s*\]\s*\.\s*sort\s*\(/), response: SNAPSHOT_CORRECT },
  ],

  correctResponse: SNAPSHOT_CORRECT,

  genericWrong: [
    "not matching. a sorted copy — ten lines, 01 through 10 — and the log untouched by the scribble.",
    "the terminal changes the first copy you give it, then asks again. the second copy has to be clean.",
  ],

  rushDialogue: [],

  stuckResponses: [
    "```\nsnapshot() {\n  return [...this.entries].sort();\n}\n```",
    "copy with the spread, sort the copy, return it. three moves, one line.",
  ],

  deflections: ["mirror first. then the timestamps."],
};

const PULSE_CORRECT =
  "ten thousand, then seventy-five hundred. every pulse counted, no lock, nobody waiting. one number gets an atomic. a log gets a queue. that's the rule.\n\n||COMPLETE||";

const ch10PulseBank: StepBank = {
  intro:
    "every sensor fires a thousand pulses. the grid image is only trusted if not one goes missing from the count.\n\nwrite `async function pulse(total, sensors, readings)`. `total` is an `Int32Array(1)` — one shared number. start one job per sensor: `await wire();` for its burst, then add `readings` pulses one at a time with `Atomics.add(total, 0, 1)`. wait for every job before you return.",

  conceptFAQ: [
    {
      keywords: ["int32array", "typed array", "what is total"],
      response: "a fixed row of whole numbers. `new Int32Array(1)` is one slot holding 0. it's the kind of memory javascript can hand to other threads — workers — which is why atomics work on it.",
    },
    {
      keywords: ["atomics", "atomics.add", "atomic"],
      response: "`Atomics.add(total, 0, 1)` adds 1 to slot 0 as a single step — the read, the add and the write happen together, nothing in between. `Atomics.load(total, 0)` reads it back the same way.",
    },
    {
      keywords: ["total[0]++", "++", "plain", "isn't it safe", "one thread"],
      response:
        "honestly: on one thread with no `await` in the middle, `total[0]++` can't be interrupted either. but hand that array to a worker and two threads can both read 41 and both write 42. Atomics is right in both worlds, so it's the habit.",
    },
    {
      keywords: ["queue", "lock", "why not the queue"],
      response: "you could guard one number with the queue. it'd be correct and slow. the rule: one number, atomic. anything with more than one moving part, a lock.",
    },
    {
      keywords: ["start now", "iife", "call straight away", "(async"],
      response: "`(async () => { … })()` builds an async arrow and calls it on the spot, so the job starts now and you get its promise. push that into `jobs`.",
    },
    {
      keywords: ["what do i do", "what should i do", "what now", "where do i start"],
      response: "a loop over sensors pushing `(async () => { await wire(); for (…) Atomics.add(total, 0, 1); })()` into `jobs`, then `await Promise.all(jobs);`.",
    },
  ],

  outputPatterns: [
    {
      match: (output) => output.includes("readings: 0"),
      response: "zero — the terminal read the count before any burst landed. `await Promise.all(jobs);` before pulse returns.",
    },
    {
      match: (output) => output.includes("readings: 10000") && !output.includes("readings: 7500"),
      response: "the first count's right but the recount isn't. use `sensors` and `readings` — the terminal tries 3 sensors at 2500 the second time.",
    },
    {
      match: (output) => /readings: (10|3)\b/.test(output),
      response: "you counted sensors, not pulses. each sensor adds `readings` pulses — an inner loop.",
    },
  ],

  codePatterns: [
    { match: (code) => !has(code, /\bAtomics\s*\.\s*add\s*\(/), response: "count with `Atomics.add(total, 0, 1)`." },
    { match: (code) => !has(code, /\bPromise\s*\.\s*all\s*\(/), response: "wait for every sensor: `await Promise.all(jobs);`." },
    { match: (code) => has(code, /\bAtomics\s*\.\s*add\s*\(/) && has(code, /\bPromise\s*\.\s*all\s*\(/), response: PULSE_CORRECT },
  ],

  correctResponse: PULSE_CORRECT,

  genericWrong: [
    "not matching. ten sensors times a thousand pulses is ten thousand. three times twenty-five hundred is seventy-five hundred.",
    "the count has to come from the pulses you added, not from a number you know the terminal wants.",
  ],

  rushDialogue: [
    "recalibration sweep incoming. one atomic add per pulse.",
    "hurry. the grid image tears if the count's short.",
  ],

  stuckResponses: [
    "```\nasync function pulse(total, sensors, readings) {\n  const jobs = [];\n  for (let s = 0; s < sensors; s++) {\n    jobs.push(\n      (async () => {\n        await wire();\n        for (let r = 0; r < readings; r++) {\n          Atomics.add(total, 0, 1);\n        }\n      })(),\n    );\n  }\n  await Promise.all(jobs);\n}\n```",
    "sweep's fan-out, with an inner loop: every sensor waits on the wire, then adds its pulses one atomic step at a time.",
  ],

  deflections: ["count the pulses first. the grid won't wait."],
};

// ══════════════════════════════════════════════════════
//  Chapter 10.2 · COUNTDOWN CLOCK
// ══════════════════════════════════════════════════════

const ch10_2ScaffoldBank = act4Scaffold(
  "ghost's countdown started when i left the cell, and i don't trust its seconds anymore. wake the hub's clock terminal: print `Hello World`.",
  "hub clock's up. it shows ghost's time. from here on we do the math ourselves.",
  {
    keywords: ["time", "date", "clock", "stamp", "countdown"],
    response: "ghost's timestamps come next — we read them as real dates. right now just wake the terminal.",
  },
  "wake the hub first. `Hello World`.",
);

const PARSE_CORRECT =
  "two thirty in the morning, ten past three in the afternoon, and the garbage stamp thrown out. now i can do arithmetic on ghost's clock instead of trusting its display.\n\n||COMPLETE||";

const ch10_2ParseBank: StepBank = {
  intro:
    "the hub logs every event as a raw timestamp. i have to read them as real times before i can trust any of them.\n\nwrite `parseGhostTime(s)` that turns `2024-03-15 02:30:00` into a `Date`. ghost writes utc, so build the standard form — `new Date(s.replace(\" \", \"T\") + \"Z\")`. a bad stamp doesn't throw on its own: check `isNaN(d)` and `throw new Error(...)` yourself.",

  conceptFAQ: [
    {
      keywords: ["date", "what is a date", "new date"],
      response: "a Date is one moment in time, stored as milliseconds since 1970 in utc. `new Date(text)` reads text into one. how it's displayed is a separate question.",
    },
    {
      keywords: ["t", "z", "utc", "timezone", "time zone", "local"],
      response:
        "`2024-03-15T02:30:00Z` is the one shape every javascript engine has to read the same way. the T joins date and time. the Z means utc. leave the Z off and the stamp is read as the local time of whatever machine runs it — my clock, your clock, ghost's clock, all different.",
    },
    {
      keywords: ["invalid", "nan", "isnan", "garbage", "bad stamp"],
      response:
        "`new Date(\"15/03/2024T02:30Z\")` doesn't throw. it gives you an Invalid Date — a Date whose time is NaN. `isNaN(d)` is true for it. you have to look.",
    },
    {
      keywords: ["throw", "error", "reject", "new error"],
      response: "`throw new Error(\"bad stamp: \" + s);` stops the function on the spot and hands the problem to whoever called you. the terminal catches it and prints `bad stamp rejected`.",
    },
    {
      keywords: ["replace", "space"],
      response: "`s.replace(\" \", \"T\")` swaps the first space for a T and hands back a new string. the original stays as it was.",
    },
    {
      keywords: ["format", "mar 15", "2:30 am", "print", "display"],
      response: "the terminal prints the times itself, in utc. you only return the Date.",
    },
    {
      keywords: ["what do i do", "what should i do", "what now", "where do i start"],
      response: "`const d = new Date(s.replace(\" \", \"T\") + \"Z\");`, then `if (isNaN(d)) throw new Error(...)`, then `return d;`.",
    },
  ],

  outputPatterns: [
    {
      match: (output) => output.includes("Mar 15, 3:10 PM") && !output.includes("bad stamp rejected"),
      response: "the good stamps read fine, but the bad one slipped through. an Invalid Date doesn't throw by itself — `if (isNaN(d)) throw new Error(...)`.",
    },
    {
      match: (output) => /^Mar 1[45], /.test(output.trim()) && !output.includes("Mar 15, 2:30 AM"),
      response:
        "the hours are shifted. the stamp was read as local time — this machine's clock, not ghost's. put the Z on the end: `s.replace(\" \", \"T\") + \"Z\"`.",
    },
  ],

  codePatterns: [
    { match: (code) => !has(code, /\bfunction\s+parseGhostTime\s*\(|\bparseGhostTime\s*=/), response: "i need a function named `parseGhostTime`." },
    { match: (code) => !has(code, /\bisNaN\s*\(/), response: "check the date before you return it: `if (isNaN(d)) throw new Error(...)`." },
    { match: (code) => !/["'`]Z["'`]|Z`/.test(code), response: "ghost writes utc — end the stamp with `Z` or it's read as local time." },
    { match: (code) => has(code, /\bnew\s+Date\s*\(/) && has(code, /\bthrow\b/), response: PARSE_CORRECT },
  ],

  correctResponse: PARSE_CORRECT,

  genericWrong: [
    "not matching. two good stamps as utc times, and the bad one thrown out.",
    "read the stamp as utc, check it's a real date, throw if it isn't.",
  ],

  rushDialogue: [],

  stuckResponses: [
    "```\nfunction parseGhostTime(s) {\n  const d = new Date(s.replace(\" \", \"T\") + \"Z\");\n  if (isNaN(d)) {\n    throw new Error(`bad stamp: ${s}`);\n  }\n  return d;\n}\n```",
    "make the stamp standard, add the Z, build the Date, check it, throw if it's NaN.",
  ],

  deflections: ["parse the stamps first. then we argue about whose clock is right."],
};

const DEADLINE_CORRECT =
  "two thirty this afternoon. five and a half hours from nine. two minutes before the doors seal, then expired. the arithmetic is mine now, not the display's.\n\n||COMPLETE||";

const ch10_2DeadlineBank: StepBank = {
  intro:
    "twelve hours from the breach, the doors seal for good. i need the exact moment, and how long i have left at any point.\n\ntwo functions. `deadline(breach, hours)` returns a NEW Date, that many hours later — `new Date(breach.getTime() + hours * 3_600_000)`. `timeRemaining(now, dead)` takes the gap in milliseconds; zero or less is `EXPIRED`, otherwise ``${h}h${mm}m remaining`` with whole minutes from `Math.floor` and the minutes always two digits.",

  conceptFAQ: [
    {
      keywords: ["gettime", "milliseconds", "ms", "number"],
      response: "`d.getTime()` is the Date as a plain number — milliseconds since 1970. arithmetic on time is arithmetic on that number.",
    },
    {
      keywords: ["3_600_000", "hour", "underscore", "how many"],
      response: "an hour is 60 × 60 × 1000 = 3,600,000 milliseconds. the underscores in `3_600_000` are only for your eyes — javascript ignores them.",
    },
    {
      keywords: ["sethours", "mutate", "change breach", "new date"],
      response:
        "`setHours` changes the Date you call it on. the terminal uses `breach` twice — move it once and the second deadline starts from the wrong place. build a new one: `new Date(breach.getTime() + …)`.",
    },
    {
      keywords: ["expired", "negative", "passed", "<= 0"],
      response: "`const ms = dead.getTime() - now.getTime();` — if that's zero or less, the deadline has passed. return `\"EXPIRED\"` before you do any other math.",
    },
    {
      keywords: ["minutes", "hours", "split", "floor", "%"],
      response: "`const mins = Math.floor(ms / 60_000);` is whole minutes. `Math.floor(mins / 60)` is the hours, `mins % 60` is what's left over.",
    },
    {
      keywords: ["two digits", "02", "pad", "padstart"],
      response: "`String(mins % 60).padStart(2, \"0\")` — 2 becomes `02`.",
    },
    {
      keywords: ["what do i do", "what should i do", "what now", "where do i start"],
      response: "deadline is one line with getTime. timeRemaining: the gap, the EXPIRED check, then hours and padded minutes in a template literal.",
    },
  ],

  outputPatterns: [
    {
      match: (output) => output.includes("13h30m remaining"),
      response: "the last answer is thirteen and a half hours — the second deadline started from the first one. deadline changed `breach`. return a new Date instead of moving the old one.",
    },
    {
      match: (output) => lines(output)[lines(output).length - 1] === "5h30m remaining",
      response: "the last line should be one and a half hours — that deadline is only 8 hours out. use `hours`, not 12.",
    },
    {
      match: (output) => /-\d|h-/.test(output),
      response: "negative time. check `ms <= 0` first and return `\"EXPIRED\"`.",
    },
    {
      match: (output) => /\dh\dm remaining/.test(output),
      response: "the minutes need two digits — `0h02m`, not `0h2m`. `String(m).padStart(2, \"0\")`.",
    },
    {
      match: (output) => /\b330\b|\b\d+\.\d+/.test(output),
      response: "split the minutes up: `Math.floor(mins / 60)` hours and `mins % 60` left over, whole numbers only.",
    },
  ],

  codePatterns: [
    { match: (code) => !has(code, /\bfunction\s+deadline\s*\(|\bdeadline\s*=/), response: "i need a function named `deadline`." },
    { match: (code) => !has(code, /\bfunction\s+timeRemaining\s*\(|\btimeRemaining\s*=/), response: "i need a function named `timeRemaining`." },
    { match: (code) => has(code, /\.\s*getTime\s*\(\s*\)/) && has(code, /\bMath\s*\.\s*floor\s*\(/) && code.includes("EXPIRED"), response: DEADLINE_CORRECT },
  ],

  correctResponse: DEADLINE_CORRECT,

  genericWrong: [
    "not matching. the deadline as a time, then four countdowns — one of them expired, one from an eight-hour deadline.",
    "work in milliseconds: getTime, subtract, floor to minutes, split into hours and minutes.",
  ],

  rushDialogue: [
    "the clock's ticking and i can't trust it. milliseconds, then minutes.",
    "hurry. getTime, subtract, floor.",
  ],

  stuckResponses: [
    "```\nfunction deadline(breach, hours) {\n  return new Date(breach.getTime() + hours * 3_600_000);\n}\n\nfunction timeRemaining(now, dead) {\n  const ms = dead.getTime() - now.getTime();\n  if (ms <= 0) return \"EXPIRED\";\n  const mins = Math.floor(ms / 60_000);\n  return `${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, \"0\")}m remaining`;\n}\n```",
    "a Date is a number of milliseconds underneath. add hours as milliseconds, subtract to get the gap, floor to whole minutes.",
  ],

  deflections: ["the deadline first. everything else waits on it."],
};

const LOG_CORRECT =
  "there. forty-five minutes to the shaft, two hundred twenty-five to floor two. that climb took me twenty minutes. somebody stole three hours from this log.\n\n||COMPLETE||";

const ch10_2LogBank: StepBank = {
  intro:
    "the hub's raw log hides the gaps. laid out as minutes since the first event, a stolen hour shows up at a glance.\n\nwrite `formatLog(events, times)`: parse `times[0]` as the start, then add a line `[+Nm] event` ending in `\\n` for each event, where N is whole minutes since the start (`Math.floor`). no events, return `\"\"`.",

  conceptFAQ: [
    {
      keywords: ["two lists", "together", "index", "foreach", "times[i]"],
      response: "`events.forEach((event, i) => { … })` — `times[i]` is the time of the same event. same position, same event.",
    },
    {
      keywords: ["whole minutes", "floor", "round", "8.5", "half"],
      response: "the gap divided by `60_000` can be `8.5`. `Math.floor` makes it 8 — the eighth minute is the one that's happened. `Math.round` would say 9, a minute that hasn't.",
    },
    {
      keywords: ["start", "first", "baseline", "since"],
      response: "every event measures from `times[0]`, not from the event before it. parse the start once, outside the loop.",
    },
    {
      keywords: ["build", "string", "text", "+=", "newline", "\\n"],
      response: "`let out = \"\";` then ``out += `[+${mins}m] ${event}\\n`;`` each time round, and `return out;` at the end.",
    },
    {
      keywords: ["empty", "no events", "nothing"],
      response: "`if (events.length === 0) return \"\";` first. with no events there's no start time to measure from.",
    },
    {
      keywords: ["what do i do", "what should i do", "what now", "where do i start"],
      response: "empty check, parse the start, loop the events building `[+Nm] event` lines, return the string.",
    },
  ],

  outputPatterns: [
    {
      match: (output) => output.includes("[+9m] sensor 06 flagged"),
      response: "eight and a half minutes came out as 9. that's rounding — use `Math.floor` so half a minute doesn't count.",
    },
    {
      match: (output) => output.includes("[+28m]") || output.includes("[+180m]"),
      response: "each event is measured from the one before it. measure every event from `times[0]` — the start.",
    },
    {
      match: (output) => /undefined|null|NaN/.test(output),
      response: "something came back empty. with no events, return `\"\"` — and check every line uses `times[i]` for its own event.",
    },
    {
      match: (output) => /reached\[\+|breach\[\+/.test(output),
      response: "the logs ran into each other. end every line with `\\n`, the last one too.",
    },
  ],

  codePatterns: [
    { match: (code) => !has(code, /\bfunction\s+formatLog\s*\(|\bformatLog\s*=/), response: "i need a function named `formatLog`." },
    { match: (code) => has(code, /\bMath\s*\.\s*round\s*\(/), response: "`Math.floor`, not round — half a minute hasn't happened yet." },
    { match: (code) => has(code, /\btimes\s*\[/) && has(code, /\bMath\s*\.\s*floor\s*\(/), response: LOG_CORRECT },
  ],

  correctResponse: LOG_CORRECT,

  genericWrong: [
    "not matching. every event in whole minutes since the first one, each on its own line.",
    "two logs and an empty one. the empty one prints nothing at all.",
  ],

  rushDialogue: [],

  stuckResponses: [
    "```\nfunction formatLog(events, times) {\n  if (events.length === 0) return \"\";\n  const start = parseGhostTime(times[0]);\n  let out = \"\";\n  events.forEach((event, i) => {\n    const mins = Math.floor((parseGhostTime(times[i]).getTime() - start.getTime()) / 60_000);\n    out += `[+${mins}m] ${event}\\n`;\n  });\n  return out;\n}\n```",
    "the start is `times[0]`. every line is the gap to its own time, floored to minutes.",
  ],

  deflections: ["lay the log out first. then we'll see what's missing."],
};

// ══════════════════════════════════════════════════════
//  Chapter 11 · CONTACT RETRIEVAL
// ══════════════════════════════════════════════════════

const ch11ScaffoldBank = act4Scaffold(
  "i found the uplink closet. the safe house's dead drop is out there on the relay. get me onto the uplink: print `Hello World`.",
  "uplink's live. ferryman's frames are coming through as raw text. now we turn them into something we can check.",
  {
    keywords: ["json", "frame", "manifest", "relay", "fetch", "ferryman"],
    response: "ferryman's frames come next — json, then the relay. right now just bring the uplink up.",
  },
  "uplink first. `Hello World`.",
);

const LOCATION_CORRECT =
  "the backup, at the foundry. and the broken frame thrown out instead of half-read. one more thing — that frame carried a route nobody asked for. you left it behind. good.\n\n||COMPLETE||";

const ch11LocationBank: StepBank = {
  intro:
    "the safe house sends its addresses as raw text. i need each one as a real record i can check, and garbled frames thrown out.\n\nwrite `parseLocation(text)`: `JSON.parse(text)` turns the frame into an object — with every field the sender put in. return a new object with only the two you trust: `{ type: data.type, address: data.address }`. a corrupt frame makes JSON.parse throw. let it.",

  conceptFAQ: [
    {
      keywords: ["json", "json.parse", "what is json"],
      response: "json is text that describes data — objects in `{ }`, lists in `[ ]`, strings in double quotes. `JSON.parse(text)` turns it into real javascript objects you can read with dots.",
    },
    {
      keywords: ["pick", "only two", "why not return", "whole object", "extra", "route", "trust"],
      response:
        "JSON.parse gives you whatever the sender decided to send. this frame carries a `route` field nobody asked for. copy out the fields you know — type and address — and everything else stays on the wire.",
    },
    {
      keywords: ["corrupt", "broken", "syntaxerror", "throw", "catch", "try"],
      response: "`JSON.parse('{\"type\":')` throws a SyntaxError. you don't need a try/catch — let it fly out of parseLocation and the terminal catches it.",
    },
    {
      keywords: ["arrow", "->", "print"],
      response: "the terminal prints `type -> address` itself. you only return the object.",
    },
    {
      keywords: ["what do i do", "what should i do", "what now", "where do i start"],
      response: "`const data = JSON.parse(text);` then `return { type: data.type, address: data.address };`.",
    },
  ],

  outputPatterns: [
    {
      match: (output) => output.includes("untrusted field kept"),
      response:
        "you handed back the whole frame — `route` and all. that field came from the sender, not from us. return a new object with just `type` and `address`.",
    },
    {
      match: (output) => output.includes("corrupt frame accepted"),
      response: "the broken frame got through. don't catch JSON.parse's error inside parseLocation — let it throw so the terminal sees it.",
    },
    {
      match: (output) => output.includes("undefined -> undefined"),
      response: "both fields came out empty. return the object with `type` and `address` read from the parsed data — `data.type`, `data.address`.",
    },
  ],

  codePatterns: [
    { match: (code) => !has(code, /\bfunction\s+parseLocation\s*\(|\bparseLocation\s*=/), response: "i need a function named `parseLocation`." },
    { match: (code) => !has(code, /\bJSON\s*\.\s*parse\s*\(/), response: "read the frame with `JSON.parse(text)`." },
    { match: (code) => has(code, /\bJSON\s*\.\s*parse\s*\(/) && has(code, /\.\s*address\b/), response: LOCATION_CORRECT },
  ],

  correctResponse: LOCATION_CORRECT,

  genericWrong: [
    "not matching. the backup's type and address, and the corrupt frame rejected.",
    "parse the frame, keep type and address, let a broken frame throw.",
  ],

  rushDialogue: [],

  stuckResponses: [
    "```\nfunction parseLocation(text) {\n  const data = JSON.parse(text);\n  return { type: data.type, address: data.address };\n}\n```",
    "one parse, one new object with the two fields you trust.",
  ],

  deflections: ["one frame first. then the whole manifest."],
};

const MANIFEST_CORRECT =
  "ferryman, verified, a primary at pier 9 and a backup at the foundry. the whole manifest in one read — and the relay's note to itself left on the wire.\n\n||COMPLETE||";

const ch11ManifestBank: StepBank = {
  intro:
    "ferryman's manifest holds a contact and every place to meet. i need all of it in one read.\n\nwrite `parseManifest(text)`: one `JSON.parse`, then build the shape you trust — `{ contact: { name, locations }, verified }` — where every location keeps only `type` and `address`. `data.contact.locations.map(...)` does the locations in one go. anything else in the frame stays behind.",

  conceptFAQ: [
    {
      keywords: ["nested", "inside", "json inside json", "contact.name"],
      response: "objects inside objects. `data.contact.name` reads the name inside contact. `data.contact.locations` is an array of objects.",
    },
    {
      keywords: ["map", "every location", "array", "list"],
      response:
        "`data.contact.locations.map((l) => ({ type: l.type, address: l.address }))` — one new object per location. the round brackets around the `{ }` tell the arrow it's returning an object, not opening a block.",
    },
    {
      keywords: ["loop", "parse each", "one parse"],
      response: "one JSON.parse reads the whole tree, arrays and all. the map only picks fields.",
    },
    {
      keywords: ["true", "boolean", "verified"],
      response: "json has real booleans. `\"verified\": true` comes out as the value `true`, not the string. copy it across as it is.",
    },
    {
      keywords: ["relay", "extra", "untrusted", "why build"],
      response: "the manifest carries a `relay` field we never asked for. building the object yourself means only the fields you named make it into your code.",
    },
    {
      keywords: ["what do i do", "what should i do", "what now", "where do i start"],
      response: "parse once, then `return { contact: { name: data.contact.name, locations: data.contact.locations.map(...) }, verified: data.verified };`.",
    },
  ],

  outputPatterns: [
    {
      match: (output) => output.includes("untrusted field kept"),
      response: "the `relay` field came along for the ride. build the object yourself — `contact` and `verified`, nothing else.",
    },
    {
      match: (output) => output.includes("contact: undefined"),
      response: "the name came out empty. the name lives one level down — `data.contact.name` — and goes back at `contact.name`.",
    },
    {
      match: (output) => output.includes("undefined -> undefined"),
      response: "the locations lost their fields. inside the map, read them from each location: `({ type: l.type, address: l.address })`.",
    },
  ],

  codePatterns: [
    { match: (code) => !has(code, /\bfunction\s+parseManifest\s*\(|\bparseManifest\s*=/), response: "i need a function named `parseManifest`." },
    { match: (code) => has(code, /\bJSON\s*\.\s*parse\s*\(/) && has(code, /\.\s*locations\b/), response: MANIFEST_CORRECT },
  ],

  correctResponse: MANIFEST_CORRECT,

  genericWrong: [
    "not matching. the contact's name, the verified flag, then each location as `type -> address`.",
    "one parse, then the shape you trust — level by level, the way the json nests.",
  ],

  rushDialogue: [],

  stuckResponses: [
    "```\nfunction parseManifest(text) {\n  const data = JSON.parse(text);\n  return {\n    contact: {\n      name: data.contact.name,\n      locations: data.contact.locations.map((l) => ({ type: l.type, address: l.address })),\n    },\n    verified: data.verified,\n  };\n}\n```",
    "the object you return mirrors the json: contact holding name and locations, and verified beside it.",
  ],

  deflections: ["the manifest first. then we go get it."],
};

const FETCH_CORRECT =
  "manifest's down — ferryman, two locations. and the dead relay got called what it is instead of read as an empty answer. ghost logged the request. we don't stay.\n\n||COMPLETE||";

const ch11FetchBank: StepBank = {
  intro:
    "the manifest sits on a dead-drop relay across the network. i have to pull it down, and know a dead relay when i hit one.\n\nimport `fetch` from `./relay.js` and write `async function fetchManifest(url)`: `const res = await fetch(url);`. a relay that answers 503 still answers — fetch only fails when nobody's there. so check `res.ok` yourself and throw ``new Error(`relay returned ${res.status}`)`` if it isn't. otherwise `parseManifest(await res.text())`.",

  conceptFAQ: [
    {
      keywords: ["import", "relay.js", "where does fetch"],
      response: "`import { fetch } from \"./relay.js\";` at the top of the file. it's shaped exactly like the fetch built into browsers — the relay just runs the wire.",
    },
    {
      keywords: ["503", "status", "ok", "no error", "didn't throw"],
      response:
        "fetch only rejects when nothing answers at all. a server that says 503 answered — the promise resolves like any other. `res.ok` is true for 200 to 299. check it, every time.",
    },
    {
      keywords: ["body", "text", "await res", "json()"],
      response: "the body arrives after the headers, so reading it is a promise too: `await res.text()`. then hand the text to parseManifest.",
    },
    {
      keywords: ["res.json", "why not json"],
      response: "`res.json()` parses for you — fine in general. here parseManifest already picks the fields you trust, so give it the text. and read the body once: text or json, not both.",
    },
    {
      keywords: ["async", "await", "promise"],
      response: "fetch takes time on the wire, so it hands back a promise. fetchManifest awaits it, so it's `async` too — and the terminal awaits fetchManifest.",
    },
    {
      keywords: ["throw", "error message", "relay returned"],
      response: "``throw new Error(`relay returned ${res.status}`);`` — the status goes in the message so whoever reads it knows what the relay said.",
    },
    {
      keywords: ["what do i do", "what should i do", "what now", "where do i start"],
      response: "import fetch, await it, throw unless `res.ok`, then `return parseManifest(await res.text());`.",
    },
  ],

  outputPatterns: [
    {
      match: (output) => /fetch error: (fetch failed|Failed to fetch|NetworkError|Load failed)/i.test(output),
      response:
        "the request went out on the real network, not the relay. import the relay's fetch at the top: `import { fetch } from \"./relay.js\";`.",
    },
    {
      match: (output) => output.includes("Body is unusable"),
      response: "the body was read twice. it only arrives once — `await res.text()` one time, and pass that along.",
    },
    {
      match: (output) => output.includes("contact: FERRYMAN") && !output.includes("dead relay rejected"),
      response: "the dead relay got through. a 503 isn't an error to fetch — ``if (!res.ok) throw new Error(`relay returned ${res.status}`);``.",
    },
    {
      match: (output) => output.trim().startsWith("fetch error:"),
      response: "the live relay failed. check that fetchManifest awaits fetch, reads `await res.text()`, and hands it to parseManifest.",
    },
  ],

  codePatterns: [
    { match: (code) => !has(code, /\bfetchManifest\b/), response: "i need an async function named `fetchManifest`." },
    { match: (code) => has(code, /\bfetch\s*\(/) && !has(code, /from\s*["']\.\/relay\.js["']/), response: "fetch comes from the relay: `import { fetch } from \"./relay.js\";`." },
    { match: (code) => !has(code, /\.\s*ok\b/), response: "check `res.ok` — a 503 still resolves." },
    { match: (code) => has(code, /\bfetch\s*\(/) && has(code, /\.\s*ok\b/) && has(code, /\bthrow\b/), response: FETCH_CORRECT },
  ],

  correctResponse: FETCH_CORRECT,

  genericWrong: [
    "not matching. the manifest from the live relay, and the offline relay rejected.",
    "fetch, check the status yourself, read the body, parse it.",
  ],

  rushDialogue: [
    "audit sweep's getting closer. fetch, check, parse.",
    "they've logged the request. hurry.",
  ],

  stuckResponses: [
    "```\nimport { fetch } from \"./relay.js\";\n\nasync function fetchManifest(url) {\n  const res = await fetch(url);\n  if (!res.ok) {\n    throw new Error(`relay returned ${res.status}`);\n  }\n  return parseManifest(await res.text());\n}\n```",
    "an answer is not a success. await the fetch, look at `res.ok`, and only then read the body.",
  ],

  deflections: ["pull the manifest first. the audit's coming."],
};

const VALIDATE_CORRECT =
  "rejected. the primary was pier 9 when ferryman sent it. now it says corvin yard, district 4. someone rewrote it in flight. the foundry's clean. we go there.\n\n||COMPLETE||";

const ch11ValidateBank: StepBank = {
  intro:
    "vasik owns this network. before i walk anywhere, every address gets checked against the districts i know are safe.\n\nwrite `validateLocation(loc, safeDistricts)`: if the address includes any safe district, return — it's clean. otherwise throw ``new Error(`address \"${loc.address}\" is outside safe districts - possible tamper`)``. the terminal fetches the live manifest and checks every location.",

  conceptFAQ: [
    {
      keywords: ["includes", "contains", "check address"],
      response: "`loc.address.includes(\"Pier 9\")` is true when that text appears anywhere in the address.",
    },
    {
      keywords: ["list", "any", "some", "every district", "loop"],
      response: "`safeDistricts.some((d) => loc.address.includes(d))` is true if any district appears. a `for…of` with an early `return` works too.",
    },
    {
      keywords: ["why throw", "return false", "boolean"],
      response: "a false is easy to ignore — the caller can forget to look. a thrown error stops them until they deal with it, and it carries the reason.",
    },
    {
      keywords: ["quotes", "message", "template", "hyphen", "dash"],
      response: "inside a template literal a plain `\"` is just a character: ``address \"${loc.address}\" is outside safe districts - possible tamper``. a plain hyphen, not a long dash.",
    },
    {
      keywords: ["return nothing", "clean", "undefined"],
      response: "a clean address needs nothing — just `return;`. the terminal only cares whether you threw.",
    },
    {
      keywords: ["what do i do", "what should i do", "what now", "where do i start"],
      response: "if any safe district is in the address, return. after that, throw the tamper error.",
    },
  ],

  outputPatterns: [
    {
      match: (output) => output.includes("primary CLEAR: Warehouse"),
      response: "the warehouse got through. when no district matches, `throw` the error — returning false doesn't stop anyone.",
    },
    {
      match: (output) => output.includes("REJECT: undefined"),
      response: "the rejection had no message. throw a real error: ``throw new Error(`address \"${loc.address}\" is outside safe districts - possible tamper`);``.",
    },
    {
      match: (output) => output.includes("backup REJECT"),
      response: "the foundry's in district 7 — it should clear. check the direction: the address includes the district, `loc.address.includes(d)`.",
    },
    {
      match: (output) => output.includes("primary REJECT") && !output.includes("is outside safe districts - possible tamper"),
      response: "right call, wrong words. the message is exactly ``address \"${loc.address}\" is outside safe districts - possible tamper`` — plain hyphen.",
    },
  ],

  codePatterns: [
    { match: (code) => !has(code, /\bfunction\s+validateLocation\s*\(|\bvalidateLocation\s*=/), response: "i need a function named `validateLocation`." },
    { match: (code) => !has(code, /\.\s*includes\s*\(/), response: "check each district with `loc.address.includes(d)`." },
    { match: (code) => has(code, /\.\s*includes\s*\(/) && has(code, /\bthrow\b/), response: VALIDATE_CORRECT },
  ],

  correctResponse: VALIDATE_CORRECT,

  genericWrong: [
    "not matching. the tampered primary rejected with the full message, the backup and the pier clear.",
    "clean addresses return quietly. a tampered one throws, with the address in quotes.",
  ],

  rushDialogue: [
    "he's rewriting it while we watch. check every address.",
    "verify before he changes it again.",
  ],

  stuckResponses: [
    "```\nfunction validateLocation(loc, safeDistricts) {\n  if (safeDistricts.some((d) => loc.address.includes(d))) {\n    return;\n  }\n  throw new Error(`address \"${loc.address}\" is outside safe districts - possible tamper`);\n}\n```",
    "look for a safe district in the address. found one, return. found none, throw.",
  ],

  deflections: ["check the addresses first. vasik can wait. he won't, but he can."],
};

// ── Registry ──

export const JAVASCRIPT_ACT4_BANKS: Record<string, StepBank> = {
  "chapter-10:scaffold": ch10ScaffoldBank,
  "chapter-10:lock": ch10LockBank,
  "chapter-10:sweep": ch10SweepBank,
  "chapter-10:snapshot": ch10SnapshotBank,
  "chapter-10:pulse": ch10PulseBank,
  "chapter-10.2:scaffold": ch10_2ScaffoldBank,
  "chapter-10.2:parse": ch10_2ParseBank,
  "chapter-10.2:deadline": ch10_2DeadlineBank,
  "chapter-10.2:log": ch10_2LogBank,
  "chapter-11:scaffold": ch11ScaffoldBank,
  "chapter-11:location": ch11LocationBank,
  "chapter-11:manifest": ch11ManifestBank,
  "chapter-11:fetch": ch11FetchBank,
  "chapter-11:validate": ch11ValidateBank,
};

// ── Act IV in Python ──
// Same steps, stakes, XP and events as the Go chapters; the code-shaped half is
// realized here. Divergences (docs/act-4-plan.md §3):
//   • the shared log is a class with an asyncio.Lock; Python has one thread, so
//     the race only exists ACROSS AN AWAIT — record() is a read-await-write
//     ("read the page, wait for the wire, write it back") held under the lock
//   • no atomics: a statement with no await in it can't be interrupted, so
//     `counter["total"] += 1` is safe and `n = …; await …; … = n + 1` is not
//   • the snapshot is `sorted(self.entries)` — a new list, never the live one
//   • time: datetime.strptime / timedelta; a bad stamp raises ValueError
//   • JSON: json.loads gives dicts and lists — you build the @dataclass tree
//     yourself, field by field (no struct tags)
//   • HTTP: a shipped `relay` module with requests' shape (relay.get(url) →
//     Response with status_code/ok/text/json()/close(), usable in `with`);
//     a 503 is an answer, not an exception — check status_code yourself
// Async harnesses use top-level `await` on the sandbox's virtual clock.

import type { ChallengeRealization, ChallengeHint, CompileModule, QuickCheck, StepRealization } from "@/types/game";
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
      { question: "how do i print again?", answer: "`print(\"Hello World\")` — one line is the whole program." },
      { question: "do i need an import yet?", answer: "not for this line. add an import at the top of the file when a step first uses it." },
    ],
  } satisfies QuickCheck,
  hints: [
    { level: 1, text: "`print(...)` writes a line to the terminal.", energyCost: 5 },
    { level: 2, text: "text goes in quotes inside the brackets.", energyCost: 8 },
    { level: 3, text: "`print(\"Hello World\")`", energyCost: 12 },
  ] satisfies ChallengeHint[],
});

// ══════════════════════════════════════════════════════════════
//  Chapter 10 — SENSOR SWEEP
// ══════════════════════════════════════════════════════════════

export const PY_CHAPTER_10: ChallengeRealization = {
  concepts: ["Classes", "asyncio.Lock", "Critical Sections", "Atomic Statements"],
  steps: {
    "chapter-10:scaffold": helloScaffold("`asyncio` joins the imports when the lock does."),
    "chapter-10:lock": {
      brief:
        "`import asyncio`. Write a class `SensorLog`. Its `__init__(self)` gives every log two attributes: `self.lock = asyncio.Lock()` and `self.entries = []`.\n\nTwo methods. `async def record(self, entry)` writes to the mirror the way the wire demands — read the page, wait for the wire, write it back — all inside `async with self.lock:`. The three lines are `page = self.entries`, `await asyncio.sleep(0)`, `self.entries = page + [entry]`.\n\n`def count(self)` returns how many entries there are.\n\nentries: 3",
      expectedBehavior: CH10_LOCK_OUTPUT,
      testHarness: `log = SensorLog()
await log.record("sensor 03: motion in stairwell")
await log.record("sensor 07: corridor clear")
await log.record("sensor 01: door cycled")
print("entries:", log.count())`,
      expectedOutput: CH10_LOCK_OUTPUT,
      requiredCode: ["asyncio.Lock()", "async with", "asyncio.sleep("],
      quickCheck: {
        prompt: "stuck on the lock? tap the question that's in your head.",
        items: [
          { question: "what is a class?", answer: "a blueprint for a kind of thing. `class SensorLog:` describes what every log holds and can do. `SensorLog()` builds one — an instance — with its own attributes." },
          { question: "what is `self`?", answer: "the instance the method was called on. `log.record(x)` runs `record` with `self` set to `log`, so `self.entries` is that log's own list." },
          { question: "what does `__init__` do?", answer: "python runs it the moment you build an instance. it's where each log gets its own `self.lock` and `self.entries`." },
          { question: "python has one thread — why a lock?", answer: "one task runs at a time, but a task gives up its turn at every `await`. record reads the page, then waits for the wire. while it waits, another task can read the same old page. the lock keeps everyone else out until the write is done." },
          { question: "what does `async with self.lock:` do?", answer: "it waits until nobody holds the lock, takes it, runs the indented block, and hands it back on the way out — even if the block raises." },
        ],
      },
      hints: [
        { level: 1, text: "`class SensorLog:` then `def __init__(self):` setting `self.lock = asyncio.Lock()` and `self.entries = []`. every method takes `self` first.", energyCost: 5 },
        { level: 2, text: "record is `async def record(self, entry):` and its whole body sits inside `async with self.lock:` — the read, the wait and the write.", energyCost: 8 },
        { level: 3, text: "inside the lock: `page = self.entries`, `await asyncio.sleep(0)`, `self.entries = page + [entry]`. count is `def count(self): return len(self.entries)`.", energyCost: 12 },
      ],
    },
    "chapter-10:sweep": {
      brief:
        "Write `async def sweep(log, sensors)`: one `log.record(...)` per sensor, all run together with `asyncio.gather`, each recording `sensor 01: clear`, `sensor 02: clear`… — and return only when they've all finished.\n\nentries: 10\nmirror intact: no writes lost",
      expectedBehavior: CH10_SWEEP_OUTPUT,
      testHarness: `log = SensorLog()
await sweep(log, 10)
print("entries:", log.count())
if log.count() == 10:
    print("mirror intact: no writes lost")
else:
    print("mirror torn: writes lost")`,
      expectedOutput: CH10_SWEEP_OUTPUT,
      requiredCode: ["gather", ".record("],
      quickCheck: {
        prompt: "stuck on the sweep? tap the question that's in your head.",
        items: [
          { question: "isn't this just chapter 8 again?", answer: "almost. in chapter 8 each breaker returned its own line. here all ten write into the same growing list — that's why record holds the lock." },
          { question: "what goes wrong without the lock?", answer: "all ten read the empty page, all ten wait for the wire, all ten write back their own one-entry page. the last one wins. nothing crashes — nine writes just vanish." },
          { question: "how do i make the sensor number two digits?", answer: "a format spec in the f-string: `f\"sensor {i:02d}: clear\"` — `02d` pads with a zero to two digits." },
          { question: "how do i pass ten calls to gather?", answer: "unpack them with a star: `asyncio.gather(*(log.record(...) for i in range(1, sensors + 1)))`." },
        ],
      },
      hints: [
        { level: 1, text: "chapter 8's fan-out: one coroutine per sensor, all handed to `asyncio.gather`, and `await` the gather.", energyCost: 8 },
        { level: 2, text: "each one is just `log.record(f\"sensor {i:02d}: clear\")` — the lock inside record does all the protecting.", energyCost: 12 },
        { level: 3, text: "`await asyncio.gather(*(log.record(f\"sensor {i:02d}: clear\") for i in range(1, sensors + 1)))`.", energyCost: 20 },
      ],
    },
    "chapter-10:snapshot": {
      brief:
        "Add a method `def snapshot(self)` to `SensorLog` that returns a sorted copy of the entries — `sorted(self.entries)` builds a brand-new list. Never hand out `self.entries` itself.\n\nentries: 10\nsensor 01: clear\n…\nsensor 10: clear\ngrid mirror: STABLE",
      expectedBehavior: CH10_SNAPSHOT_OUTPUT,
      testHarness: `log = SensorLog()
await sweep(log, 10)
print("entries:", log.count())
snap = log.snapshot()
snap[0] = "sensor 00: TAMPERED"
for e in log.snapshot():
    print(e)
print("grid mirror: STABLE")`,
      expectedOutput: CH10_SNAPSHOT_OUTPUT,
      requiredCode: ["sorted("],
      quickCheck: {
        prompt: "stuck on the snapshot? tap the question that's in your head.",
        items: [
          { question: "why not just return self.entries?", answer: "that hands out the live list. whoever holds it can change the log itself — the terminal tries exactly that, and the next snapshot shows the tamper. kira's bug from her encoder, pointed the other way." },
          { question: "what's the difference between sorted and .sort()?", answer: "`sorted(x)` builds a new list and leaves x alone. `x.sort()` rearranges x in place and returns `None`." },
          { question: "doesn't snapshot need the lock?", answer: "no — there's no `await` in it. on one event loop nothing can run in the middle of a line that never pauses, so `sorted(self.entries)` sees the log whole." },
          { question: "why sort it at all?", answer: "the order things finish in isn't something you should lean on. sorting the copy gives the same output every run — the only kind you can check." },
        ],
      },
      hints: [
        { level: 1, text: "never return `self.entries` — that's the live list. hand out a copy nobody else can reach.", energyCost: 8 },
        { level: 2, text: "`sorted(...)` builds a new, sorted list and leaves the original alone. `.sort()` changes the original and returns None.", energyCost: 12 },
        { level: 3, text: "inside the class: `def snapshot(self): return sorted(self.entries)`.", energyCost: 20 },
      ],
    },
    "chapter-10:pulse": {
      brief:
        "Write `async def pulse(counter, sensors, readings)`. `counter` is a dict, `{\"total\": 0}`. Start one coroutine per sensor with `asyncio.gather`; each one counts `readings` pulses with `counter[\"total\"] += 1`, and does `await asyncio.sleep(0)` after each pulse while it waits for the next.\n\nNo lock. A statement with no `await` inside it can't be interrupted — keep the `+= 1` whole.\n\nreadings: 10000\ngrid image: COMPLETE\nreadings: 7500",
      expectedBehavior: CH10_PULSE_OUTPUT,
      testHarness: `counter = {"total": 0}
await pulse(counter, 10, 1000)
print("readings:", counter["total"])
if counter["total"] == 10000:
    print("grid image: COMPLETE")
else:
    print("grid image: TORN")
recount = {"total": 0}
await pulse(recount, 3, 2500)
print("readings:", recount["total"])`,
      expectedOutput: CH10_PULSE_OUTPUT,
      requiredCode: ["+= 1", "gather"],
      quickCheck: {
        prompt: "stuck on the counter? tap the question that's in your head.",
        items: [
          { question: "why is `+= 1` safe with no lock?", answer: "only one task runs at a time, and a task only hands over its turn at an `await`. `counter[\"total\"] += 1` has no await in it, so nobody can step in halfway." },
          { question: "so what would break it?", answer: "splitting it across a pause: `n = counter[\"total\"]`, `await asyncio.sleep(0)`, `counter[\"total\"] = n + 1`. every task reads the same n while the others wait, and pulses vanish." },
          { question: "why a dict and not a plain number?", answer: "a number passed into a function is just a value — adding to it inside changes nothing outside. a dict is shared: every task changes the same `counter[\"total\"]`." },
          { question: "what's the `_` in `for _ in range(...)`?", answer: "a name for a loop variable you never use. it tells the reader: the count matters, the number doesn't." },
        ],
      },
      hints: [
        { level: 1, text: "an inner `async def sensor():` that loops `for _ in range(readings):` — one pulse per pass.", energyCost: 8 },
        { level: 2, text: "inside the loop: `counter[\"total\"] += 1`, then `await asyncio.sleep(0)`. the await goes between pulses, never inside the update.", energyCost: 12 },
        { level: 3, text: "`await asyncio.gather(*(sensor() for _ in range(sensors)))` — one sensor coroutine each.", energyCost: 20 },
      ],
    },
  },
};

// ══════════════════════════════════════════════════════════════
//  Chapter 10.2 — COUNTDOWN CLOCK
// ══════════════════════════════════════════════════════════════

/** The hub's display format, `Mar 15, 2:30 AM`, written portably (no `%-d`). */
const HUB_FORMAT = `def _hub(t):
    month = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")[t.month - 1]
    half = "AM" if t.hour < 12 else "PM"
    return f"{month} {t.day}, {t.hour % 12 or 12}:{t.minute:02d} {half}"`;

export const PY_CHAPTER_10_2: ChallengeRealization = {
  concepts: ["datetime.strptime", "Time Formatting", "timedelta"],
  steps: {
    "chapter-10.2:scaffold": helloScaffold("`datetime` joins the imports in the next step."),
    "chapter-10.2:parse": {
      brief:
        "`from datetime import datetime`. Write `parse_ghost_time(s)` that reads a stamp like `2024-03-15 02:30:00` and returns a `datetime`, using `datetime.strptime(s, \"%Y-%m-%d %H:%M:%S\")`. A stamp that doesn't fit makes strptime raise `ValueError` — let it.\n\nThe hub prints each time as `Mar 15, 2:30 AM`:\n\nMar 15, 2:30 AM\nMar 15, 3:10 PM\nbad stamp rejected",
      expectedBehavior: CH10_2_PARSE_OUTPUT,
      testHarness: `${HUB_FORMAT}


print(_hub(parse_ghost_time("2024-03-15 02:30:00")))
print(_hub(parse_ghost_time("2024-03-15 15:10:00")))
try:
    parse_ghost_time("15/03/2024 02:30")
except ValueError:
    print("bad stamp rejected")`,
      expectedOutput: CH10_2_PARSE_OUTPUT,
      requiredCode: ["strptime(", "%Y-%m-%d %H:%M:%S"],
      quickCheck: {
        prompt: "stuck on the format? tap the question that's in your head.",
        items: [
          { question: "what do the % codes mean?", answer: "each one stands for a piece of the stamp: `%Y` four-digit year, `%m` month, `%d` day, `%H` hour (00–23), `%M` minute, `%S` second. everything else — the dashes, the space, the colons — must match exactly." },
          { question: "why `datetime.strptime` and not slicing the string?", answer: "slicing trusts the stamp. strptime checks it — month 13, a slash where a dash should be, a missing second — and raises instead of handing you garbage." },
          { question: "what happens with a bad stamp?", answer: "strptime raises `ValueError`. don't catch it — the hub catches it and prints `bad stamp rejected`. your job is to refuse, not to decide what refusing means." },
          { question: "why `from datetime import datetime`?", answer: "the module and the class share a name. this pulls the class out, so you can write `datetime.strptime(...)` instead of `datetime.datetime.strptime(...)`." },
        ],
      },
      hints: [
        { level: 1, text: "`datetime.strptime(text, format)` turns text into a datetime. import the class with `from datetime import datetime`.", energyCost: 5 },
        { level: 2, text: "the format for these stamps is `\"%Y-%m-%d %H:%M:%S\"` — a code for each piece, the punctuation copied as-is.", energyCost: 8 },
        { level: 3, text: "`def parse_ghost_time(s): return datetime.strptime(s, \"%Y-%m-%d %H:%M:%S\")` — no try, no except.", energyCost: 12 },
      ],
    },
    "chapter-10.2:deadline": {
      brief:
        "Two functions. `from datetime import datetime, timedelta`.\n\n`deadline(breach, hours)` — the breach plus that many hours: `breach + timedelta(hours=hours)`.\n\n`time_remaining(now, dead)` — `5h30m remaining` style (minutes always two digits), or `EXPIRED` once the deadline has passed. `dead - now` is a `timedelta`.\n\nMar 15, 2:30 PM\n5h30m remaining\n0h02m remaining\nEXPIRED\n1h30m remaining",
      expectedBehavior: CH10_2_DEADLINE_OUTPUT,
      testHarness: `${HUB_FORMAT}


breach = parse_ghost_time("2024-03-15 02:30:00")
dead = deadline(breach, 12)
print(_hub(dead))
now1 = parse_ghost_time("2024-03-15 09:00:00")
print(time_remaining(now1, dead))
now2 = parse_ghost_time("2024-03-15 14:28:00")
print(time_remaining(now2, dead))
now3 = parse_ghost_time("2024-03-15 15:00:00")
print(time_remaining(now3, dead))
print(time_remaining(now1, deadline(breach, 8)))`,
      expectedOutput: CH10_2_DEADLINE_OUTPUT,
      requiredCode: ["timedelta(hours="],
      quickCheck: {
        prompt: "stuck on the arithmetic? tap the question that's in your head.",
        items: [
          { question: "how do i add hours to a datetime?", answer: "add a `timedelta` — a length of time: `breach + timedelta(hours=12)`. it rolls over midnight and month ends for you." },
          { question: "how do i get the gap between two times?", answer: "subtract them: `dead - now` is a timedelta. if it's `<= timedelta(0)`, the deadline has passed." },
          { question: "how do i turn the gap into hours and minutes?", answer: "`int(remaining.total_seconds() // 60)` is whole minutes — 330 for five and a half hours. `divmod(330, 60)` hands back `(5, 30)`." },
          { question: "how do i get `02` instead of `2`?", answer: "a format spec in the f-string: `f\"{minutes:02d}\"` pads to two digits with a zero." },
        ],
      },
      hints: [
        { level: 1, text: "`timedelta(hours=hours)` is a duration of that many hours. adding it to a datetime moves it forward.", energyCost: 5 },
        { level: 2, text: "`remaining = dead - now`. if `remaining <= timedelta(0)`, return `\"EXPIRED\"`.", energyCost: 8 },
        { level: 3, text: "`hours, minutes = divmod(int(remaining.total_seconds() // 60), 60)` then `f\"{hours}h{minutes:02d}m remaining\"`.", energyCost: 12 },
      ],
    },
    "chapter-10.2:log": {
      brief:
        "Write `format_log(events, times)`: parse `times[0]` as the start, then for each event write `[+Nm] event` on its own line (a `\\n` after each), where N is whole minutes since the start — round down. Return the whole text. No events, return `\"\"`.\n\n[+0m] cell breach\n[+17m] corridor clear\n[+45m] shaft accessed\n[+225m] floor 2 reached\n…",
      expectedBehavior: CH10_2_LOG_OUTPUT,
      testHarness: `events = ["cell breach", "corridor clear", "shaft accessed", "floor 2 reached"]
times = [
    "2024-03-15 02:30:00",
    "2024-03-15 02:47:00",
    "2024-03-15 03:15:00",
    "2024-03-15 06:15:00",
]
main_log = format_log(events, times)
grid_log = format_log(["grid tap", "sensor 06 flagged"], ["2024-03-15 13:50:00", "2024-03-15 13:58:30"])
empty_log = format_log([], [])
print(main_log + grid_log + empty_log, end="")`,
      expectedOutput: CH10_2_LOG_OUTPUT,
      requiredCode: ["parse_ghost_time("],
      quickCheck: {
        prompt: "stuck on the log? tap the question that's in your head.",
        items: [
          { question: "how do i walk two lists together?", answer: "`zip(events, times)` pairs them: `for event, stamp in zip(events, times):` hands you each event with its own time." },
          { question: "how do i get whole minutes?", answer: "`(t - start).total_seconds()` is seconds as a float — 510.0 for eight and a half minutes. `// 60` rounds down to 8.0, and `int(...)` makes it `8`." },
          { question: "how do i build the text?", answer: "collect each line, `f\"[+{minutes}m] {event}\\n\"`, in a list, then `\"\".join(lines)` glues them into one string." },
          { question: "what about an empty log?", answer: "check `if not events: return \"\"` first — there's no first time to measure from, and `times[0]` would raise." },
        ],
      },
      hints: [
        { level: 1, text: "parse `times[0]` once — that's the start. each event's offset is `parse_ghost_time(stamp) - start`.", energyCost: 5 },
        { level: 2, text: "`minutes = int((parse_ghost_time(stamp) - start).total_seconds() // 60)` and `f\"[+{minutes}m] {event}\\n\"`.", energyCost: 8 },
        { level: 3, text: "`if not events: return \"\"`, then `for event, stamp in zip(events, times):` appending each line, and `return \"\".join(lines)`.", energyCost: 12 },
      ],
    },
  },
};

// ══════════════════════════════════════════════════════════════
//  Chapter 11 — CONTACT RETRIEVAL
// ══════════════════════════════════════════════════════════════

/** The relay network, shaped like the requests library. Routes per docs/act-4-plan.md §4. */
const relayModule = (manifest: string): CompileModule => ({
  module: "terminal",
  files: [
    {
      path: "relay.py",
      content: `# relay is the building's dead-drop relay network. it works like the
# requests library: relay.get(url) sends a request and hands back a Response.

import json as _json

_ROUTES = {
    "relay.dead-drop": (200, ${JSON.stringify(manifest)}),
    "relay.offline": (503, ""),
}


class Response:
    """What a relay sent back. Use it in a with block, or close() it when done."""

    def __init__(self, url, status_code, text):
        self.url = url
        self.status_code = status_code
        self.text = text
        self.closed = False

    @property
    def ok(self):
        """True when status_code is under 400."""
        return self.status_code < 400

    def json(self):
        """The body, decoded from JSON."""
        return _json.loads(self.text)

    def close(self):
        self.closed = True

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()
        return False


def get(url):
    """Send a GET to url. Raises ConnectionError when no relay answers at that host.
    A relay that answers with an error status (503) still returns a Response."""
    host = url.split("://", 1)[-1].split("/", 1)[0]
    if host not in _ROUTES:
        raise ConnectionError(f"no route to {host}")
    status_code, text = _ROUTES[host]
    return Response(url, status_code, text)
`,
    },
  ],
});

export const PY_CHAPTER_11: ChallengeRealization = {
  concepts: ["JSON", "Dataclasses", "HTTP Client", "Validation"],
  steps: {
    "chapter-11:scaffold": helloScaffold("`json` joins the imports in the next step."),
    "chapter-11:location": {
      brief:
        "`import json` and `from dataclasses import dataclass`. Define `@dataclass class Location` with two fields, `type: str` and `address: str`. Then write `parse_location(data)`: `json.loads(data)` turns the text into a dict — build the Location from its `\"type\"` and `\"address\"` keys. A corrupt frame makes `json.loads` raise — let it.\n\nbackup -> Unit 6, Rell Foundry, District 7\ncorrupt frame rejected",
      expectedBehavior: CH11_LOCATION_OUTPUT,
      testHarness: `loc = parse_location('{"type":"backup","address":"Unit 6, Rell Foundry, District 7"}')
print(loc.type, "->", loc.address)
try:
    parse_location('{"type":')
except ValueError:
    print("corrupt frame rejected")`,
      expectedOutput: CH11_LOCATION_OUTPUT,
      requiredCode: ["json.loads(", "class Location"],
      quickCheck: {
        prompt: "stuck on the decode? tap the question that's in your head.",
        items: [
          { question: "what does json.loads give me?", answer: "plain python: a JSON object becomes a dict, an array a list, `true` becomes `True`. `json.loads(data)[\"address\"]` is the address text." },
          { question: "what's `@dataclass`?", answer: "a decorator — a line above a class that adds to it. list the fields with their types, and python writes the `__init__` for you: `Location(type=\"backup\", address=\"...\")` just works." },
          { question: "why not just keep the dict?", answer: "a dict takes any key, typo or not. a Location has exactly two fields, and `loc.adress` fails loudly instead of quietly being missing." },
          { question: "what happens with a broken frame?", answer: "`json.loads` raises `json.JSONDecodeError`, which is a kind of ValueError. the terminal catches it. you don't need a try at all." },
        ],
      },
      hints: [
        { level: 1, text: "`@dataclass` on the line above `class Location:`, then the fields indented: `type: str` and `address: str`.", energyCost: 5 },
        { level: 2, text: "`d = json.loads(data)` — now `d[\"type\"]` and `d[\"address\"]` are plain strings.", energyCost: 8 },
        { level: 3, text: "`return Location(type=d[\"type\"], address=d[\"address\"])` — and no try/except.", energyCost: 12 },
      ],
    },
    "chapter-11:manifest": {
      brief:
        "Two more dataclasses: `Contact` (`name: str`, `locations: list[Location]`) and `Manifest` (`contact: Contact`, `verified: bool`). Write `parse_manifest(data)`: one `json.loads`, then build the tree yourself — a Location for every dict in the `\"locations\"` list, a Contact around them, a Manifest around that.\n\ncontact: FERRYMAN\nverified: true\nprimary -> 14 Kanal Street, Pier 9\nbackup -> Unit 6, Rell Foundry, District 7",
      expectedBehavior: CH11_MANIFEST_OUTPUT,
      testHarness: `import json as _json

m = parse_manifest("""{
    "contact": {
        "name": "FERRYMAN",
        "locations": [
            {"type": "primary", "address": "14 Kanal Street, Pier 9"},
            {"type": "backup", "address": "Unit 6, Rell Foundry, District 7"}
        ]
    },
    "verified": true
}""")
print("contact:", m.contact.name)
print("verified:", _json.dumps(m.verified))
for loc in m.contact.locations:
    print(loc.type, "->", loc.address)`,
      expectedOutput: CH11_MANIFEST_OUTPUT,
      requiredCode: ["json.loads(", "class Manifest", "class Contact"],
      quickCheck: {
        prompt: "stuck on the nesting? tap the question that's in your head.",
        items: [
          { question: "how do i model json inside json?", answer: "a dataclass inside a dataclass. Manifest has a `contact: Contact` field, Contact has a `locations: list[Location]` field — the same shape as the json." },
          { question: "doesn't json.loads fill the classes for me?", answer: "no. it only knows dicts and lists. `d[\"contact\"]` is a dict — you turn it into a Contact yourself, field by field." },
          { question: "how do i turn the list of dicts into Locations?", answer: "a comprehension: `[Location(type=x[\"type\"], address=x[\"address\"]) for x in c[\"locations\"]]`." },
          { question: "why does the terminal print `true`, lowercase?", answer: "it writes your `verified` back out the way json spells it. json's `true` becomes python's `True` on the way in — keep it a real bool, not the text \"true\"." },
        ],
      },
      hints: [
        { level: 1, text: "nest the dataclasses the way the json nests: Manifest holds a Contact holds a list of Locations.", energyCost: 5 },
        { level: 2, text: "`d = json.loads(data)`, `c = d[\"contact\"]`, then a comprehension over `c[\"locations\"]` making one Location each.", energyCost: 8 },
        { level: 3, text: "`return Manifest(contact=Contact(name=c[\"name\"], locations=locations), verified=d[\"verified\"])`.", energyCost: 12 },
      ],
    },
    "chapter-11:fetch": {
      brief:
        "`import relay` — the building's relay network, shaped like python's requests library. Write `fetch_manifest(url)`: open the response with `with relay.get(url) as resp:`; if `resp.status_code` isn't `200`, `raise ConnectionError(f\"relay returned {resp.status_code}\")`; otherwise hand `resp.text` to `parse_manifest`.\n\ncontact: FERRYMAN\nlocations: 2\ndead relay rejected",
      expectedBehavior: CH11_FETCH_OUTPUT,
      testHarness: `m = fetch_manifest("http://relay.dead-drop/ferryman")
print("contact:", m.contact.name)
print("locations:", len(m.contact.locations))
try:
    fetch_manifest("http://relay.offline/ferryman")
except OSError:
    print("dead relay rejected")`,
      expectedOutput: CH11_FETCH_OUTPUT,
      requiredCode: ["relay.get(", "status_code"],
      compileModule: relayModule(MANIFEST_CLEAN),
      quickCheck: {
        prompt: "stuck on the fetch? tap the question that's in your head.",
        items: [
          { question: "a 503 came back and nothing raised?", answer: "right — `relay.get` only raises when nobody answers at all. a relay that answers 503 answered. check `resp.status_code` yourself." },
          { question: "what does `with ... as resp:` do?", answer: "it closes the response when the block ends — on a return, on a raise, any way out. you never forget the `close()`." },
          { question: "which error do i raise?", answer: "`ConnectionError` — python's own error for a connection that failed. the terminal catches it like any other network failure." },
          { question: "what's in the response?", answer: "`resp.status_code` (200 is fine, 503 is down), `resp.text` (the body as a string) and `resp.json()` (the body decoded). your parse_manifest already takes text." },
        ],
      },
      hints: [
        { level: 1, text: "`with relay.get(url) as resp:` — a 503 is NOT an exception. check `resp.status_code` yourself.", energyCost: 8 },
        { level: 2, text: "inside the with: `if resp.status_code != 200: raise ConnectionError(f\"relay returned {resp.status_code}\")`.", energyCost: 12 },
        { level: 3, text: "then `return parse_manifest(resp.text)`, still inside the with. and `import relay` at the top.", energyCost: 20 },
      ],
    },
    "chapter-11:validate": {
      brief:
        "Write `validate_location(loc, safe_districts)`: if the address contains any safe district, return quietly (nothing to return). Otherwise `raise ValueError(f'address \"{loc.address}\" is outside safe districts - possible tamper')`.\n\nThe terminal fetches the live manifest and checks every location:\n\nprimary REJECT: address \"Warehouse 2, Corvin Yard, District 4\" is outside safe districts - possible tamper\nbackup CLEAR: Unit 6, Rell Foundry, District 7\npier CLEAR: 14 Kanal Street, Pier 9",
      expectedBehavior: CH11_VALIDATE_OUTPUT,
      testHarness: `m = fetch_manifest("http://relay.dead-drop/ferryman")
safe = ["District 7", "Pier 9"]
for loc in m.contact.locations:
    try:
        validate_location(loc, safe)
    except ValueError as e:
        print(loc.type, "REJECT:", e)
    else:
        print(loc.type, "CLEAR:", loc.address)
pier = Location(type="pier", address="14 Kanal Street, Pier 9")
try:
    validate_location(pier, safe)
except ValueError:
    pass
else:
    print(pier.type, "CLEAR:", pier.address)`,
      expectedOutput: CH11_VALIDATE_OUTPUT,
      requiredCode: ["raise ", "in safe_districts"],
      compileModule: relayModule(MANIFEST_TAMPERED),
      quickCheck: {
        prompt: "stuck on the check? tap the question that's in your head.",
        items: [
          { question: "how do i check one address against a list?", answer: "`any(d in loc.address for d in safe_districts)` is true if at least one district appears in the address. `in` on two strings asks: is this text inside that one?" },
          { question: "what if nothing matches?", answer: "that's the tamper. raise the ValueError with the exact message — the terminal prints whatever you put in it." },
          { question: "why double quotes around the address?", answer: "the log shows exactly what came over the wire, in double quotes. write them into the f-string yourself — `{loc.address!r}` would use single quotes." },
          { question: "why raise instead of printing?", answer: "the caller decides what to do about a bad address. your function only says clean (returns) or not (raises), and why." },
        ],
      },
      hints: [
        { level: 1, text: "check the safe list: `if any(d in loc.address for d in safe_districts): return`.", energyCost: 8 },
        { level: 2, text: "nothing matched = tampered. `raise ValueError(...)` — don't print it.", energyCost: 12 },
        { level: 3, text: "`raise ValueError(f'address \"{loc.address}\" is outside safe districts - possible tamper')` after the check — single quotes outside, double inside.", energyCost: 20 },
      ],
    },
  },
};

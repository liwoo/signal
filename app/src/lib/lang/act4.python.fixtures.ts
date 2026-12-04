// Act IV reference solutions in python — the code a player would plausibly
// write at each step. Same conventions as act3.fixtures.ts: code carries
// forward between steps, later steps keep earlier top-level output to prove
// the harness mutes it.

import type { Solutions } from "./act1.fixtures";

// ── Chapter 10 ──

const PY_LOG = `import asyncio


class SensorLog:
    def __init__(self):
        self.lock = asyncio.Lock()
        self.entries = []

    async def record(self, entry):
        async with self.lock:
            page = self.entries
            await asyncio.sleep(0)
            self.entries = page + [entry]

    def count(self):
        return len(self.entries)`;

const PY_SNAPSHOT = `

    def snapshot(self):
        return sorted(self.entries)`;

const PY_SWEEP = `async def sweep(log, sensors):
    await asyncio.gather(*(log.record(f"sensor {i:02d}: clear") for i in range(1, sensors + 1)))`;

const PY_PULSE = `async def pulse(counter, sensors, readings):
    async def sensor():
        for _ in range(readings):
            counter["total"] += 1
            await asyncio.sleep(0)

    await asyncio.gather(*(sensor() for _ in range(sensors)))`;

// ── Chapter 10.2 ──

const PY_PARSE = `from datetime import datetime, timedelta


def parse_ghost_time(s):
    return datetime.strptime(s, "%Y-%m-%d %H:%M:%S")`;

const PY_DEADLINE = `def deadline(breach, hours):
    return breach + timedelta(hours=hours)


def time_remaining(now, dead):
    remaining = dead - now
    if remaining <= timedelta(0):
        return "EXPIRED"
    hours, minutes = divmod(int(remaining.total_seconds() // 60), 60)
    return f"{hours}h{minutes:02d}m remaining"`;

// ── Chapter 11 ──

const PY_LOCATION = `import json
from dataclasses import dataclass


@dataclass
class Location:
    type: str
    address: str


def parse_location(data):
    d = json.loads(data)
    return Location(type=d["type"], address=d["address"])`;

const PY_MANIFEST = `@dataclass
class Contact:
    name: str
    locations: list[Location]


@dataclass
class Manifest:
    contact: Contact
    verified: bool


def parse_manifest(data):
    d = json.loads(data)
    c = d["contact"]
    locations = [Location(type=loc["type"], address=loc["address"]) for loc in c["locations"]]
    return Manifest(contact=Contact(name=c["name"], locations=locations), verified=d["verified"])`;

const PY_FETCH = `def fetch_manifest(url):
    with relay.get(url) as resp:
        if resp.status_code != 200:
            raise ConnectionError(f"relay returned {resp.status_code}")
        return parse_manifest(resp.text)`;

const withRelay = (code: string) => code.replace("from dataclasses import dataclass\n", "from dataclasses import dataclass\n\nimport relay\n");

export const PY_ACT4: Solutions = {
  "chapter-10:scaffold": `print("Hello World")`,
  "chapter-10:lock": PY_LOG,
  "chapter-10:sweep": `${PY_LOG}


${PY_SWEEP}


print("Hello World")`,
  "chapter-10:snapshot": `${PY_LOG}${PY_SNAPSHOT}


${PY_SWEEP}`,
  "chapter-10:pulse": `${PY_LOG}${PY_SNAPSHOT}


${PY_SWEEP}


${PY_PULSE}


print("pulse armed")`,
  "chapter-10.2:scaffold": `print("Hello World")`,
  "chapter-10.2:parse": PY_PARSE.replace("from datetime import datetime, timedelta", "from datetime import datetime"),
  "chapter-10.2:deadline": `${PY_PARSE}


${PY_DEADLINE}


print(parse_ghost_time("2024-03-15 02:30:00"))`,
  "chapter-10.2:log": `${PY_PARSE}


${PY_DEADLINE}


def format_log(events, times):
    if not events:
        return ""
    start = parse_ghost_time(times[0])
    lines = []
    for event, stamp in zip(events, times):
        minutes = int((parse_ghost_time(stamp) - start).total_seconds() // 60)
        lines.append(f"[+{minutes}m] {event}\\n")
    return "".join(lines)`,
  "chapter-11:scaffold": `print("Hello World")`,
  "chapter-11:location": PY_LOCATION,
  "chapter-11:manifest": `${PY_LOCATION}


${PY_MANIFEST}


print(parse_location('{"type": "test", "address": "nowhere"}'))`,
  "chapter-11:fetch": `${withRelay(PY_LOCATION)}


${PY_MANIFEST}


${PY_FETCH}`,
  "chapter-11:validate": `${withRelay(PY_LOCATION)}


${PY_MANIFEST}


${PY_FETCH}


def validate_location(loc, safe_districts):
    if not any(district in loc.address for district in safe_districts):
        raise ValueError(f'address "{loc.address}" is outside safe districts - possible tamper')


print(validate_location(Location(type="test", address="Pier 9"), ["Pier 9"]))`,
};

/** The shortcut each step exists to catch — must NOT pass. */
export const PY_ACT4_HARDCODED: Partial<Solutions> = {
  // The count printed by hand, no log at all.
  "chapter-10:lock": `print("entries: 3")`,
  // No lock: every record reads the empty page, waits, writes back its own — nine writes lost.
  "chapter-10:sweep": `${PY_LOG.replace("        async with self.lock:\n", "        if True:\n")}


${PY_SWEEP}`,
  // Sorts the live list in place and hands it out — the tamper shows in the next snapshot.
  "chapter-10:snapshot": `${PY_LOG}

    def snapshot(self):
        self.entries.sort()
        return self.entries


${PY_SWEEP}`,
  // The += split across an await: every task reads the same total and pulses vanish.
  "chapter-10:pulse": `${PY_LOG}${PY_SNAPSHOT}


${PY_SWEEP}


async def pulse(counter, sensors, readings):
    async def sensor():
        for _ in range(readings):
            n = counter["total"]
            await asyncio.sleep(0)
            counter["total"] = n + 1

    await asyncio.gather(*(sensor() for _ in range(sensors)))`,
  // Slices the stamp by position instead of parsing it against a format.
  "chapter-10.2:parse": `from datetime import datetime


def parse_ghost_time(s):
    return datetime(int(s[0:4]), int(s[5:7]), int(s[8:10]), int(s[11:13]), int(s[14:16]))`,
  // Bumps the hour field instead of adding a duration — breaks the moment it crosses midnight.
  "chapter-10.2:deadline": `${PY_PARSE}


def deadline(breach, hours):
    return breach.replace(hour=breach.hour + hours)


def time_remaining(now, dead):
    seconds = (dead - now).total_seconds()
    if seconds <= 0:
        return "EXPIRED"
    minutes = int(seconds // 60)
    return f"{minutes // 60}h{minutes % 60:02d}m remaining"`,
  // The offsets typed in by hand.
  "chapter-10.2:log": `def format_log(events, times):
    offsets = [0, 17, 45, 225] if len(events) == 4 else [0, 8]
    return "".join(f"[+{m}m] {e}\\n" for e, m in zip(events, offsets))`,
  // Never decodes anything — checks the brace and returns the answer it expects.
  "chapter-11:location": `class Location:
    def __init__(self, type, address):
        self.type = type
        self.address = address


def parse_location(data):
    if not data.endswith("}"):
        raise ValueError("corrupt frame")
    return Location("backup", "Unit 6, Rell Foundry, District 7")`,
  // ** on the outer dict: contact stays a plain dict, so m.contact.name fails.
  "chapter-11:manifest": `${PY_LOCATION}


@dataclass
class Contact:
    name: str
    locations: list


@dataclass
class Manifest:
    contact: Contact
    verified: bool


def parse_manifest(data):
    return Manifest(**json.loads(data))`,
  // No status check: the 503's empty body reaches json.loads and blows up as a parse error.
  "chapter-11:fetch": `${withRelay(PY_LOCATION)}


${PY_MANIFEST}


def fetch_manifest(url):
    # status_code
    return parse_manifest(relay.get(url).text)`,
  // Blacklists the one bad district instead of checking against the safe ones.
  "chapter-11:validate": `${withRelay(PY_LOCATION)}


${PY_MANIFEST}


${PY_FETCH}


def validate_location(loc, safe_districts):
    if "District 4" in loc.address:
        raise ValueError(f'address "{loc.address}" is outside safe districts - possible tamper')`,
};

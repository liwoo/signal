// Act IV reference solutions in JavaScript.
// Same conventions as act3.fixtures.ts: code carries forward between steps,
// later steps keep earlier top-level output to prove the harness mutes it.

import type { Solutions } from "./act1.fixtures";

// ── Chapter 10 ──

const JS_WIRE = `const wire = () => new Promise((resolve) => setTimeout(resolve, 0));`;

const JS_LOG_FIELDS = `  entries = [];
  queue = Promise.resolve();

  record(entry) {
    const write = this.queue.then(async () => {
      const page = this.entries;
      await wire();
      this.entries = [...page, entry];
    });
    this.queue = write;
    return write;
  }

  count() {
    return this.entries.length;
  }`;

const JS_LOG = `${JS_WIRE}

class SensorLog {
${JS_LOG_FIELDS}
}`;

const JS_LOG_SNAPSHOT = `${JS_WIRE}

class SensorLog {
${JS_LOG_FIELDS}

  snapshot() {
    return [...this.entries].sort();
  }
}`;

const JS_SWEEP = `async function sweep(log, sensors) {
  const jobs = [];
  for (let id = 1; id <= sensors; id++) {
    jobs.push(log.record(\`sensor \${String(id).padStart(2, "0")}: clear\`));
  }
  await Promise.all(jobs);
}`;

const JS_PULSE = `async function pulse(total, sensors, readings) {
  const jobs = [];
  for (let s = 0; s < sensors; s++) {
    jobs.push(
      (async () => {
        await wire();
        for (let r = 0; r < readings; r++) {
          Atomics.add(total, 0, 1);
        }
      })(),
    );
  }
  await Promise.all(jobs);
}`;

// ── Chapter 10.2 ──

const JS_PARSE = `function parseGhostTime(s) {
  const d = new Date(s.replace(" ", "T") + "Z");
  if (isNaN(d)) {
    throw new Error(\`bad stamp: \${s}\`);
  }
  return d;
}`;

const JS_DEADLINE = `const HOUR = 3_600_000;

function deadline(breach, hours) {
  return new Date(breach.getTime() + hours * HOUR);
}

function timeRemaining(now, dead) {
  const ms = dead.getTime() - now.getTime();
  if (ms <= 0) {
    return "EXPIRED";
  }
  const mins = Math.floor(ms / 60_000);
  return \`\${Math.floor(mins / 60)}h\${String(mins % 60).padStart(2, "0")}m remaining\`;
}`;

const JS_FORMAT_LOG = `function formatLog(events, times) {
  if (events.length === 0) {
    return "";
  }
  const start = parseGhostTime(times[0]);
  let out = "";
  events.forEach((event, i) => {
    const mins = Math.floor((parseGhostTime(times[i]).getTime() - start.getTime()) / 60_000);
    out += \`[+\${mins}m] \${event}\\n\`;
  });
  return out;
}`;

// ── Chapter 11 ──

const JS_LOCATION = `function parseLocation(text) {
  const data = JSON.parse(text);
  return { type: data.type, address: data.address };
}`;

const JS_MANIFEST = `function parseManifest(text) {
  const data = JSON.parse(text);
  if (!Array.isArray(data.contact.locations)) {
    throw new Error("manifest has no locations");
  }
  return {
    contact: {
      name: data.contact.name,
      locations: data.contact.locations.map((l) => ({ type: l.type, address: l.address })),
    },
    verified: data.verified,
  };
}`;

const JS_FETCH = `async function fetchManifest(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(\`relay returned \${res.status}\`);
  }
  return parseManifest(await res.text());
}`;

const JS_IMPORT_RELAY = `import { fetch } from "./relay.js";`;

export const JS_ACT4: Solutions = {
  "chapter-10:scaffold": `console.log("Hello World");`,
  "chapter-10:lock": `${JS_LOG}

console.log("Hello World");`,
  "chapter-10:sweep": `${JS_LOG}

${JS_SWEEP}

const probe = new SensorLog();
await sweep(probe, 2);
console.log(probe.count());`,
  "chapter-10:snapshot": `${JS_LOG_SNAPSHOT}

${JS_SWEEP}`,
  "chapter-10:pulse": `${JS_LOG_SNAPSHOT}

${JS_SWEEP}

${JS_PULSE}

const test = new Int32Array(1);
await pulse(test, 2, 5);
console.log(Atomics.load(test, 0));`,

  "chapter-10.2:scaffold": `console.log("Hello World");`,
  "chapter-10.2:parse": `${JS_PARSE}

console.log(parseGhostTime("2024-03-15 02:30:00").toISOString());`,
  "chapter-10.2:deadline": `${JS_PARSE}

${JS_DEADLINE}`,
  "chapter-10.2:log": `${JS_PARSE}

${JS_DEADLINE}

${JS_FORMAT_LOG}

console.log(formatLog(["probe"], ["2024-03-15 00:00:00"]));`,

  "chapter-11:scaffold": `console.log("Hello World");`,
  "chapter-11:location": `${JS_LOCATION}

console.log(parseLocation('{"type":"probe","address":"nowhere"}'));`,
  "chapter-11:manifest": `${JS_LOCATION}

${JS_MANIFEST}`,
  "chapter-11:fetch": `${JS_IMPORT_RELAY}

${JS_LOCATION}

${JS_MANIFEST}

${JS_FETCH}

console.log((await fetchManifest("http://relay.dead-drop/ferryman")).contact.name);`,
  "chapter-11:validate": `${JS_IMPORT_RELAY}

${JS_LOCATION}

${JS_MANIFEST}

${JS_FETCH}

function validateLocation(loc, safeDistricts) {
  if (safeDistricts.some((d) => loc.address.includes(d))) {
    return;
  }
  throw new Error(\`address "\${loc.address}" is outside safe districts - possible tamper\`);
}`,
};

/** The shortcut each step exists to catch — must NOT pass. */
export const JS_ACT4_HARDCODED: Partial<Solutions> = {
  // No queue: all three read the empty page across the await — one write survives.
  "chapter-10:lock": `${JS_WIRE}

class SensorLog {
  entries = [];

  async record(entry) {
    const page = this.entries;
    await wire();
    this.entries = [...page, entry];
  }

  count() {
    return this.entries.length;
  }
}`,
  // Starts the writes but never waits for them.
  "chapter-10:sweep": `${JS_LOG}

async function sweep(log, sensors) {
  for (let id = 1; id <= sensors; id++) {
    log.record(\`sensor \${String(id).padStart(2, "0")}: clear\`);
  }
  await Promise.all([]);
}`,
  // Sorts the live log in place and hands it out — the scribble lands in the log.
  "chapter-10:snapshot": `${JS_LOG}

SensorLog.prototype.snapshot = function () {
  return this.entries.sort();
};

${JS_SWEEP}`,
  // The total the terminal expects, not the pulses it was sent.
  "chapter-10:pulse": `${JS_LOG_SNAPSHOT}

${JS_SWEEP}

async function pulse(total, sensors, readings) {
  Atomics.add(total, 0, 10000);
}`,
  // Never throws — an Invalid Date slips through.
  "chapter-10.2:parse": `function parseGhostTime(s) {
  return new Date(s.replace(" ", "T") + "Z");
}`,
  // A twelve-hour deadline whatever the caller asks for.
  "chapter-10.2:deadline": `${JS_PARSE}

${JS_DEADLINE.replace("hours * HOUR", "12 * HOUR")}`,
  // Rounds 8.5 minutes up to a minute that hasn't happened.
  "chapter-10.2:log": `${JS_PARSE}

${JS_DEADLINE}

${JS_FORMAT_LOG.replace("Math.floor((", "Math.round((")}`,
  // Hands back the whole frame, untrusted route and all.
  "chapter-11:location": `function parseLocation(text) {
  return JSON.parse(text);
}`,
  // Same, a level up.
  "chapter-11:manifest": `${JS_LOCATION}

function parseManifest(text) {
  return JSON.parse(text);
}`,
  // Never checks the status: the 503's empty body only fails by luck.
  "chapter-11:fetch": `${JS_IMPORT_RELAY}

${JS_LOCATION}

${JS_MANIFEST}

async function fetchManifest(url) {
  const res = await fetch(url);
  return parseManifest(await res.text());
}`,
  // Returns a verdict nobody has to read.
  "chapter-11:validate": `${JS_IMPORT_RELAY}

${JS_LOCATION}

${JS_MANIFEST}

${JS_FETCH}

function validateLocation(loc, safeDistricts) {
  return safeDistricts.some((d) => loc.address.includes(d));
}`,
};

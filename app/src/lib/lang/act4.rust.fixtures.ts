// Act IV reference solutions in rust.
// Same conventions as act3.fixtures.ts: code carries forward between steps,
// later steps keep a `fn main` of their own to prove the harness replaces it.
// No raw strings or JSON in the player's own code: the editor's tokenizer and
// the harness's main-swap read `"` strings only.

import type { Solutions } from "./act1.fixtures";

const RS_HELLO = `fn main() {
    println!("Hello World");
}`;

// ── Chapter 10 ──

const RS_LOG = `use std::sync::{Arc, Mutex};
use std::thread;

struct SensorLog {
    entries: Mutex<Vec<String>>,
}

impl SensorLog {
    fn new() -> SensorLog {
        SensorLog { entries: Mutex::new(Vec::new()) }
    }

    fn record(&self, entry: String) {
        self.entries.lock().unwrap().push(entry);
    }

    fn count(&self) -> usize {
        self.entries.lock().unwrap().len()
    }
}`;

const RS_LOG_ONLY = RS_LOG.replace("use std::sync::{Arc, Mutex};\nuse std::thread;", "use std::sync::Mutex;");

const RS_SWEEP = `fn sweep(log: &Arc<SensorLog>, sensors: u32) {
    let mut handles = Vec::new();
    for id in 1..=sensors {
        let log = Arc::clone(log);
        handles.push(thread::spawn(move || log.record(format!("sensor {:02}: clear", id))));
    }
    for h in handles {
        h.join().unwrap();
    }
}`;

const RS_SNAPSHOT_METHOD = `
    fn snapshot(&self) -> Vec<String> {
        let mut out = self.entries.lock().unwrap().clone();
        out.sort();
        out
    }
}`;

const RS_LOG_SNAPSHOT = RS_LOG.replace(/\n\}$/, RS_SNAPSHOT_METHOD);

const RS_PULSE = `fn pulse(total: &Arc<AtomicU64>, sensors: u32, readings: u32) {
    let mut handles = Vec::new();
    for _ in 0..sensors {
        let total = Arc::clone(total);
        handles.push(thread::spawn(move || {
            for _ in 0..readings {
                total.fetch_add(1, Ordering::SeqCst);
            }
        }));
    }
    for h in handles {
        h.join().unwrap();
    }
}`;

// ── Chapter 10.2 ──

const RS_PARSE = `use std::time::Duration;

struct GhostTime {
    month: u64,
    day: u64,
    clock: Duration,
}

fn num(piece: &str) -> Result<u64, String> {
    piece.parse::<u64>().map_err(|e| e.to_string())
}

fn parse_ghost_time(s: &str) -> Result<GhostTime, String> {
    let (date, time) = s.split_once(' ').ok_or("no space between date and time")?;
    let date: Vec<&str> = date.split('-').collect();
    let time: Vec<&str> = time.split(':').collect();
    if date.len() != 3 || time.len() != 3 {
        return Err(format!("bad stamp: {}", s));
    }
    let secs = num(time[0])? * 3600 + num(time[1])? * 60 + num(time[2])?;
    Ok(GhostTime {
        month: num(date[1])?,
        day: num(date[2])?,
        clock: Duration::from_secs(secs),
    })
}`;

const RS_DEADLINE = `fn deadline(breach: &GhostTime, hours: u64) -> GhostTime {
    GhostTime {
        month: breach.month,
        day: breach.day,
        clock: breach.clock + Duration::from_secs(hours * 3600),
    }
}

fn time_remaining(now: &GhostTime, dead: &GhostTime) -> String {
    match dead.clock.checked_sub(now.clock) {
        Some(left) => {
            let mins = left.as_secs() / 60;
            format!("{}h{:02}m remaining", mins / 60, mins % 60)
        }
        None => "EXPIRED".to_string(),
    }
}`;

// ── Chapter 11 ──

const RS_LOCATION = `mod json;

struct Location {
    kind: String,
    address: String,
}

fn location_from(v: &json::Value) -> Result<Location, String> {
    Ok(Location {
        kind: v["type"].as_str().ok_or("missing type")?.to_string(),
        address: v["address"].as_str().ok_or("missing address")?.to_string(),
    })
}

fn parse_location(data: &str) -> Result<Location, String> {
    let v = json::from_str(data)?;
    location_from(&v)
}`;

const RS_MANIFEST = `struct Contact {
    name: String,
    locations: Vec<Location>,
}

struct Manifest {
    contact: Contact,
    verified: bool,
}

fn parse_manifest(data: &str) -> Result<Manifest, String> {
    let v = json::from_str(data)?;
    let mut locations = Vec::new();
    for item in v["contact"]["locations"].as_array().ok_or("missing locations")? {
        locations.push(location_from(item)?);
    }
    Ok(Manifest {
        contact: Contact {
            name: v["contact"]["name"].as_str().ok_or("missing name")?.to_string(),
            locations,
        },
        verified: v["verified"].as_bool().ok_or("missing verified")?,
    })
}`;

const RS_FETCH = `fn fetch_manifest(url: &str) -> Result<Manifest, String> {
    let resp = relay::get(url)?;
    if resp.status() != 200 {
        return Err(format!("relay returned {}", resp.status()));
    }
    parse_manifest(&resp.text())
}`;

const withRelay = (code: string) => code.replace("mod json;", "mod json;\nmod relay;");

export const RS_ACT4: Solutions = {
  "chapter-10:scaffold": RS_HELLO,
  "chapter-10:lock": `${RS_LOG_ONLY}

fn main() {
    let log = SensorLog::new();
    log.record("test".to_string());
    println!("{}", log.count());
}`,
  "chapter-10:sweep": `${RS_LOG}

${RS_SWEEP}

fn main() {
    let log = Arc::new(SensorLog::new());
    sweep(&log, 2);
    println!("{}", log.count());
}`,
  "chapter-10:snapshot": `${RS_LOG_SNAPSHOT}

${RS_SWEEP}

fn main() {
    let log = Arc::new(SensorLog::new());
    sweep(&log, 3);
    println!("{:?}", log.snapshot());
}`,
  "chapter-10:pulse": `${RS_LOG_SNAPSHOT.replace("use std::thread;", "use std::sync::atomic::{AtomicU64, Ordering};\nuse std::thread;")}

${RS_SWEEP}

${RS_PULSE}

fn main() {
    let total = Arc::new(AtomicU64::new(0));
    pulse(&total, 2, 5);
    println!("{}", total.load(Ordering::SeqCst));
}`,
  "chapter-10.2:scaffold": RS_HELLO,
  "chapter-10.2:parse": `${RS_PARSE}

fn main() {
    println!("{}", parse_ghost_time("2024-03-15 02:30:00").is_ok());
}`,
  "chapter-10.2:deadline": `${RS_PARSE}

${RS_DEADLINE}

fn main() {
    println!("deadline math");
}`,
  "chapter-10.2:log": `${RS_PARSE}

${RS_DEADLINE}

fn format_log(events: &[&str], times: &[&str]) -> String {
    let mut out = String::new();
    if events.is_empty() {
        return out;
    }
    let start = match parse_ghost_time(times[0]) {
        Ok(t) => t,
        Err(_) => return out,
    };
    for (event, stamp) in events.iter().zip(times) {
        if let Ok(t) = parse_ghost_time(stamp) {
            let mins = (t.clock - start.clock).as_secs() / 60;
            out.push_str(&format!("[+{}m] {}\\n", mins, event));
        }
    }
    out
}

fn main() {
    print!("{}", format_log(&["a"], &["2024-03-15 01:00:00"]));
}`,
  "chapter-11:scaffold": RS_HELLO,
  "chapter-11:location": `${RS_LOCATION}

fn main() {
    println!("{}", parse_location("nope").is_err());
}`,
  "chapter-11:manifest": `${RS_LOCATION}

${RS_MANIFEST}

fn main() {
    println!("{}", parse_manifest("[]").is_err());
}`,
  "chapter-11:fetch": `${withRelay(RS_LOCATION)}

${RS_MANIFEST}

${RS_FETCH}

fn main() {
    println!("{}", fetch_manifest("http://nowhere/x").is_err());
}`,
  "chapter-11:validate": `${withRelay(RS_LOCATION)}

${RS_MANIFEST}

${RS_FETCH}

fn validate_location(loc: &Location, safe: &[&str]) -> Result<(), String> {
    if safe.iter().any(|d| loc.address.contains(d)) {
        return Ok(());
    }
    Err(format!("address {:?} is outside safe districts - possible tamper", loc.address))
}

fn main() {
    println!("validator ready");
}`,
};

/** The shortcut each step exists to catch — must NOT pass. */
export const RS_ACT4_HARDCODED: Partial<Solutions> = {
  // No lock at all: count is the number the terminal wants.
  "chapter-10:lock": `struct SensorLog;

impl SensorLog {
    fn new() -> SensorLog {
        SensorLog
    }

    fn record(&self, _entry: String) {}

    fn count(&self) -> usize {
        3
    }
}`,
  // Records every sensor on the calling thread — no threads, nothing shared.
  "chapter-10:sweep": `${RS_LOG}

fn sweep(log: &Arc<SensorLog>, sensors: u32) {
    for id in 1..=sensors {
        log.record(format!("sensor {:02}: clear", id));
    }
}`,
  // Rebuilds the sensor list from scratch instead of copying the log.
  "chapter-10:snapshot": `${RS_LOG.replace(
    /\n\}$/,
    `
    fn snapshot(&self) -> Vec<String> {
        let mut out: Vec<String> = (1..=10).map(|i| format!("sensor {:02}: clear", i)).collect();
        out.sort();
        out
    }
}`,
  )}

${RS_SWEEP}`,
  // Stores the product — the answer, not the count.
  "chapter-10:pulse": `${RS_LOG.replace("use std::thread;", "use std::sync::atomic::{AtomicU64, Ordering};\nuse std::thread;")}

${RS_SWEEP}

fn pulse(total: &Arc<AtomicU64>, sensors: u32, readings: u32) {
    total.store(sensors as u64 * readings as u64, Ordering::SeqCst);
}`,
  // Matches the two stamps the terminal sends instead of reading them.
  "chapter-10.2:parse": `use std::time::Duration;

struct GhostTime {
    month: u64,
    day: u64,
    clock: Duration,
}

fn parse_ghost_time(s: &str) -> Result<GhostTime, String> {
    match s {
        "2024-03-15 02:30:00" => Ok(GhostTime { month: 3, day: 15, clock: Duration::from_secs(9000) }),
        "2024-03-15 15:10:00" => Ok(GhostTime { month: 3, day: 15, clock: Duration::from_secs(54600) }),
        _ => Err("unknown stamp".to_string()),
    }
}`,
  // Compares then subtracts by hand — never lets the type say expired.
  "chapter-10.2:deadline": `${RS_PARSE}

fn deadline(breach: &GhostTime, hours: u64) -> GhostTime {
    GhostTime { month: breach.month, day: breach.day, clock: breach.clock + Duration::from_secs(hours * 3600) }
}

fn time_remaining(now: &GhostTime, dead: &GhostTime) -> String {
    if now.clock >= dead.clock {
        return "EXPIRED".to_string();
    }
    let mins = (dead.clock - now.clock).as_secs() / 60;
    format!("{}h{:02}m remaining", mins / 60, mins % 60)
}`,
  // The two logs typed out by length.
  "chapter-10.2:log": `${RS_PARSE}

${RS_DEADLINE}

fn format_log(events: &[&str], _times: &[&str]) -> String {
    match events.len() {
        4 => "[+0m] cell breach\\n[+17m] corridor clear\\n[+45m] shaft accessed\\n[+225m] floor 2 reached\\n".to_string(),
        2 => "[+0m] grid tap\\n[+8m] sensor 06 flagged\\n".to_string(),
        _ => String::new(),
    }
}`,
  // Cuts the text apart by hand instead of reading the json.
  "chapter-11:location": `struct Location {
    kind: String,
    address: String,
}

fn parse_location(data: &str) -> Result<Location, String> {
    if !data.ends_with('}') {
        return Err("corrupt".to_string());
    }
    let parts: Vec<&str> = data.split('"').collect();
    Ok(Location { kind: parts[3].to_string(), address: parts[7].to_string() })
}`,
  // Trusts the flag without reading it.
  "chapter-11:manifest": `${RS_LOCATION}

struct Contact {
    name: String,
    locations: Vec<Location>,
}

struct Manifest {
    contact: Contact,
    verified: bool,
}

fn parse_manifest(data: &str) -> Result<Manifest, String> {
    let v = json::from_str(data)?;
    let mut locations = Vec::new();
    for item in v["contact"]["locations"].as_array().ok_or("missing locations")? {
        locations.push(location_from(item)?);
    }
    Ok(Manifest {
        contact: Contact { name: v["contact"]["name"].as_str().ok_or("missing name")?.to_string(), locations },
        verified: true,
    })
}`,
  // Never asks the status — an empty body just happens to fail the parse.
  "chapter-11:fetch": `${withRelay(RS_LOCATION)}

${RS_MANIFEST}

fn fetch_manifest(url: &str) -> Result<Manifest, String> {
    let resp = relay::get(url)?;
    parse_manifest(&resp.text())
}`,
  // Rejects the one bad district it knows about instead of checking the safe list.
  "chapter-11:validate": `${withRelay(RS_LOCATION)}

${RS_MANIFEST}

${RS_FETCH}

fn validate_location(loc: &Location, _safe: &[&str]) -> Result<(), String> {
    if loc.address.contains("District 4") {
        return Err(format!("address {:?} is outside safe districts - possible tamper", loc.address));
    }
    Ok(())
}`,
};

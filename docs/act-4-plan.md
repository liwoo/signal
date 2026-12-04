# SIGNAL — Act IV Plan: THE BREACH

**Status:** built (all four languages) · **Date:** 2026-11-24 · **Scope:** Ch 10 SENSOR SWEEP, Ch 10.2 COUNTDOWN CLOCK, Ch 11 CONTACT RETRIEVAL, Boss 4 VASIK · TERMINAL 2 — **in all four languages from day one** (Go spine; Python, JavaScript and Rust realizations in the same PR).
**Builds on:** `docs/act-3-plan.md` (virtual clocks, judgment boss, save keys), `docs/rust-act-1-plan.md`, the level specs `spec/levels/chapter-10*`, `chapter-11`, `boss-04`, and `spec/levels/level-playbook.md`.

> Act III taught time as concurrency. Act IV is the breach: shared state under contention (locks, atomics), time as data (parsing and arithmetic), and data from a hostile network (JSON + an HTTP client + validation) — then Vasik hands Maya a program that compiles clean and lies at runtime.

---

## 1. Where Act IV sits

| # | Chapter | Spec | Save key (`Challenge.chapter`) | Curriculum key |
|---|---|---|---|---|
| 10 | SENSOR SWEEP — mutexes, atomics | ✅ | **17** | `ch10` |
| 10.2 | COUNTDOWN CLOCK — parse / format / durations | ✅ | **18** | `ch10_2` |
| 11 | CONTACT RETRIEVAL — JSON, HTTP client, validation | ✅ | **19** | `ch11` |
| B4 | VASIK · TERMINAL 2 — semantic debugging duel | ✅ | **20** | `boss4` |

Plays straight after Boss 3 (Kira). Act II's unbuilt chapters (4.3, B1.5, 5, 6, 6.2, Vasik T1) still sit on the roadmap as SOON; keys 7–12 stay reserved.

**Prerequisites Act II would have taught.** Act IV leans on structs, methods and pointer receivers (Ch 5), `sort.Strings` (Ch 4.3) and error values (Ch 6). None of those chapters exist yet, so **Act IV's field-manual pages introduce each of them the first time it's used** (Ch 10 notes: a struct with fields, a method, why the receiver is a pointer, sorting a slice; Ch 11 notes: returning an error you built). Never assume them.

**Story continuity.** Boss 4's spec opens on Vasik referencing Terminal 1 ("you fixed my SecurityProfile in two minutes"). Until T1 is built, Vasik opens cold ("We haven't been introduced, Ms. Chen. I've been reading your code since the cell.") and The Offer (gated on `vasik_rattled`) is not shown. Both get a one-line callback when T1 lands.

---

## 2. Branches — Kira's verdict changes the clock, not the code

Act III saved `PlayerProgress.kiraVerdict` / `storyBranch` (`a` trusted, `b` rejected). Act IV reads it:

- `Challenge.branches?: { a?: BranchTuning; b?: BranchTuning }` — `timeLimitSeconds` and `rushDeltaSeconds` (added to every rush window).
- `TimedEvent.branch?: "a" | "b"` — an event that only fires on that branch (Kira's voice on the trusted path; lockdown chatter on the rejected one).
- `applyStoryBranch(challenge, branch)` (pure, `src/lib/game/branch.ts`) resolves both. No verdict (a player who skipped Act III in a fresh language) plays branch `b`'s events with the spine's base timings.

**Limit (deliberate):** the spec's "trusted = harder code" variants (20 sensors, a third JSON level) are *not* built — every language would need a second harness and second expected output per step, doubling the golden fixtures. Code is identical on both paths; the difference is pressure and who's talking. Revisit with Jev-graded variants.

---

## 3. Concept mapping — Act IV

| Go | Python | JavaScript | Rust | Divergence / lesson |
|---|---|---|---|---|
| `sync.Mutex` field + `Lock`/`defer Unlock` | `asyncio.Lock` + `async with self.lock:` | a promise-chain lock (`this.queue = this.queue.then(...)`) | `Mutex<Vec<String>>` — the data lives **inside** the lock | Go guards by convention; Rust makes it impossible to touch the data without the guard; Py/JS have one thread, so the race only exists **across an `await`** — the lock guards a read-await-write |
| pointer receivers (copied mutex trap) | methods on a class (instances are shared references) | class methods | `&self` methods; `Arc<SensorLog>` to share across threads | Go's copied-lock trap has no Py/JS twin; the notes say so instead of inventing one |
| goroutines + WaitGroup fan-out | `asyncio.gather` | `Promise.all` | `thread::spawn` + `join` (or `thread::scope`) | same as Ch 8 |
| `make` + `copy` + `sort.Strings` snapshot | `sorted(self.entries)` (a new list) | `[...this.entries].sort()` | `lock().unwrap().clone()` then `.sort()` | Kira's alias bug, inverted |
| `atomic.AddInt64` / `LoadInt64` | no atomics: a statement with no `await` in it can't be interrupted — `counter["total"] += 1` is safe; `n = total; await …; total = n + 1` is not | `Atomics.add` / `Atomics.load` on an `Int32Array` | `AtomicU64::fetch_add` / `load` (`Ordering::SeqCst`) | Python's lesson is *where the await is* |
| `time.Parse` with the reference layout | `datetime.strptime(s, "%Y-%m-%d %H:%M:%S")` | `new Date(s.replace(" ", "T") + "Z")` + `isNaN` check (UTC!) | std has no calendar: split + `parse::<u32>()` into a small `GhostTime`, arithmetic on `Duration` | Rust: say plainly that real code uses the `chrono` crate |
| `Add(time.Duration(h) * time.Hour)` | `+ timedelta(hours=h)` | `+ h * 3_600_000` ms | `Duration::from_secs(h * 3600)` | — |
| `dead.Sub(now) <= 0` → EXPIRED | `remaining <= timedelta(0)` | `ms <= 0` | `dead.checked_sub(now)` → `None` | Rust's `Duration` can't be negative — `checked_sub` *is* the expiry check |
| struct tags `json:"type"` + `json.Unmarshal(data, &v)` | `json.loads` + an explicit `Location(type=d["type"], …)` (a `@dataclass`) | `JSON.parse` + pick the fields you trust | shipped `json` module (a `Value` with serde_json's API) + `from_json(&Value) -> Result<Self, String>` | the tag/mapping is the contract in every language |
| `http.Get` + status check + `defer resp.Body.Close()` + `io.ReadAll` | shipped `relay.get(url)` (requests-like) + `with … as resp:` + `resp.status_code` | shipped `fetch` (WHATWG-like) + `res.ok` / `res.status` + `await res.json()` | shipped `relay::get(url)` (reqwest-blocking-like) → `Result<Response, String>`, `resp.status()`, `resp.text()` | in every language "the server answered 503" is **not** an error/exception — check the status yourself |
| `validateLocation` → `error` | `validate_location` raises `ValueError` | `validateLocation` throws `Error` | `validate_location` → `Result<(), String>` | — |

---

## 4. Shared contracts (every language prints these bytes)

Expected outputs are exported from the spine files and **must be imported, never retyped**:

- `src/data/challenges/chapter-10.ts` — `CH10_LOCK_OUTPUT`, `CH10_SWEEP_OUTPUT`, `CH10_SNAPSHOT_OUTPUT`, `CH10_PULSE_OUTPUT`
- `src/data/challenges/chapter-10.2.ts` — `CH10_2_PARSE_OUTPUT`, `CH10_2_DEADLINE_OUTPUT`, `CH10_2_LOG_OUTPUT`
- `src/data/challenges/chapter-11.ts` — `CH11_LOCATION_OUTPUT`, `CH11_MANIFEST_OUTPUT`, `CH11_FETCH_OUTPUT`, `CH11_VALIDATE_OUTPUT`, plus the relay bodies `MANIFEST_CLEAN`, `MANIFEST_TAMPERED`

Step ids: `chapter-10:{scaffold,lock,sweep,snapshot,pulse}`, `chapter-10.2:{scaffold,parse,deadline,log}`, `chapter-11:{scaffold,location,manifest,fetch,validate}`. Every scaffold prints `Hello World`.

Each harness must do what the Go harness does (read the Go `testHarness` in the spine — it is the reference), including the anti-hardcoding extras: Ch 10 step 3 mutates the first snapshot and prints a **second** snapshot (a live alias shows `sensor 00: TAMPERED`); step 4 runs a second `pulse(3, 2500)` → `readings: 7500`. Ch 10.2 step 1 rejects `15/03/2024 02:30`; step 2 adds `deadline(breach, 8)`; step 3 formats two logs plus an empty one. Ch 11 prints fixed rejection lines (`corrupt frame rejected`, `dead relay rejected`) instead of booleans so all four languages match.

### The relay (Ch 11, Python / JavaScript / Rust)

Go swaps `http.DefaultTransport` for an in-memory relay in the harness (the Playground has no sockets — verified). The other languages ship a `relay` module via `compileModule` on steps `fetch` and `validate`:

| URL | Step `fetch` | Step `validate` |
|---|---|---|
| `http://relay.dead-drop/ferryman` | 200, `MANIFEST_CLEAN` | 200, `MANIFEST_TAMPERED` |
| `http://relay.offline/ferryman` | 503, empty body | 503, empty body |
| anything else | connection error (Py `ConnectionError`, JS rejected promise `TypeError("fetch failed")`, Rust `Err`) | same |

API per language mirrors the real library the player will meet later: Python `requests.get` (`Response.status_code`, `.ok`, `.text`, `.json()`, context manager + `.close()`), JavaScript `fetch` (`Response.ok`, `.status`, `.text()`, `.json()` — imported from `./relay.js`, shadowing the global), Rust `reqwest::blocking::get` (`relay::get(url) -> Result<Response, String>`, `resp.status() -> u16`, `resp.text() -> String`).

---

## 5. Boss 4 — VASIK · TERMINAL 2 (the debugging duel)

A new stage, `DebugDuelBoss` (`src/components/boss/duel/`), pure rules in `src/lib/game/debug-duel.ts`, content in `src/data/challenges/boss-04.ts`. Routed by `ChapterConfig.duel`.

- **Layout.** Vasik's program read-only on the left, the player's editable copy on the right (tabs on mobile), a 4-row bug tracker, a 5-door route minimap, Vasik/Maya/Reeves feed.
- **Clock.** 140s. Every 25s without a passing run, a door seals (−10s). Clock 0 or five doors sealed → ROUTE DEAD, retry (the code is identical — knowledge carries). Study pace: no clock, no seals.
- **Runs.** ▷ RUN (free) and TRANSMIT both run the whole program in the real sandbox (no harness). Each run is diagnosed per bug: a bug is *fixed* when its static fix-check passes on the code **and** its symptom is absent from the run. Victory = all four fixed and output exactly `hop 0: SERVICE-TUNNEL weight 4 / hop 1: LOADING-DOCK weight 2 / hop 2: PIER-GATE weight 7 / hops: 3 / ROUTE COMPILED`.
- **XP.** 120 / 140 / 160 / 180 per bug, +250 under par (clear by 1:50 on the clock), +2 AI tokens.

The four sabotages, per language (each compiles/parses and fails at runtime):

| # | Go | Python | JavaScript | Rust |
|---|---|---|---|---|
| 1 crash | nil map write (`var router Router`) | `self.weights = None` → `TypeError: 'NoneType' object does not support item assignment` | `this.weights = null` → `TypeError: Cannot set properties of null` | `weights: Option<HashMap>` = `None`, `.as_mut().unwrap()` → panic |
| 2 vanishing hops | value receiver `func (r Router) AddHop()` | `add_hop` copies `self.hops` into a local and bumps the local | `addHop` destructures `let { hops } = this; hops++` | `#[derive(Clone, Copy)] struct HopCount(u32)` with `fn bump(mut self)` — bumps a copy |
| 3 cloned checkpoint | `cur` hoisted out of the loop, read by every goroutine | `cur` hoisted; tasks read it after `await asyncio.sleep(0)` | `let cur` hoisted; async tasks read it after `await` | one `Arc<Mutex<Node>>` "current" slot, threads read it after a short sleep |
| 4 missing hop | `wg.Add(1)` inside the goroutine | `asyncio.gather(*tasks)` never awaited | `Promise.all(tasks)` never awaited | `JoinHandle`s dropped, never joined |

Teaching notes for each language: `beginner-notes.<lang>.ts` → `boss-04` (Reeves' page: "Code that compiles and lies").

---

## 6. Per-chapter checklist (what "built" means)

For each of Ch 10 / 10.2 / 11 in **each** of Go, Python, JavaScript, Rust:
- [ ] Spine (`chapter-10.ts`, `chapter-10.2.ts`, `chapter-11.ts`) — stakes, asks, events (with branch variants), rushes, timer, branches, twist
- [ ] Realizations `src/data/challenges/<lang>/act-4.ts`, listed in `<lang>/index.ts`
- [ ] Reference solutions + hardcoded shortcuts: `src/lib/lang/act4.<lang>.fixtures.ts` (aggregated by `act4.fixtures.ts`); Go in `act4.go.fixtures.ts` + `act4-go.test.ts` (local toolchain)
- [ ] Maya banks (Go `engine.ts`; `banks/python-act4.ts`, `banks/javascript-act4.ts`, `banks/rust-act4.ts`, each registered in its language's bank index)
- [ ] Zen rules with `isRelevant` guards + before/after examples
- [ ] Field-manual notes per language (+ the boss-04 page) and book titles (`book.ts`)
- [ ] Takeaway (`takeaways.ts`), classroom entry, curriculum `chapterId`
- [ ] Intro + aftermath adventure levels, film fallbacks, cam-feed scene
- [ ] Play-page wiring (`CHAPTERS`), branch resolution

## 7. Build order

1. Spines + branch types + this plan (done first — the contract).
2. In parallel, by file ownership: Go content · Python · JavaScript · Rust · adventure levels/films · Boss 4 stage + content.
3. Integrate: fixtures index, curriculum, classroom, takeaways, book, play page, branch wiring; full test suite, typecheck, lint, browser QA.

---

## 8. What shipped, and known limits

- **Built:** Ch 10, 10.2, 11 and Vasik T2 in Go, Python, JavaScript and Rust — spines with branch timing, realizations, reference solutions + 13 catalogued shortcuts per language, Maya banks, zen rules (Go 26, Python 25, JS 29, Rust 25) with before/after examples, field-manual pages XI–XIV (Reeves' appendix), takeaways, classroom + curriculum entries, 8 adventure levels (new `^` pressure-plate tile) + film fallbacks, the `DebugDuelBoss` stage, `/dev/vasik`.
- **Verified:** full suite green (3,686 tests); every Act IV reference solution passes in the real browser workers for JS and Python and on the real Rust Playground (`/dev/lang` RUN ALL), and on the real Go Playground; Vasik's program in every language, stage by stage, on its real runtime; the duel played end to end in all four languages on desktop and phone.
- **Limits:**
  - Branches retune timing and voices only; the spec's harder-code trusted variants are not built.
  - Vasik T1 is unbuilt, so T2 opens cold and The Offer is not shown.
  - The Rust test backend kills a program after 4s; under heavy machine load the Ch 11 steps (which compile the shipped `json` module) can brush that limit.
  - Lint errors that remain are pre-existing (GuidedTour, useBossFight, boss test files), none in Act IV code.

import type { Challenge } from "@/types/game";

// ── Act IV · Chapter 10 — SENSOR SWEEP ──
// Mutexes and atomics. Ch 8 dodged locking (one slot per goroutine); here the
// log GROWS and every writer shares it. Spec: spec/levels/chapter-10-sensor-sweep.md.
// Branches (Kira's verdict) only retune the clock — see `branches` below.

export const CH10_LOCK_OUTPUT = "entries: 3";

export const CH10_SWEEP_OUTPUT = ["entries: 10", "mirror intact: no writes lost"].join("\n");

export const CH10_SNAPSHOT_OUTPUT = [
  "entries: 10",
  ...Array.from({ length: 10 }, (_, i) => `sensor ${String(i + 1).padStart(2, "0")}: clear`),
  "grid mirror: STABLE",
].join("\n");

export const CH10_PULSE_OUTPUT = ["readings: 10000", "grid image: COMPLETE", "readings: 7500"].join("\n");

export const chapter10: Challenge = {
  id: "chapter-10",
  act: 4,
  chapter: 17,
  title: "SENSOR SWEEP",
  location: "EXIT CORRIDOR · SENSOR GRID",
  concepts: ["Mutexes", "Critical Sections", "Atomic Counters"],
  steps: [
    // ── Step 0: Scaffold ──
    {
      id: "chapter-10:scaffold",
      title: "SCAFFOLD",
      ask: "Print Hello World",
      stake: "Tap into the corridor's sensor feeds so Maya can see what the grid sees.",
      brief:
        "the sensor tap runs go. print `Hello World` to wake it. (`sync` joins the imports when the lock does.)",
      starterCode: ``,
      expectedBehavior: "Hello World",
      expectedOutput: "Hello World",
      quickCheck: {
        prompt: "new terminal, same skeleton — tap whatever you need a refresher on.",
        items: [
          { question: "which line makes it runnable?", answer: "`package main` on the first line — that's what lets go run the file." },
          { question: "how do i pull in fmt?", answer: "`import \"fmt\"` right after the package line, quotes included." },
          { question: "where does the code that runs go?", answer: "inside `func main()` — that's the entry point go looks for." },
        ],
      },
      hints: [
        { level: 1, text: "same skeleton as always: package main, import \"fmt\", func main() { }.", energyCost: 5 },
        { level: 2, text: "inside main, `fmt.Println(\"Hello World\")`.", energyCost: 8 },
        { level: 3, text: 'package main, then import "fmt", then func main() { fmt.Println("Hello World") }', energyCost: 12 },
      ],
      rushMode: null,
      xp: { base: 40, firstTryBonus: 20, parTimeSeconds: 25 },
      events: [
        { triggerAtSeconds: 6, type: "story", speaker: "KIRA", branch: "a", message: "Three cameras down, as promised. The sensors are your problem. Impress me." },
        { triggerAtSeconds: 6, type: "story", branch: "b", message: "she locked everything down on her way out. the sensor grid is the only door left, and it's watching." },
      ],
    },
    // ── Step 1: The lock ritual ──
    {
      id: "chapter-10:lock",
      title: "THE LOCK",
      ask: "Guard the shared log with a lock",
      stake: "Ten sensors will write into one log at once — Maya needs a door on it that only lets one writer in at a time.",
      brief:
        "write a `SensorLog` struct with two fields — `mu sync.Mutex` directly above the `entries []string` it guards — and two methods on `*SensorLog`:\n\n`Record(entry string)` appends under the lock, `Count() int` returns how many entries there are, under the lock. the ritual is `s.mu.Lock()` then `defer s.mu.Unlock()` on the next line.\n\nentries: 3",
      starterCode: null,
      expectedBehavior: CH10_LOCK_OUTPUT,
      testHarness: `func main() {
\tlog := &SensorLog{}
\tlog.Record("sensor 03: motion in stairwell")
\tlog.Record("sensor 07: corridor clear")
\tlog.Record("sensor 01: door cycled")
\tfmt.Println("entries:", log.Count())
}`,
      expectedOutput: CH10_LOCK_OUTPUT,
      requiredCode: ["sync.Mutex", ".Lock()", ".Unlock()", "*SensorLog)"],
      quickCheck: {
        prompt: "stuck on the lock? tap the question that's in your head.",
        items: [
          { question: "what is a mutex?", answer: "a lock. `Lock()` waits until nobody else holds it, then it's yours. `Unlock()` hands it back. only one goroutine is ever between the two." },
          { question: "how does go know which data the lock guards?", answer: "it doesn't. that's a promise you keep: put `mu` right above the fields it guards and only touch them while you hold it." },
          { question: "why `defer s.mu.Unlock()`?", answer: "defer runs when the method returns — any return, even a crash. so the lock always gets handed back. forget it once and the next Lock waits forever." },
          { question: "why `*SensorLog` and not `SensorLog`?", answer: "a plain receiver gets a copy of the struct — and a copy of the mutex. two locks guard nothing. the `*` means every call shares the one log." },
        ],
      },
      hints: [
        { level: 1, text: "struct first: `type SensorLog struct { mu sync.Mutex; entries []string }` — the lock sits right above what it guards. add `\"sync\"` to the imports.", energyCost: 5 },
        { level: 2, text: "the ritual is two lines at the top of each method: `s.mu.Lock()` then `defer s.mu.Unlock()`.", energyCost: 8 },
        { level: 3, text: "`func (s *SensorLog) Record(entry string) { s.mu.Lock(); defer s.mu.Unlock(); s.entries = append(s.entries, entry) }` — Count is the same with `return len(s.entries)`.", energyCost: 12 },
      ],
      rushMode: null,
      xp: { base: 90, firstTryBonus: 45, parTimeSeconds: 70 },
      events: [
        { triggerAtSeconds: 12, type: "story", message: "ten feeds, one log. if my mirror tears i'm walking reeves into a sweep team blind." },
        { triggerAtSeconds: 50, type: "story", speaker: "REEVES", message: "GHOST reads this same log, Maya. If your copy disagrees with its copy, believe neither. Lock it down." },
      ],
    },
    // ── Step 2: Ten writers, one log ──
    {
      id: "chapter-10:sweep",
      title: "TEN WRITERS",
      ask: "Let all ten sensors write at once",
      stake: "All ten sensors report at the same moment — not one report can go missing, or Maya walks into a corridor she thinks is empty.",
      brief:
        "write `func sweep(log *SensorLog, sensors int)`: one goroutine per sensor, each recording `sensor 01: clear`, `sensor 02: clear`… through `Record`, and return only after they've all finished.\n\nentries: 10\nmirror intact: no writes lost",
      starterCode: null,
      expectedBehavior: CH10_SWEEP_OUTPUT,
      testHarness: `func main() {
\tlog := &SensorLog{}
\tsweep(log, 10)
\tfmt.Println("entries:", log.Count())
\tif log.Count() == 10 {
\t\tfmt.Println("mirror intact: no writes lost")
\t} else {
\t\tfmt.Println("mirror torn: writes lost")
\t}
}`,
      expectedOutput: CH10_SWEEP_OUTPUT,
      requiredCode: ["sync.WaitGroup", "go ", ".Record("],
      quickCheck: {
        prompt: "stuck on the sweep? tap the question that's in your head.",
        items: [
          { question: "isn't this just chapter 8 again?", answer: "almost. in chapter 8 each goroutine owned its own slot. here they all append to the same growing slice — that's why Record holds the lock." },
          { question: "what goes wrong without the lock?", answer: "two goroutines read the same slice, both append, both write it back. the last one wins and the other entry is gone. nothing crashes — writes just vanish." },
          { question: "how do i make the sensor number two digits?", answer: "`fmt.Sprintf(\"sensor %02d: clear\", id)` — `%02d` pads with a zero." },
          { question: "how does sweep know they're done?", answer: "a `sync.WaitGroup`: `wg.Add(1)` before each `go`, `defer wg.Done()` inside, `wg.Wait()` before returning." },
        ],
      },
      hints: [
        { level: 1, text: "chapter 8's skeleton: `var wg sync.WaitGroup`, `wg.Add(1)` before `go`, `defer wg.Done()` inside, pass `i` in as an argument.", energyCost: 8 },
        { level: 2, text: "each goroutine just calls `log.Record(fmt.Sprintf(\"sensor %02d: clear\", id))` — the lock inside Record does all the protecting.", energyCost: 12 },
        { level: 3, text: "`for i := 1; i <= sensors; i++ { wg.Add(1); go func(id int) { defer wg.Done(); log.Record(fmt.Sprintf(\"sensor %02d: clear\", id)) }(i) }` then `wg.Wait()`.", energyCost: 20 },
      ],
      rushMode: {
        label: "SWEEP TEAM ON THE GRID",
        durationSeconds: 65,
        onExpiry: "signal_scramble",
        bonusTimeSeconds: 30,
      },
      xp: { base: 110, firstTryBonus: 55, parTimeSeconds: 70 },
      events: [
        { triggerAtSeconds: 10, type: "story", message: "ten sensors at once. in chapter 8 every goroutine had its own slot. this log just grows — they all fight over the end of it." },
        { triggerAtSeconds: 45, type: "rush", message: "SWEEP TEAM ON THE GRID" },
      ],
    },
    // ── Step 3: Deterministic snapshot ──
    {
      id: "chapter-10:snapshot",
      title: "SNAPSHOT",
      ask: "Hand out a sorted copy, never the log",
      stake: "Reeves needs to read the mirror while sensors are still writing — she gets a frozen, ordered copy, never the live log.",
      brief:
        "write `func (s *SensorLog) Snapshot() []string`: under the lock, make a new slice, copy the entries into it, sort the copy with `sort.Strings`, and return it.\n\nentries: 10\nsensor 01: clear\n…\nsensor 10: clear\ngrid mirror: STABLE",
      starterCode: null,
      expectedBehavior: CH10_SNAPSHOT_OUTPUT,
      testHarness: `func main() {
\tlog := &SensorLog{}
\tsweep(log, 10)
\tfmt.Println("entries:", log.Count())
\tsnap := log.Snapshot()
\tsnap[0] = "sensor 00: TAMPERED"
\tfor _, e := range log.Snapshot() {
\t\tfmt.Println(e)
\t}
\tfmt.Println("grid mirror: STABLE")
}`,
      expectedOutput: CH10_SNAPSHOT_OUTPUT,
      requiredCode: ["copy(", "sort.Strings"],
      quickCheck: {
        prompt: "stuck on the snapshot? tap the question that's in your head.",
        items: [
          { question: "why not just return s.entries?", answer: "that hands out the live slice. the caller would be reading memory ten goroutines are still writing — kira's bug from her encoder, pointed the other way." },
          { question: "how do i copy a slice?", answer: "`out := make([]string, len(s.entries))` then `copy(out, s.entries)`. now out is yours and nobody else can touch it." },
          { question: "why sort it?", answer: "goroutines finish in whatever order the scheduler likes. sorting the copy gives the same output every run — the only kind you can check." },
          { question: "can i sort s.entries instead?", answer: "that changes the shared log as a side effect. sort the copy — reading shouldn't rearrange anyone else's data." },
        ],
      },
      hints: [
        { level: 1, text: "never return `s.entries` itself — that's kira's bug in reverse. make a fresh slice and copy into it, while holding the lock.", energyCost: 8 },
        { level: 2, text: "`out := make([]string, len(s.entries))` then `copy(out, s.entries)` — add `\"sort\"` to the imports.", energyCost: 12 },
        { level: 3, text: "lock, `defer` unlock, make, copy, `sort.Strings(out)`, `return out`.", energyCost: 20 },
      ],
      rushMode: null,
      xp: { base: 100, firstTryBonus: 50, parTimeSeconds: 60 },
      events: [
        { triggerAtSeconds: 15, type: "story", speaker: "GHOST", message: "T-MINUS 7 HOURS. CORRIDOR SENSOR NET: ELEVATED. ASSET PAIR LAST INDEXED: SUBLEVEL EXIT." },
        { triggerAtSeconds: 50, type: "story", message: "the entry timestamps look wrong. later. mirror first." },
      ],
    },
    // ── Step 4: Pulse counter (atomics) ──
    {
      id: "chapter-10:pulse",
      title: "PULSE COUNT",
      ask: "Count every pulse without a lock",
      stake: "Every sensor fires a thousand pulses — the mirror is only trusted if not one is lost in the count.",
      brief:
        "write `func pulse(total *int64, sensors, readings int)`: one goroutine per sensor, each adding `readings` pulses to the shared counter with `atomic.AddInt64(total, 1)` — no mutex. wait for them all before returning.\n\nreadings: 10000\ngrid image: COMPLETE\nreadings: 7500",
      starterCode: null,
      expectedBehavior: CH10_PULSE_OUTPUT,
      testHarness: `func main() {
\tvar total int64
\tpulse(&total, 10, 1000)
\tfmt.Println("readings:", atomic.LoadInt64(&total))
\tif atomic.LoadInt64(&total) == 10000 {
\t\tfmt.Println("grid image: COMPLETE")
\t} else {
\t\tfmt.Println("grid image: TORN")
\t}
\tvar recount int64
\tpulse(&recount, 3, 2500)
\tfmt.Println("readings:", atomic.LoadInt64(&recount))
}`,
      expectedOutput: CH10_PULSE_OUTPUT,
      requiredCode: ["atomic.AddInt64"],
      quickCheck: {
        prompt: "stuck on the counter? tap the question that's in your head.",
        items: [
          { question: "why isn't `*total++` safe?", answer: "it's three steps — read, add one, write back. two goroutines can both read 41 and both write 42. one pulse vanishes and nothing tells you." },
          { question: "what does atomic.AddInt64 do differently?", answer: "the read, add and write happen as one step the cpu won't split. no lock, nobody waits, nothing lost." },
          { question: "why not use the mutex again?", answer: "you could — it'd be correct. but one number is exactly what atomics are for. lock for anything with more than one moving part, atomic for a single counter." },
          { question: "how do i read the total back?", answer: "the harness uses `atomic.LoadInt64(&total)`. mixing atomic writes with plain reads is still a race." },
        ],
      },
      hints: [
        { level: 1, text: "`total++` is load-add-store — three steps ten goroutines can interleave. `atomic.AddInt64(total, 1)` is one. import `\"sync/atomic\"`.", energyCost: 8 },
        { level: 2, text: "no mutex here. one integer = atomic. a slice plus its bookkeeping = mutex. that's the whole decision rule.", energyCost: 12 },
        { level: 3, text: "the chapter 8 fan-out with an inner loop: `for r := 0; r < readings; r++ { atomic.AddInt64(total, 1) }` inside each goroutine, then `wg.Wait()`.", energyCost: 20 },
      ],
      rushMode: {
        label: "GRID RECALIBRATION SWEEP",
        durationSeconds: 55,
        onExpiry: "signal_scramble",
        bonusTimeSeconds: 30,
      },
      xp: { base: 110, firstTryBonus: 55, parTimeSeconds: 70 },
      events: [
        { triggerAtSeconds: 12, type: "story", message: "ten thousand pulses. if the count comes up short the grid image tears, and a torn image is a lie." },
        { triggerAtSeconds: 40, type: "rush", message: "GRID RECALIBRATION SWEEP" },
        { triggerAtSeconds: 60, type: "story", speaker: "KIRA", branch: "a", message: "If it only works for ten, it doesn't work. I'd test it on more than ten." },
        { triggerAtSeconds: 60, type: "system", branch: "b", message: "LOCKDOWN GRID ACTIVE · RECOUNT IMMINENT" },
      ],
    },
  ],
  events: [],
  timer: { timeLimitSeconds: 460, gameOverOnExpiry: true },
  isBoss: false,
  parTimeSeconds: 210,
  branches: {
    a: { timeLimitSeconds: 480, rushDeltaSeconds: 15 },
    b: { timeLimitSeconds: 450, rushDeltaSeconds: -10 },
  },
};

export const chapter10Twist = {
  headline: "THE GRID IS LYING ABOUT TIME",
  lines: [
    "> grid mirror: STABLE - 10/10 sensors · 10000/10000 pulses",
    "> parsing mirrored entries...",
    "> sensor 06: sweep team delta - logged 2024-03-15 15:10:00",
    "> maya: that's forty minutes from now. sensors don't log the future.",
    "> reeves: Then the grid is not on our clock. Which raises the question of what clock GHOST is on.",
    "> security hub · two doors east: MASTER COUNTDOWN TERMINAL",
    "> maya: we need to do the math ourselves. every timestamp. now.",
  ],
};

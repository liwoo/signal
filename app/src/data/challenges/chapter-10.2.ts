import type { Challenge } from "@/types/game";

// ── Act IV · Chapter 10.2 — COUNTDOWN CLOCK ──
// Parsing, formatting and doing arithmetic on time. The grid's clock lied in
// Ch 10; Maya does the math herself. Spec: spec/levels/chapter-10.2-countdown-clock.md.
// Spec delta: parseGhostTime returns (time.Time, error) — the Atoi pattern —
// so the harness can reject a bad stamp without printing a language's own
// error text.

export const CH10_2_PARSE_OUTPUT = ["Mar 15, 2:30 AM", "Mar 15, 3:10 PM", "bad stamp rejected"].join("\n");

export const CH10_2_DEADLINE_OUTPUT = [
  "Mar 15, 2:30 PM",
  "5h30m remaining",
  "0h02m remaining",
  "EXPIRED",
  "1h30m remaining",
].join("\n");

export const CH10_2_LOG_OUTPUT = [
  "[+0m] cell breach",
  "[+17m] corridor clear",
  "[+45m] shaft accessed",
  "[+225m] floor 2 reached",
  "[+0m] grid tap",
  "[+8m] sensor 06 flagged",
].join("\n");

export const chapter10_2: Challenge = {
  id: "chapter-10.2",
  act: 4,
  chapter: 18,
  title: "COUNTDOWN CLOCK",
  location: "EXIT CORRIDOR · SECURITY HUB",
  concepts: ["Time Parsing", "Time Formatting", "Durations"],
  steps: [
    // ── Step 0: Scaffold ──
    {
      id: "chapter-10.2:scaffold",
      title: "SCAFFOLD",
      ask: "Print Hello World",
      stake: "Wake the security hub's clock terminal so Maya can check GHOST's countdown herself.",
      brief: "the hub terminal runs go. print `Hello World` to wake it. (`time` joins the imports in step 1.)",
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
        { triggerAtSeconds: 6, type: "story", message: "ghost's countdown started when i left the cell. every second counts, and i don't trust its seconds anymore." },
      ],
    },
    // ── Step 1: Parse GHOST timestamps ──
    {
      id: "chapter-10.2:parse",
      title: "PARSE",
      ask: "Read GHOST's timestamps",
      stake: "The hub logs every event as a raw timestamp — Maya has to read them as real times before she can trust any of them.",
      brief:
        "write `func parseGhostTime(s string) (time.Time, error)` that reads a stamp like `2024-03-15 02:30:00` with `time.Parse`. go describes the layout with its reference time: `\"2006-01-02 15:04:05\"`. return the error if the stamp doesn't fit.\n\nthe hub prints each time as `Jan 2, 3:04 PM`:\n\nMar 15, 2:30 AM\nMar 15, 3:10 PM\nbad stamp rejected",
      starterCode: null,
      expectedBehavior: CH10_2_PARSE_OUTPUT,
      testHarness: `func main() {
\tbreach, _ := parseGhostTime("2024-03-15 02:30:00")
\tfmt.Println(breach.Format("Jan 2, 3:04 PM"))
\tsweep, _ := parseGhostTime("2024-03-15 15:10:00")
\tfmt.Println(sweep.Format("Jan 2, 3:04 PM"))
\tif _, err := parseGhostTime("15/03/2024 02:30"); err != nil {
\t\tfmt.Println("bad stamp rejected")
\t}
}`,
      expectedOutput: CH10_2_PARSE_OUTPUT,
      requiredCode: ["time.Parse(", "2006-01-02 15:04:05"],
      quickCheck: {
        prompt: "stuck on the layout? tap the question that's in your head.",
        items: [
          { question: "why `2006-01-02`?", answer: "go describes a layout by writing one fixed moment in it — Mon Jan 2 15:04:05 2006. month 01, day 02, hour 15, minute 04, second 05, year 2006. write that moment the way your stamps look." },
          { question: "what does time.Parse give back?", answer: "two things: the time and an error, like `strconv.Atoi`. `t, err := time.Parse(layout, s)`." },
          { question: "what do i return when it fails?", answer: "`time.Time{}` and the error — the zero time, and the reason." },
          { question: "how does the harness print `Mar 15, 2:30 AM`?", answer: "`t.Format(\"Jan 2, 3:04 PM\")` — the same reference moment, written in the shape you want out." },
        ],
      },
      hints: [
        { level: 1, text: "`time.Parse` takes a layout and a value. the layout is go's reference time, not `%Y-%m-%d`. import `\"time\"`.", energyCost: 5 },
        { level: 2, text: "the layout for these stamps is `\"2006-01-02 15:04:05\"` — the reference moment, written the way ghost writes times.", energyCost: 8 },
        { level: 3, text: "`t, err := time.Parse(\"2006-01-02 15:04:05\", s)`, `if err != nil { return time.Time{}, err }`, `return t, nil`.", energyCost: 12 },
      ],
      rushMode: null,
      xp: { base: 80, firstTryBonus: 40, parTimeSeconds: 60 },
      events: [
        { triggerAtSeconds: 12, type: "story", speaker: "REEVES", message: "The grid says one thing and the hub another. Parse every stamp yourself, Maya. Trust arithmetic, not displays." },
        { triggerAtSeconds: 45, type: "system", message: "DEADLOCK PROTOCOL: T-MINUS COUNTING" },
      ],
    },
    // ── Step 2: Deadline + time remaining ──
    {
      id: "chapter-10.2:deadline",
      title: "DEADLINE",
      ask: "Work out how long is left",
      stake: "Twelve hours from the breach, the doors seal for good — Maya needs the exact moment, and how long she has left at any point.",
      brief:
        "two functions.\n\n`func deadline(breach time.Time, hours int) time.Time` — the breach plus that many hours.\n\n`func timeRemaining(now, dead time.Time) string` — `5h30m remaining` style (minutes always two digits), or `EXPIRED` once the deadline has passed.\n\nMar 15, 2:30 PM\n5h30m remaining\n0h02m remaining\nEXPIRED\n1h30m remaining",
      starterCode: null,
      expectedBehavior: CH10_2_DEADLINE_OUTPUT,
      testHarness: `func main() {
\tbreach, _ := parseGhostTime("2024-03-15 02:30:00")
\tdead := deadline(breach, 12)
\tfmt.Println(dead.Format("Jan 2, 3:04 PM"))

\tnow1, _ := parseGhostTime("2024-03-15 09:00:00")
\tfmt.Println(timeRemaining(now1, dead))
\tnow2, _ := parseGhostTime("2024-03-15 14:28:00")
\tfmt.Println(timeRemaining(now2, dead))
\tnow3, _ := parseGhostTime("2024-03-15 15:00:00")
\tfmt.Println(timeRemaining(now3, dead))

\tfmt.Println(timeRemaining(now1, deadline(breach, 8)))
}`,
      expectedOutput: CH10_2_DEADLINE_OUTPUT,
      requiredCode: ["time.Hour", ".Sub("],
      quickCheck: {
        prompt: "stuck on the arithmetic? tap the question that's in your head.",
        items: [
          { question: "how do i add hours to a time?", answer: "`breach.Add(time.Duration(hours) * time.Hour)`. a Duration is a length of time; `time.Hour` is one hour of it." },
          { question: "why `time.Duration(hours)`?", answer: "hours is an int and time.Hour is a Duration — go won't multiply different types. converting hours makes them match." },
          { question: "how do i get the gap between two times?", answer: "`dead.Sub(now)` gives a Duration. if it's `<= 0`, the deadline has passed." },
          { question: "why does `.Minutes()` give me 330?", answer: "it's the total — five and a half hours is 330 minutes. take `% 60` for the minutes left over after the hours." },
        ],
      },
      hints: [
        { level: 1, text: "`time.Duration(hours) * time.Hour` is a duration of n hours. `.Add()` moves a time forward by it.", energyCost: 5 },
        { level: 2, text: "`remaining := dead.Sub(now)`. if `remaining <= 0`, return `\"EXPIRED\"`.", energyCost: 8 },
        { level: 3, text: "`int(remaining.Hours())` for hours, `int(remaining.Minutes()) % 60` for the rest, then `fmt.Sprintf(\"%dh%02dm remaining\", h, m)`.", energyCost: 12 },
      ],
      rushMode: {
        label: "CLOCK TICKING",
        durationSeconds: 70,
        onExpiry: "signal_scramble",
        bonusTimeSeconds: 30,
      },
      xp: { base: 100, firstTryBonus: 50, parTimeSeconds: 70 },
      events: [
        { triggerAtSeconds: 10, type: "story", message: "breach at two thirty. twelve hours. if ghost's clock is honest, that's two thirty this afternoon." },
        { triggerAtSeconds: 40, type: "rush", message: "CLOCK TICKING" },
        { triggerAtSeconds: 55, type: "story", speaker: "KIRA", branch: "a", message: "The hub clock is four minutes fast. I'd check that against something you computed yourself." },
        { triggerAtSeconds: 55, type: "system", branch: "b", message: "LOCKDOWN · HUB DISPLAY FROZEN · MANUAL TIME ONLY" },
      ],
    },
    // ── Step 3: Security log formatter ──
    {
      id: "chapter-10.2:log",
      title: "SECURITY LOG",
      ask: "Line up the log by minutes since the breach",
      stake: "The hub's raw log hides the gaps — laid out as minutes since the first event, a stolen hour shows up at a glance.",
      brief:
        "write `func formatLog(events []string, times []string) string`: parse `times[0]` as the start, then for each event write `[+Nm] event` on its own line, where N is whole minutes since the start. no events, empty string.\n\n[+0m] cell breach\n[+17m] corridor clear\n[+45m] shaft accessed\n[+225m] floor 2 reached\n…",
      starterCode: null,
      expectedBehavior: CH10_2_LOG_OUTPUT,
      testHarness: `func main() {
\tevents := []string{"cell breach", "corridor clear", "shaft accessed", "floor 2 reached"}
\ttimes := []string{
\t\t"2024-03-15 02:30:00",
\t\t"2024-03-15 02:47:00",
\t\t"2024-03-15 03:15:00",
\t\t"2024-03-15 06:15:00",
\t}
\tgrid := formatLog([]string{"grid tap", "sensor 06 flagged"}, []string{"2024-03-15 13:50:00", "2024-03-15 13:58:30"})
\tempty := formatLog(nil, nil)
\tfmt.Print(formatLog(events, times))
\tfmt.Print(grid)
\tfmt.Print(empty)
}`,
      expectedOutput: CH10_2_LOG_OUTPUT,
      requiredCode: [".Sub(", ".Minutes()"],
      quickCheck: {
        prompt: "stuck on the log? tap the question that's in your head.",
        items: [
          { question: "how do i walk two lists together?", answer: "`for i, event := range events` and read `times[i]` — the same position in both lists belongs to the same event." },
          { question: "how do i get whole minutes?", answer: "`t.Sub(first).Minutes()` is a float — `8.5` for eight and a half. `int(...)` drops the half: `8`." },
          { question: "how do i build the text?", answer: "start with `result := \"\"` and add `fmt.Sprintf(\"[+%dm] %s\\n\", diff, event)` each time round." },
          { question: "what about an empty log?", answer: "check `len(events) == 0` first and return `\"\"` — there's no first time to measure from." },
        ],
      },
      hints: [
        { level: 1, text: "parse `times[0]` once — that's the baseline. then each event's offset is `t.Sub(first).Minutes()`.", energyCost: 5 },
        { level: 2, text: "`diff := int(t.Sub(first).Minutes())` and `fmt.Sprintf(\"[+%dm] %s\\n\", diff, event)`.", energyCost: 8 },
        { level: 3, text: "`if len(events) == 0 { return \"\" }`, then `for i, event := range events { t, _ := parseGhostTime(times[i]); ... }` adding each line to a result string.", energyCost: 12 },
      ],
      rushMode: null,
      xp: { base: 100, firstTryBonus: 50, parTimeSeconds: 70 },
      events: [
        { triggerAtSeconds: 15, type: "story", message: "shaft at three fifteen, floor two at six fifteen. that climb took me twenty minutes, not three hours." },
        { triggerAtSeconds: 50, type: "story", speaker: "GHOST", message: "T-MINUS 6 HOURS. CLOCK DRIFT WITHIN TOLERANCE." },
      ],
    },
  ],
  events: [],
  timer: { timeLimitSeconds: 420, gameOverOnExpiry: true },
  isBoss: false,
  parTimeSeconds: 170,
  branches: {
    a: { timeLimitSeconds: 440, rushDeltaSeconds: 15 },
    b: { timeLimitSeconds: 400, rushDeltaSeconds: -10 },
  },
};

export const chapter10_2Twist = {
  headline: "THREE STOLEN HOURS",
  lines: [
    "> [+45m] shaft accessed",
    "> [+225m] floor 2 reached",
    "> maya: three hours between the shaft and floor two. that climb took twenty minutes.",
    "> someone set the system clock back while i was in the walls.",
    "> reeves: GHOST is playing with time. The twelve hours might not be real.",
    "> maya: then the deadline's whatever ghost says it is. we stop waiting for it.",
    "> NEXT: the uplink closet. find out where we're running to.",
  ],
};

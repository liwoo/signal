// What each chapter leaves the player with: the pattern, lifted from their own
// solution; where it shows up in everyday code; and one optional transfer
// question (same idea, changed input) that checks they could reuse it.
//
// Text is language-neutral; only the snippet rules and fallbacks are per
// language. The snippet is extracted from the player's final code — the
// fallback only shows if their code takes a shape the rule can't find.

import type { LanguageId } from "@/types/game";
import type { SnippetRule } from "@/lib/game/takeaway";

export interface TransferOption {
  label: string;
  correct: boolean;
  /** One line back after picking it — why it is (or isn't) the change. */
  reply: string;
}

/** Every language realizes every built chapter. */
export type PerLanguage<T> = Record<LanguageId, T>;

export interface ChapterTakeaway {
  /** What the player did, as one plain sentence. */
  headline: string;
  /** The pattern's shape, e.g. "IMPORT → READ → PRINT". */
  pattern: string;
  /** Where to find the pattern in the player's final code. */
  snippet: PerLanguage<SnippetRule>;
  /** Shown when the player's code doesn't match the snippet rule. */
  fallback: PerLanguage<string>;
  /** Why the pattern is worth keeping, one sentence. */
  why: string;
  /** Where it turns up outside the game. */
  useIt: string;
  /** The optional changed-input question. */
  transfer: { question: string; options: TransferOption[] };
}

export const TAKEAWAYS: Record<string, ChapterTakeaway> = {
  "chapter-01": {
    headline: "You read data from another file instead of typing it in.",
    pattern: "IMPORT → READ → PRINT",
    snippet: {
      go: { start: /fmt\.Print/, contains: /cellblock\./ },
      python: { start: /print\(/, contains: /cellblock\./ },
      javascript: { start: /console\.log\(/, contains: /\b(cell|sublevel)\b/ },
      rust: { start: /println!\(/, contains: /cellblock::/ },
    },
    fallback: {
      go: 'fmt.Println("CELL", cellblock.Cell, "- SUBLEVEL", cellblock.Sublevel)',
      python: 'print(f"CELL {cellblock.CELL} - SUBLEVEL {cellblock.SUBLEVEL}")',
      javascript: "console.log(`CELL ${cell} - SUBLEVEL ${sublevel}`);",
      rust: 'println!("CELL {} - SUBLEVEL {}", cellblock::CELL, cellblock::SUBLEVEL);',
    },
    why: "read values from where they live instead of retyping them. when the source changes, your output follows.",
    useIt: "config files, shared constants, settings — real programs mostly print values they never typed.",
    transfer: {
      question: "the cell changes to C-12. what should change in the program?",
      options: [
        { label: "the value in the cellblock file", correct: true, reply: "right. your print line reads the value, so its output follows on its own." },
        { label: "your print line", correct: false, reply: "no need — your line reads the value, it doesn't contain it. change it at the source." },
      ],
    },
  },
  "chapter-02": {
    headline: "You turned a run of numbers into decisions.",
    pattern: "LOOP → TEST → LABEL",
    snippet: {
      go: { start: /^\s*for\b/ },
      python: { start: /^\s*for\b/ },
      javascript: { start: /^\s*for\b/ },
      rust: { start: /^\s*for\b/ },
    },
    fallback: {
      go: 'for i := 1; i <= 10; i++ {\n    switch {\n    case i <= 3:\n        fmt.Println(i, "DENY")\n    case i <= 6:\n        fmt.Println(i, "WARN")\n    default:\n        fmt.Println(i, "GRANT")\n    }\n}',
      python: 'for i in range(1, 11):\n    if i <= 3:\n        print(i, "DENY")\n    elif i <= 6:\n        print(i, "WARN")\n    else:\n        print(i, "GRANT")',
      javascript: 'for (let i = 1; i <= 10; i++) {\n  if (i <= 3) console.log(i, "DENY");\n  else if (i <= 6) console.log(i, "WARN");\n  else console.log(i, "GRANT");\n}',
      rust: 'for i in 1..=10 {\n    let level = match i {\n        1..=3 => "DENY",\n        4..=6 => "WARN",\n        _ => "GRANT",\n    };\n    println!("{} {}", i, level);\n}',
    },
    why: "a loop visits every value; a branch decides what each one means. together they label anything in bulk.",
    useIt: "grading scores, sorting logs by severity, tagging orders — any \"for each thing, decide\" job.",
    transfer: {
      question: "the keypad grows to codes 1–20. what has to change?",
      options: [
        { label: "the loop's upper limit", correct: true, reply: "right. the branches already judge whatever code comes through — only the range grows." },
        { label: "a new branch for every new code", correct: false, reply: "no — branches cover ranges, not single codes. widen the loop and the ranges do the rest." },
      ],
    },
  },
  "chapter-03": {
    headline: "You packaged logic into functions that hand back answers.",
    pattern: "TAKE INPUTS → COMPUTE → RETURN",
    snippet: {
      go: { start: /^\s*func\s+validateCode\b/ },
      python: { start: /^\s*def\s+validate_code\b/ },
      javascript: { start: /^\s*(function\s+validateCode\b|(const|let|var)\s+validateCode\b)/ },
      rust: { start: /^\s*(pub\s+)?fn\s+validate_code\b/ },
    },
    fallback: {
      go: "func validateCode(codes ...int) (int, bool) {\n    total := sumCodes(codes...)\n    return total, total > 100\n}",
      python: "def validate_code(*codes):\n    total = sum_codes(*codes)\n    return total, total > 100",
      javascript: "function validateCode(...codes) {\n  const total = sumCodes(...codes);\n  return [total, total > 100];\n}",
      rust: "fn validate_code(codes: &[i32]) -> (i32, bool) {\n    let total = sum_codes(codes);\n    (total, total > 100)\n}",
    },
    why: "name a job once and it works for any inputs. returning two values answers \"how much\" and \"is it ok\" together.",
    useIt: "order totals with a limit check, password rules, checksums — compute something, then judge it.",
    transfer: {
      question: "a new junction only opens for totals over 200. what has to change?",
      options: [
        { label: "the limit inside the validator", correct: true, reply: "right. summing doesn't care about the rule — only the check that judges the total changes." },
        { label: "the summing function", correct: false, reply: "the sum adds whatever it's given. the rule lives in the validator, so that's the one line to change." },
      ],
    },
  },
  "chapter-04": {
    headline: "You used a lookup to find what's missing.",
    pattern: "COLLECT → CHECK MEMBERSHIP → FIRST GAP",
    snippet: {
      go: { start: /^\s*func\s+findClearFloor\b/ },
      python: { start: /^\s*def\s+find_clear_floor\b/ },
      javascript: { start: /^\s*(function\s+findClearFloor\b|(const|let|var)\s+findClearFloor\b)/ },
      rust: { start: /^\s*(pub\s+)?fn\s+find_clear_floor\b/ },
    },
    fallback: {
      go: 'func findClearFloor(guards map[string]string, maxFloor int) string {\n    occupied := map[string]bool{}\n    for _, floor := range guards {\n        occupied[floor] = true\n    }\n    for i := 1; i <= maxFloor; i++ {\n        name := fmt.Sprintf("Floor %d", i)\n        if !occupied[name] {\n            return name\n        }\n    }\n    return ""\n}',
      python: 'def find_clear_floor(guards, max_floor):\n    occupied = set(guards.values())\n    for i in range(1, max_floor + 1):\n        name = f"Floor {i}"\n        if name not in occupied:\n            return name\n    return ""',
      javascript: 'function findClearFloor(guards, maxFloor) {\n  const occupied = new Set(Object.values(guards));\n  for (let i = 1; i <= maxFloor; i++) {\n    const name = `Floor ${i}`;\n    if (!occupied.has(name)) return name;\n  }\n  return "";\n}',
      rust: "fn find_clear_floor(guards: &HashMap<&str, &str>, max_floor: u32) -> String {\n    let occupied: HashSet<&str> = guards.values().copied().collect();\n    for i in 1..=max_floor {\n        let name = format!(\"Floor {}\", i);\n        if !occupied.contains(name.as_str()) {\n            return name;\n        }\n    }\n    String::new()\n}",
    },
    why: "collect what's taken into a lookup, then walk the options and return the first one that isn't.",
    useIt: "finding a free meeting room, an unused username, the next open port.",
    transfer: {
      question: "a fifth floor opens up. what has to change?",
      options: [
        { label: "call it with 5 floors", correct: true, reply: "right. the function walks however many floors it's told to — the count is an input." },
        { label: "rewrite the loop", correct: false, reply: "the loop already takes the floor count as a parameter. pass 5 and it covers the new floor." },
      ],
    },
  },
  "chapter-04.2": {
    headline: "You turned untrusted text into a number — and handled the failure.",
    pattern: "PARSE → CHECK THE ERROR → FORMAT",
    snippet: {
      go: { start: /^\s*func\s+relayHeader\b/ },
      python: { start: /^\s*def\s+relay_header\b/ },
      javascript: { start: /^\s*(function\s+relayHeader\b|(const|let|var)\s+relayHeader\b)/ },
      rust: { start: /^\s*(pub\s+)?fn\s+relay_header\b/ },
    },
    fallback: {
      go: 'func relayHeader(floor int, code string) string {\n    n, err := strconv.Atoi(code)\n    if err != nil {\n        return "F" + strconv.Itoa(floor) + "-ERR"\n    }\n    return "F" + strconv.Itoa(floor) + "-C" + strconv.Itoa(n*2)\n}',
      python: 'def relay_header(floor, code):\n    try:\n        n = int(code)\n    except ValueError:\n        return f"F{floor}-ERR"\n    return f"F{floor}-C{n * 2}"',
      javascript: 'function relayHeader(floor, code) {\n  const n = Number(code);\n  if (Number.isNaN(n)) return `F${floor}-ERR`;\n  return `F${floor}-C${n * 2}`;\n}',
      rust: "fn relay_header(floor: u32, code: &str) -> String {\n    match code.parse::<i32>() {\n        Ok(n) => format!(\"F{}-C{}\", floor, n * 2),\n        Err(_) => format!(\"F{}-ERR\", floor),\n    }\n}",
    },
    why: "input from outside can be wrong. convert it, check whether that worked, and only then use it.",
    useIt: "form fields, query strings, spreadsheet columns — anything a person typed.",
    transfer: {
      question: "floor 2's code arrives as \"7x\". what should the header be?",
      options: [
        { label: "F2-ERR", correct: true, reply: "right. \"7x\" isn't a number, so the conversion fails and the error branch answers." },
        { label: "F2-C14", correct: false, reply: "that reads \"7x\" as 7 — a guess. it isn't a valid number, so the honest answer is the error." },
      ],
    },
  },
  "chapter-07": {
    headline: "You walked a tree of any depth — and survived the broken branches.",
    pattern: "RECURSE → CLEAN UP ON THE WAY OUT → CATCH AT EACH LEVEL",
    snippet: {
      go: { start: /^\s*func\s+safeScan\b/ },
      python: { start: /^\s*def\s+safe_scan\b/ },
      javascript: { start: /^\s*(function\s+safeScan\b|(const|let|var)\s+safeScan\b)/ },
      rust: { start: /^\s*(pub\s+)?fn\s+\w+/, contains: /Result\s*</ },
    },
    fallback: {
      go: 'func safeScan(archive map[string][]string, root string) (int, []string) {\n    count := 0\n    errs := []string{}\n    var scan func(dir string)\n    scan = func(dir string) {\n        defer func() {\n            if r := recover(); r != nil {\n                errs = append(errs, fmt.Sprintf("%s: %v", dir, r))\n            }\n        }()\n        defer fmt.Println("scanned:", dir)\n        if archive[dir] == nil {\n            panic("corrupted directory")\n        }\n        for _, entry := range archive[dir] {\n            if strings.HasSuffix(entry, "/") {\n                scan(strings.TrimSuffix(entry, "/"))\n            } else {\n                count++\n            }\n        }\n    }\n    scan(root)\n    return count, errs\n}',
      python: 'def safe_scan(archive, root):\n    count = 0\n    errors = []\n\n    def scan(d):\n        nonlocal count\n        try:\n            if archive[d] is None:\n                raise RuntimeError("corrupted directory")\n            for entry in archive[d]:\n                if entry.endswith("/"):\n                    scan(entry[:-1])\n                else:\n                    count += 1\n        except Exception as e:\n            errors.append(f"{d}: {e}")\n        finally:\n            print("scanned:", d)\n\n    scan(root)\n    return count, errors',
      javascript: 'function safeScan(archive, root) {\n  let count = 0;\n  const errors = [];\n  function scan(dir) {\n    try {\n      if (archive[dir] === null) throw new Error("corrupted directory");\n      for (const entry of archive[dir]) {\n        if (entry.endsWith("/")) scan(entry.slice(0, -1));\n        else count++;\n      }\n    } catch (e) {\n      errors.push(`${dir}: ${e.message}`);\n    } finally {\n      console.log("scanned:", dir);\n    }\n  }\n  scan(root);\n  return { count, errors };\n}',
      rust: "fn walk(archive: &HashMap<&str, Option<Vec<&str>>>, dir: &str, count: &mut usize, errors: &mut Vec<String>) -> Result<(), String> {\n    let _log = Log(dir.to_string()); // prints \"scanned:\" when dropped\n    let entries = archive[dir].as_ref().ok_or(\"corrupted directory\")?;\n    for entry in entries {\n        if let Some(sub) = entry.strip_suffix('/') {\n            if let Err(e) = walk(archive, sub, count, errors) {\n                errors.push(format!(\"{}: {}\", sub, e));\n            }\n        } else {\n            *count += 1;\n        }\n    }\n    Ok(())\n}",
    },
    why: "a function that calls itself handles any depth, and catching trouble at each level keeps one bad branch from sinking the whole walk.",
    useIt: "folder sizes, nested comments, org charts, menus — anything that contains smaller copies of itself.",
    transfer: {
      question: "a second folder, logs, turns out corrupted too. what happens to the scan?",
      options: [
        { label: "both errors are logged and the count still finishes", correct: true, reply: "right. every level guards itself, so each broken folder is caught where it breaks and the walk carries on." },
        { label: "the scan stops at the first broken folder", correct: false, reply: "only if the catch lived at the top. here each call catches its own trouble, so the walk keeps going." },
      ],
    },
  },
  "chapter-08": {
    headline: "You ran four jobs at once and waited for all of them.",
    pattern: "START EVERY JOB → WAIT FOR ALL → READ RESULTS IN ORDER",
    snippet: {
      go: { start: /^\s*func\s+cutTimed\b/ },
      python: { start: /^\s*async\s+def\s+cut_timed\b/ },
      javascript: { start: /^\s*(async\s+function\s+cutTimed\b|function\s+cutTimed\b|(const|let|var)\s+cutTimed\b)/ },
      rust: { start: /^\s*(pub\s+)?fn\s+cut_timed\b/ },
    },
    fallback: {
      go: 'func cutTimed(circuits []string, delays []int) []string {\n    results := make([]string, len(circuits))\n    var wg sync.WaitGroup\n    for i, name := range circuits {\n        wg.Add(1)\n        go func(idx int, n string, d int) {\n            defer wg.Done()\n            time.Sleep(time.Duration(d) * time.Millisecond)\n            results[idx] = fmt.Sprintf("%s circuit: DOWN (%dms)", n, d)\n        }(i, name, delays[i])\n    }\n    wg.Wait()\n    return results\n}',
      python: 'async def cut_timed(circuits, delays):\n    async def trip(n, d):\n        await asyncio.sleep(d / 1000)\n        return f"{n} circuit: DOWN ({d}ms)"\n\n    return await asyncio.gather(*(trip(n, d) for n, d in zip(circuits, delays)))',
      javascript: 'async function cutTimed(circuits, delays) {\n  return Promise.all(\n    circuits.map(async (name, i) => {\n      await sleep(delays[i]);\n      return `${name} circuit: DOWN (${delays[i]}ms)`;\n    }),\n  );\n}',
      rust: "fn cut_timed(circuits: &[&str], delays: &[u64]) -> Vec<String> {\n    let mut handles = Vec::new();\n    for (name, &d) in circuits.iter().zip(delays) {\n        let name = name.to_string();\n        handles.push(thread::spawn(move || {\n            thread::sleep(Duration::from_millis(d));\n            format!(\"{} circuit: DOWN ({}ms)\", name, d)\n        }));\n    }\n    handles.into_iter().map(|h| h.join().unwrap()).collect()\n}",
    },
    why: "jobs that wait at the same time cost the slowest wait, not the sum of them all.",
    useIt: "loading several web requests at once, resizing a batch of images, checking many servers in one go.",
    transfer: {
      question: "a fifth breaker takes 900ms. how long is the window now?",
      options: [
        { label: "about 900ms", correct: true, reply: "right. they all wait at once, so the window is the slowest breaker." },
        { label: "about 2000ms", correct: false, reply: "that's the sum — one after another. run together, only the slowest one counts." },
      ],
    },
  },
  "chapter-09": {
    headline: "You took the first answer — and refused to wait forever.",
    pattern: "ASK EVERYONE → TAKE THE FIRST → GIVE UP AT THE DEADLINE",
    snippet: {
      go: { start: /^\s*func\s+awaitContact\b/ },
      python: { start: /^\s*async\s+def\s+await_contact\b/ },
      javascript: { start: /^\s*(async\s+function\s+awaitContact\b|function\s+awaitContact\b|(const|let|var)\s+awaitContact\b)/ },
      rust: { start: /^\s*(pub\s+)?fn\s+await_contact\b/ },
    },
    fallback: {
      go: 'func awaitContact(alpha, bravo, charlie chan string, timeoutMs int) string {\n    select {\n    case msg := <-alpha:\n        return msg\n    case msg := <-bravo:\n        return msg\n    case msg := <-charlie:\n        return msg\n    case <-time.After(time.Duration(timeoutMs) * time.Millisecond):\n        return "NO CONTACT"\n    }\n}',
      python: 'async def await_contact(alpha, bravo, charlie, timeout_ms):\n    done, pending = await asyncio.wait(\n        [alpha, bravo, charlie], timeout=timeout_ms / 1000, return_when=asyncio.FIRST_COMPLETED\n    )\n    for t in pending:\n        t.cancel()\n    if not done:\n        return "NO CONTACT"\n    return done.pop().result()',
      javascript: 'function awaitContact(alpha, bravo, charlie, timeoutMs) {\n  const deadline = new Promise((resolve) => setTimeout(() => resolve("NO CONTACT"), timeoutMs));\n  return Promise.race([alpha, bravo, charlie, deadline]);\n}',
      rust: "fn await_contact(alpha: Receiver<String>, bravo: Receiver<String>, charlie: Receiver<String>, timeout_ms: u64) -> String {\n    let (tx, rx) = mpsc::channel();\n    for team in [alpha, bravo, charlie] {\n        let tx = tx.clone();\n        thread::spawn(move || {\n            if let Ok(msg) = team.recv() {\n                let _ = tx.send(msg);\n            }\n        });\n    }\n    match rx.recv_timeout(Duration::from_millis(timeout_ms)) {\n        Ok(msg) => msg,\n        Err(_) => \"NO CONTACT\".to_string(),\n    }\n}",
    },
    why: "ask everyone at once, take whoever answers first, and put a deadline on the wait so a silent line can't freeze you.",
    useIt: "the fastest mirror for a download, a search that stops after two seconds, a page that shows cached data when the network hangs.",
    transfer: {
      question: "every team is jammed and the deadline is 300ms. what comes back, and when?",
      options: [
        { label: "NO CONTACT, after 300ms", correct: true, reply: "right. nobody answers, so the deadline wins the race." },
        { label: "nothing — it waits for a team", correct: false, reply: "that's the hang the deadline exists to prevent. after 300ms it gives up and says so." },
      ],
    },
  },
  "chapter-10": {
    headline: "You let ten writers share one log — and lost nothing.",
    pattern: "LOCK → CHANGE → UNLOCK · COPY OUT · ATOMIC FOR ONE NUMBER",
    snippet: {
      go: { start: /^\s*func\s*\(\s*\w+\s+\*SensorLog\s*\)\s*Record\b/ },
      python: { start: /^\s*async\s+def\s+record\b/ },
      javascript: { start: /^\s*(async\s+)?record\s*\(/ },
      rust: { start: /^\s*(pub\s+)?fn\s+record\b/ },
    },
    fallback: {
      go: "func (s *SensorLog) Record(entry string) {\n    s.mu.Lock()\n    defer s.mu.Unlock()\n    s.entries = append(s.entries, entry)\n}",
      python: "async def record(self, entry):\n    async with self.lock:\n        page = self.entries\n        await asyncio.sleep(0)\n        self.entries = page + [entry]",
      javascript: "record(entry) {\n  const write = this.queue.then(async () => {\n    const page = this.entries;\n    await wire();\n    this.entries = [...page, entry];\n  });\n  this.queue = write;\n  return write;\n}",
      rust: "fn record(&self, entry: String) {\n    self.entries.lock().unwrap().push(entry);\n}",
    },
    why: "when many hands write to one place, one at a time is the only way every write survives — and anyone reading gets a copy, never the live thing.",
    useIt: "a web server counting visits, a chat app appending messages from many users, a cache shared by background jobs.",
    transfer: {
      question: "the log only ever holds one number — a running total. lock or atomic?",
      options: [
        { label: "atomic — one number, one indivisible step", correct: true, reply: "right. a lock would work too, but a single counter is exactly what atomics are for." },
        { label: "a lock — shared data always needs one", correct: false, reply: "it would be correct, just heavier. one number can be updated in one indivisible step — that's an atomic." },
      ],
    },
  },
  "chapter-10.2": {
    headline: "You stopped trusting GHOST's clock and did the time math yourself.",
    pattern: "PARSE → SUBTRACT → CHECK THE SIGN → FORMAT",
    snippet: {
      go: { start: /^\s*func\s+timeRemaining\b/ },
      python: { start: /^\s*def\s+time_remaining\b/ },
      javascript: { start: /^\s*(function\s+timeRemaining\b|(const|let|var)\s+timeRemaining\b)/ },
      rust: { start: /^\s*(pub\s+)?fn\s+time_remaining\b/ },
    },
    fallback: {
      go: 'func timeRemaining(now, dead time.Time) string {\n    remaining := dead.Sub(now)\n    if remaining <= 0 {\n        return "EXPIRED"\n    }\n    hours := int(remaining.Hours())\n    minutes := int(remaining.Minutes()) % 60\n    return fmt.Sprintf("%dh%02dm remaining", hours, minutes)\n}',
      python: 'def time_remaining(now, dead):\n    remaining = dead - now\n    if remaining <= timedelta(0):\n        return "EXPIRED"\n    minutes = int(remaining.total_seconds() // 60)\n    return f"{minutes // 60}h{minutes % 60:02d}m remaining"',
      javascript: 'function timeRemaining(now, dead) {\n  const ms = dead - now;\n  if (ms <= 0) return "EXPIRED";\n  const minutes = Math.floor(ms / 60000);\n  return `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, "0")}m remaining`;\n}',
      rust: 'fn time_remaining(now: &GhostTime, dead: &GhostTime) -> String {\n    match dead.since_midnight.checked_sub(now.since_midnight) {\n        Some(left) if !left.is_zero() => {\n            let minutes = left.as_secs() / 60;\n            format!("{}h{:02}m remaining", minutes / 60, minutes % 60)\n        }\n        _ => "EXPIRED".to_string(),\n    }\n}',
    },
    why: "a time is a point and the gap between two points is a duration — subtract them yourself and check the sign before you believe any display.",
    useIt: "a countdown on a sale page, \"posted 3 hours ago\" on a feed, a token that expires, a log viewer that shows time since the first event.",
    transfer: {
      question: "the deadline moves to 4:00 PM and it's 2:28 PM. what does timeRemaining say?",
      options: [
        { label: "1h32m remaining", correct: true, reply: "right. same subtraction, new deadline — 92 minutes is 1 hour and 32." },
        { label: "92m remaining", correct: false, reply: "that's the total minutes. the hours come out first, then the 32 left over." },
      ],
    },
  },
  "chapter-11": {
    headline: "You fetched data from a hostile network — and refused to believe it until it checked out.",
    pattern: "FETCH → CHECK THE STATUS → DECODE → VALIDATE",
    snippet: {
      go: { start: /^\s*func\s+fetchManifest\b/ },
      python: { start: /^\s*def\s+fetch_manifest\b/ },
      javascript: { start: /^\s*(async\s+function\s+fetchManifest\b|function\s+fetchManifest\b|(const|let|var)\s+fetchManifest\b)/ },
      rust: { start: /^\s*(pub\s+)?fn\s+fetch_manifest\b/ },
    },
    fallback: {
      go: 'func fetchManifest(url string) (Manifest, error) {\n    resp, err := http.Get(url)\n    if err != nil {\n        return Manifest{}, err\n    }\n    defer resp.Body.Close()\n    if resp.StatusCode != http.StatusOK {\n        return Manifest{}, fmt.Errorf("relay returned %d", resp.StatusCode)\n    }\n    body, err := io.ReadAll(resp.Body)\n    if err != nil {\n        return Manifest{}, err\n    }\n    return parseManifest(body)\n}',
      python: 'def fetch_manifest(url):\n    with relay.get(url) as resp:\n        if resp.status_code != 200:\n            raise ConnectionError(f"relay returned {resp.status_code}")\n        return parse_manifest(resp.text)',
      javascript: 'async function fetchManifest(url) {\n  const res = await fetch(url);\n  if (!res.ok) throw new Error(`relay returned ${res.status}`);\n  return parseManifest(await res.text());\n}',
      rust: 'fn fetch_manifest(url: &str) -> Result<Manifest, String> {\n    let resp = relay::get(url)?;\n    if resp.status() != 200 {\n        return Err(format!("relay returned {}", resp.status()));\n    }\n    parse_manifest(&resp.text())\n}',
    },
    why: "a server that answers isn't a server that succeeded — check the status, decode into a shape you defined, and validate anything that crossed someone else's wire.",
    useIt: "any app that calls an API: weather, payments, a login service — and every time it shows you data it didn't create.",
    transfer: {
      question: "the relay answers 200 but the body is half a JSON object. where does it fail?",
      options: [
        { label: "at the decode — the status was fine, the data wasn't", correct: true, reply: "right. each check guards a different failure: the status says the server answered, the decode says the data is whole." },
        { label: "at the status check", correct: false, reply: "the status was 200 — the server did answer. it's the decode that refuses the broken body." },
      ],
    },
  },
};

export function takeawayFor(chapterId: string): ChapterTakeaway | undefined {
  return TAKEAWAYS[chapterId];
}

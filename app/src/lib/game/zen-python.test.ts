import { describe, expect, it } from "vitest";
import { analyzeZen, getZenRules, type ZenRule } from "./zen";
import { PYTHON_ZEN_RULES } from "./zen-python";
import { PYTHON_ZEN_EXAMPLES } from "@/data/zen-examples.python";
import { SOLUTIONS } from "@/lib/lang/fixtures";
import { PY_ACT4_HARDCODED } from "@/lib/lang/act4.python.fixtures";

const PY = SOLUTIONS.python;

function rule(id: string): ZenRule {
  for (const rules of Object.values(PYTHON_ZEN_RULES)) {
    const r = rules.find((x) => x.id === id);
    if (r) return r;
  }
  throw new Error(`no rule ${id}`);
}

/** Relevant and followed. */
function follows(id: string, code: string): boolean {
  const r = rule(id);
  return (!r.isRelevant || r.isRelevant(code)) && r.check(code);
}

/** Relevant but not followed (so Maya suggests). */
function misses(id: string, code: string): boolean {
  const r = rule(id);
  return (!r.isRelevant || r.isRelevant(code)) && !r.check(code);
}

function irrelevant(id: string, code: string): boolean {
  const r = rule(id);
  return !!r.isRelevant && !r.isRelevant(code);
}

// [rule id, code that follows it, code that misses it]
const CASES: [string, string, string][] = [
  ["py_no_semicolon", 'print("a; b")  # x; y', 'print("Hello World");'],
  ["py_no_space_before_paren", 'print("Hello World")', 'print ("Hello World")'],
  ["py_flat_top_level", 'print("Hello World")', 'def main():\n    print("Hello World")\n\nmain()'],
  ["py_no_trailing_whitespace", 'print("Hello World")\n', 'print("Hello World")   \n'],
  ["py_consistent_quotes", "print('Hello')\nprint('World')\nprint(\"it's\")", "print('Hello')\nprint(\"World\")"],
  ["py_comment_space", '# open it\nprint("Hello World")  # done', '#open it\nprint("Hello World")'],
  [
    "py_fstring",
    PY["chapter-01:location"],
    'import cellblock\n\nprint("CELL " + cellblock.CELL + " - SUBLEVEL " + str(cellblock.SUBLEVEL))',
  ],
  [
    "py_qualified_import",
    PY["chapter-01:location"],
    'from cellblock import CELL, SUBLEVEL\nimport cellblock\n\nprint(f"CELL {cellblock.CELL} - SUBLEVEL {SUBLEVEL}")',
  ],
  ["py_imports_at_top", PY["chapter-01:location"], 'import cellblock\nprint(cellblock.CELL)'],
  ["py_range_start_stop", PY["chapter-02:loop"], "for i in range(10):\n    print(i + 1)"],
  ["py_four_space_indent", PY["chapter-02:rewrite"], "for i in range(1, 11):\n  print(i)"],
  [
    "py_elif_chain",
    PY["chapter-02:classify"],
    'for i in range(1, 11):\n    if i <= 3:\n        print(i, "DENY")\n    else:\n        if i <= 6:\n            print(i, "WARN")\n        else:\n            print(i, "OVERRIDE")',
  ],
  ["py_operator_spacing", PY["chapter-02:classify"], 'for i in range(1, 11):\n    if i<=3:\n        print(i, "DENY")'],
  ["py_print_separator", PY["chapter-02:classify"], 'for i in range(1, 11):\n    print(str(i) + " DENY")'],
  ["py_data_over_branches", PY["chapter-02:rewrite"], 'levels = {1: "DENY"}\nfor i in range(1, 11):\n    if i in levels:\n        print(i, levels[i])'],
  ["py_dict_trailing_comma", PY["chapter-02:rewrite"], 'levels = {\n    1: "DENY",\n    10: "OVERRIDE"\n}'],
  ["py_pure_function", PY["chapter-03:sumfunc"], "def sum_codes(*codes):\n    total = sum(codes)\n    print(total)\n    return total"],
  ["py_sum_builtin", "def sum_codes(*codes):\n    return sum(codes)", PY["chapter-03:sumfunc"]],
  ["py_augmented_assign", PY["chapter-03:sumfunc"], "def sum_codes(*codes):\n    total = 0\n    for c in codes:\n        total = total + c\n    return total"],
  [
    "py_direct_bool_return",
    PY["chapter-03:validate"],
    PY["chapter-03:validate"].replace("return total, total > 100", "if total > 100:\n        return total, True\n    return total, False"),
  ],
  ["py_reuse_unpack", PY["chapter-03:validate"], PY["chapter-03:validate"].replace("total = sum_codes(*codes)", "total = sum(codes)")],
  [
    "py_tuple_unpacking",
    PY["chapter-03:validate"],
    PY["chapter-03:validate"].replace("s, v = validate_code(1)\nprint(s, v)", "result = validate_code(1)\nprint(result[0], result[1])"),
  ],
  // ── Act II ──
  ["py_line_length", PY["chapter-04:scaffold"], `print("${"x".repeat(90)}")`],
  ["py_dict_literal", PY["chapter-04:guardmap"], 'def build_roster():\n    roster = {}\n    roster["Chen"] = "Floor 1"\n    return roster'],
  [
    "py_one_pair_per_line",
    PY["chapter-04:guardmap"],
    'def build_roster():\n    return {"Chen": "Floor 1", "Alvarez": "Floor 2", "Volkov": "Floor 2"}',
  ],
  ["py_set_membership", PY["chapter-04:clearfloors"], PY["chapter-04:clearfloors"].replace("set(guards.values())", "list(guards.values())")],
  ["py_dict_values", PY["chapter-04:clearfloors"], PY["chapter-04:clearfloors"].replace("set(guards.values())", "set(guards[g] for g in guards)")],
  ["py_not_in", PY["chapter-04:clearfloors"], PY["chapter-04:clearfloors"].replace("if name not in occupied:", "if not name in occupied:")],
  ["py_blank_line_limit", 'print("Hello World")', 'print("a")\n\n\n\nprint("b")'],
  ["py_slice_reverse", PY["chapter-04.2:reverseword"], 'def reverse_word(s):\n    return "".join(reversed(s))'],
  [
    "py_no_range_len",
    'def reverse_word(s):\n    out = ""\n    for ch in s:\n        out = ch + out\n    return out',
    'def reverse_word(s):\n    out = ""\n    for i in range(len(s)):\n        out = s[i] + out\n    return out',
  ],
  [
    "py_join_words",
    PY["chapter-04.2:encode"],
    'def encode(msg):\n    out = ""\n    for w in msg.split():\n        out += w[::-1] + " "\n    return out',
  ],
  ["py_split_whitespace", PY["chapter-04.2:encode"], PY["chapter-04.2:encode"].replace("msg.split()", 'msg.split(" ")')],
  [
    "py_comprehension_join",
    PY["chapter-04.2:encode"],
    'def encode(msg):\n    words = []\n    for w in msg.split():\n        words.append(reverse_word(w))\n    return " ".join(words)',
  ],
  ["py_narrow_except", PY["chapter-04.2:relayheader"], PY["chapter-04.2:relayheader"].replace("except ValueError:", "except:")],
  [
    "py_small_try",
    PY["chapter-04.2:relayheader"],
    'def relay_header(floor, code):\n    try:\n        n = int(code)\n        return f"F{floor}-C{n * 2}"\n    except ValueError:\n        return f"F{floor}-ERR"',
  ],
  [
    "py_fstring_header",
    PY["chapter-04.2:relayheader"],
    'def relay_header(floor, code):\n    try:\n        n = int(code)\n    except ValueError:\n        return "F" + str(floor) + "-ERR"\n    return "F" + str(floor) + "-C" + str(n * 2)',
  ],
  // ── Act III ──
  ["py_spaces_not_tabs", 'print("Hello World")', 'def f():\n\tprint("Hello World")'],
  ["py_nonlocal_counter", PY["chapter-07:scan"], PY["chapter-07:scan"].replace("    count = 0", "    count = [0]").replace("nonlocal count", "pass").replace("count += 1", "count[0] += 1")],
  [
    "py_finally_log",
    PY["chapter-07:scan"],
    'def scan_archive(archive, root):\n    count = 0\n\n    def scan(d):\n        nonlocal count\n        for entry in archive[d]:\n            if entry.endswith("/"):\n                scan(entry[:-1])\n            else:\n                count += 1\n        print("scanned:", d)\n\n    scan(root)\n    return count',
  ],
  ["py_endswith", PY["chapter-07:scan"], PY["chapter-07:scan"].replace('entry.endswith("/")', 'entry[-1] == "/"')],
  [
    "py_except_per_call",
    PY["chapter-07:recover"],
    'def safe_scan(archive, root):\n    count = 0\n    errors = []\n\n    def scan(d):\n        nonlocal count\n        if archive[d] is None:\n            raise RuntimeError("corrupted directory")\n        for entry in archive[d]:\n            count += 1\n\n    try:\n        scan(root)\n    except Exception as e:\n        errors.append(f"{root}: {e}")\n    return count, errors',
  ],
  ["py_specific_raise", PY["chapter-07:recover"], PY["chapter-07:recover"].replace("raise RuntimeError(", "raise Exception(")],
  ["py_is_none", PY["chapter-07:recover"], PY["chapter-07:recover"].replace("archive[d] is None", "archive[d] == None")],
  ["py_unused_import", 'import asyncio\n\nasyncio.run(main())', 'import asyncio\n\nprint("Hello World")'],
  ["py_no_space_inside_brackets", 'print("Hello World")', 'print( "Hello World" )'],
  [
    "py_task_reference",
    PY["chapter-08:goroutine"],
    PY["chapter-08:goroutine"].replace("    return asyncio.create_task(cut(name))", "    asyncio.create_task(cut(name))"),
  ],
  [
    "py_asyncio_namespace",
    PY["chapter-08:goroutine"],
    PY["chapter-08:goroutine"].replace("import asyncio", "from asyncio import create_task").replace("asyncio.create_task", "create_task"),
  ],
  [
    "py_gather_not_loop",
    PY["chapter-08:fanout"],
    PY["chapter-08:fanout"].replace("    return await asyncio.gather(*(trip(n) for n in circuits))", "    lines = []\n    for n in circuits:\n        lines.append(await trip(n))\n    return lines"),
  ],
  [
    "py_gather_results",
    PY["chapter-08:fanout"],
    PY["chapter-08:fanout"].replace("    return await asyncio.gather(*(trip(n) for n in circuits))", "    lines = []\n    for line in await asyncio.gather(*(trip(n) for n in circuits)):\n        lines.append(line)\n    return lines"),
  ],
  ["py_async_sleep", PY["chapter-08:window"], "import time\n" + PY["chapter-08:window"].replace("await asyncio.sleep(d / 1000)", "time.sleep(d / 1000)")],
  [
    "py_zip_pairs",
    PY["chapter-08:window"],
    PY["chapter-08:window"].replace("for n, d in zip(circuits, delays)", "for n, d in [(circuits[i], delays[i]) for i in range(len(circuits))]"),
  ],
  ["py_no_extra_parens", 'print("Hello World")\nif ready:\n    print(("a", "b"))', 'print(("Hello World"))'],
  ["py_hail_plain_def", PY["chapter-09:hail"], 'import asyncio\n\n\nasync def hail(team, delay_ms):\n    await asyncio.sleep(delay_ms / 1000)\n    return f"{team} responding"'],
  ["py_ms_to_seconds", PY["chapter-09:hail"], PY["chapter-09:hail"].replace("delay_ms / 1000", "delay_ms // 1000")],
  ["py_cancel_losers", PY["chapter-09:first"], PY["chapter-09:first"].replace("    for t in pending:\n        t.cancel()\n", "")],
  [
    "py_unpack_wait",
    PY["chapter-09:first"],
    PY["chapter-09:first"].replace("done, pending = await", "result = await").replace("for t in pending:", "for t in result[1]:").replace("done.pop()", "result[0].pop()"),
  ],
  ["py_sweep_plain_def", PY["chapter-09:timeout"], PY["chapter-09:timeout"].replace("def sweep(task)", "async def sweep(task)")],
  ["py_timeout_from_param", PY["chapter-09:timeout"], PY["chapter-09:timeout"].replace("timeout=timeout_ms / 1000", "timeout=0.2")],
  ["py_empty_falsy", PY["chapter-09:timeout"], PY["chapter-09:timeout"].replace("if not done:", "if len(done) == 0:")],
  // ── Act IV ──
  ["py_no_backslash", 'print("Hello World")', 'print("Hello " + \\\n      "World")'],
  [
    "py_lock_spans_await",
    PY["chapter-10:lock"],
    PY["chapter-10:lock"].replace(
      "        async with self.lock:\n            page = self.entries\n            await asyncio.sleep(0)\n            self.entries = page + [entry]",
      "        page = self.entries\n        await asyncio.sleep(0)\n        async with self.lock:\n            self.entries = page + [entry]",
    ),
  ],
  [
    "py_state_in_init",
    PY["chapter-10:lock"],
    PY["chapter-10:lock"].replace("    def __init__(self):\n        self.lock = asyncio.Lock()\n        self.entries = []", "    lock = asyncio.Lock()\n    entries = []"),
  ],
  [
    "py_sweep_gather",
    PY["chapter-10:sweep"],
    PY["chapter-10:sweep"].replace(
      '    await asyncio.gather(*(log.record(f"sensor {i:02d}: clear") for i in range(1, sensors + 1)))',
      '    for i in range(1, sensors + 1):\n        await log.record(f"sensor {i:02d}: clear")',
    ),
  ],
  ["py_format_spec_pad", PY["chapter-10:sweep"], PY["chapter-10:sweep"].replace('f"sensor {i:02d}: clear"', '"sensor " + str(i).zfill(2) + ": clear"')],
  [
    "py_sorted_copy",
    PY["chapter-10:snapshot"],
    PY["chapter-10:snapshot"].replace("        return sorted(self.entries)", "        self.entries.sort()\n        return self.entries"),
  ],
  [
    "py_reads_dont_mutate",
    PY["chapter-10:snapshot"],
    PY["chapter-10:snapshot"].replace("        return sorted(self.entries)", "        self.entries.sort()\n        return list(self.entries)"),
  ],
  ["py_atomic_statement", PY["chapter-10:pulse"], PY_ACT4_HARDCODED["chapter-10:pulse"]!],
  ["py_underscore_unused", PY["chapter-10:pulse"], PY["chapter-10:pulse"].replace("for _ in range(readings)", "for r in range(readings)")],
  ["py_no_star_import", 'print("Hello World")', 'from datetime import *\n\nprint("Hello World")'],
  ["py_strptime_not_slicing", PY["chapter-10.2:parse"], PY_ACT4_HARDCODED["chapter-10.2:parse"]!],
  [
    "py_let_it_raise",
    PY["chapter-10.2:parse"],
    PY["chapter-10.2:parse"].replace(
      '    return datetime.strptime(s, "%Y-%m-%d %H:%M:%S")',
      '    try:\n        return datetime.strptime(s, "%Y-%m-%d %H:%M:%S")\n    except ValueError:\n        return None',
    ),
  ],
  ["py_timedelta_math", PY["chapter-10.2:deadline"], PY_ACT4_HARDCODED["chapter-10.2:deadline"]!],
  [
    "py_divmod",
    PY["chapter-10.2:deadline"],
    PY["chapter-10.2:deadline"].replace(
      "    hours, minutes = divmod(int(remaining.total_seconds() // 60), 60)",
      "    total = int(remaining.total_seconds() // 60)\n    hours = total // 60\n    minutes = total % 60",
    ),
  ],
  [
    "py_zip_log",
    PY["chapter-10.2:log"],
    PY["chapter-10.2:log"].replace("for event, stamp in zip(events, times):", "for i in range(len(events)):\n        event, stamp = events[i], times[i]"),
  ],
  [
    "py_join_log",
    PY["chapter-10.2:log"],
    PY["chapter-10.2:log"].replace("    lines = []", '    lines = ""').replace('        lines.append(f"[+{minutes}m] {event}\\n")', '        lines += f"[+{minutes}m] {event}\\n"').replace('    return "".join(lines)', "    return lines"),
  ],
  ["py_no_builtin_shadow", 'kind = "backup"\nprint("Hello World")', 'type = "backup"\nprint("Hello World")'],
  ["py_required_keys", PY["chapter-11:location"], PY["chapter-11:location"].replace('type=d["type"], address=d["address"]', 'type=d.get("type"), address=d.get("address")')],
  ["py_explicit_fields", PY["chapter-11:location"], PY["chapter-11:location"].replace('    d = json.loads(data)\n    return Location(type=d["type"], address=d["address"])', "    return Location(**json.loads(data))")],
  [
    "py_comprehension_build",
    PY["chapter-11:manifest"],
    PY["chapter-11:manifest"].replace(
      '    locations = [Location(type=loc["type"], address=loc["address"]) for loc in c["locations"]]',
      '    locations = []\n    for loc in c["locations"]:\n        locations.append(Location(type=loc["type"], address=loc["address"]))',
    ),
  ],
  ["py_dataclass_types", PY["chapter-11:manifest"], PY["chapter-11:manifest"].replace("    locations: list[Location]", "    locations: list")],
  [
    "py_with_response",
    PY["chapter-11:fetch"],
    PY["chapter-11:fetch"].replace(
      '    with relay.get(url) as resp:\n        if resp.status_code != 200:\n            raise ConnectionError(f"relay returned {resp.status_code}")\n        return parse_manifest(resp.text)',
      '    resp = relay.get(url)\n    if resp.status_code != 200:\n        raise ConnectionError(f"relay returned {resp.status_code}")\n    return parse_manifest(resp.text)',
    ),
  ],
  [
    "py_status_first",
    PY["chapter-11:fetch"],
    PY["chapter-11:fetch"].replace(
      '        if resp.status_code != 200:\n            raise ConnectionError(f"relay returned {resp.status_code}")\n        return parse_manifest(resp.text)',
      '        body = resp.text\n        if resp.status_code != 200:\n            raise ConnectionError(f"relay returned {resp.status_code}")\n        return parse_manifest(body)',
    ),
  ],
  ["py_raise_dont_print", PY["chapter-11:validate"], PY["chapter-11:validate"].replace("        raise ValueError(f'address", "        print(f'address")],
  [
    "py_any_not_flag",
    PY["chapter-11:validate"],
    PY["chapter-11:validate"].replace(
      "    if not any(district in loc.address for district in safe_districts):\n",
      "    found = False\n    for district in safe_districts:\n        if district in loc.address:\n            found = True\n    if not found:\n",
    ),
  ],
];

describe("python zen rules", () => {
  it("has a pass/fail case and an example for every rule", () => {
    const ids = Object.values(PYTHON_ZEN_RULES).flat().map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(CASES.map((c) => c[0]).sort()).toEqual([...ids].sort());
    for (const id of ids) expect(PYTHON_ZEN_EXAMPLES[id], id).toBeDefined();
  });

  for (const [id, good, bad] of CASES) {
    describe(id, () => {
      it("is followed by the idiomatic code", () => {
        expect(follows(id, good)).toBe(true);
      });
      it("suggests on the unidiomatic code", () => {
        expect(misses(id, bad)).toBe(true);
      });
    });
  }

  it("each rule's example 'after' follows the rule (where it's a whole program)", () => {
    for (const id of ["py_no_semicolon", "py_no_space_before_paren", "py_flat_top_level", "py_four_space_indent", "py_range_start_stop", "py_print_separator", "py_dict_trailing_comma"]) {
      const ex = PYTHON_ZEN_EXAMPLES[id];
      const r = rule(id);
      expect(r.check(ex.after), `${id} after`).toBe(true);
    }
  });
});

describe("python zen · relevance", () => {
  it("skips the f-string rule when print just takes separate values", () => {
    expect(irrelevant("py_fstring", 'import cellblock\n\nprint("CELL", cellblock.CELL)')).toBe(true);
  });
  it("skips sum_codes rules until sum_codes exists", () => {
    for (const id of ["py_pure_function", "py_sum_builtin"]) expect(irrelevant(id, 'print("Hello World")')).toBe(true);
  });
  it("skips the unpacking rule when the player never calls validate_code", () => {
    const defsOnly = "def sum_codes(*codes):\n    return sum(codes)\n\n\ndef validate_code(*codes):\n    total = sum_codes(*codes)\n    return total, total > 100";
    expect(irrelevant("py_tuple_unpacking", defsOnly)).toBe(true);
  });
  it("skips the elif rule with a single condition", () => {
    expect(irrelevant("py_elif_chain", "for i in range(1, 11):\n    if i == 10:\n        print(i)")).toBe(true);
  });
  it("ignores operators and semicolons inside strings and comments", () => {
    expect(follows("py_operator_spacing", 'if i <= 3:  # i<=3\n    print("a<=b")')).toBe(true);
    expect(follows("py_no_semicolon", 'print("x;")  # ;')).toBe(true);
  });
  it("doesn't count continuation lines against indentation", () => {
    expect(follows("py_four_space_indent", 'levels = {\n  1: "DENY",\n}\nfor i in range(1, 11):\n    print(i, levels[i])')).toBe(true);
  });
  it("suggests the star when sum_codes gets the tuple itself", () => {
    const code = PY["chapter-03:validate"].replace("total = sum_codes(*codes)", "total = sum_codes(codes)");
    expect(rule("py_reuse_unpack").getSuggestion!(code)).toMatch(/without the star/);
  });
});

describe("python zen · act iii relevance", () => {
  it("leaves the import rule alone until something is imported", () => {
    expect(irrelevant("py_unused_import", 'print("Hello World")')).toBe(true);
  });
  it("skips the async rules until their functions exist", () => {
    for (const id of ["py_task_reference", "py_gather_not_loop", "py_hail_plain_def", "py_sweep_plain_def", "py_cancel_losers"]) {
      expect(irrelevant(id, 'print("Hello World")'), id).toBe(true);
    }
  });
  it("only checks the counter in a closure", () => {
    expect(irrelevant("py_nonlocal_counter", "def scan_archive(archive, root):\n    return 0")).toBe(true);
  });
  it("lets a tuple keep its brackets", () => {
    expect(follows("py_no_extra_parens", "return (count, errors)")).toBe(true);
    expect(misses("py_no_extra_parens", "if (ready):\n    pass")).toBe(true);
  });
  it("doesn't flag a sleep in plain synchronous code", () => {
    expect(irrelevant("py_async_sleep", "import time\ntime.sleep(1)")).toBe(true);
  });
});

describe("python zen · act iv relevance", () => {
  it("skips the class and async rules until their code exists", () => {
    for (const id of ["py_lock_spans_await", "py_state_in_init", "py_sorted_copy", "py_atomic_statement", "py_strptime_not_slicing", "py_with_response", "py_raise_dont_print"]) {
      expect(irrelevant(id, 'print("Hello World")'), id).toBe(true);
    }
  });
  it("only checks the lock's edges once record takes it", () => {
    expect(irrelevant("py_lock_spans_await", "class SensorLog:\n    async def record(self, entry):\n        self.entries.append(entry)")).toBe(true);
  });
  it("counts a comprehension's unused variable", () => {
    expect(misses("py_underscore_unused", PY["chapter-10:pulse"].replace("sensor() for _ in range(sensors)", "sensor() for i in range(sensors)"))).toBe(true);
  });
  it("accepts try/finally close in place of with", () => {
    const code = "def fetch_manifest(url):\n    resp = relay.get(url)\n    try:\n        return parse_manifest(resp.text)\n    finally:\n        resp.close()";
    expect(follows("py_with_response", code)).toBe(true);
  });
});

describe("python zen · reference solutions", () => {
  // Rules each reference solution plainly follows must jolt, not suggest.
  const FOLLOWED: Record<string, string[]> = {
    "chapter-01:scaffold": ["py_no_semicolon", "py_no_space_before_paren"],
    "chapter-01:location": ["py_fstring", "py_qualified_import", "py_imports_at_top"],
    "chapter-02:scaffold": ["py_flat_top_level", "py_no_trailing_whitespace"],
    "chapter-02:loop": ["py_range_start_stop", "py_four_space_indent"],
    "chapter-02:classify": ["py_elif_chain", "py_operator_spacing", "py_print_separator"],
    "chapter-02:rewrite": ["py_data_over_branches", "py_dict_trailing_comma"],
    "chapter-03:scaffold": ["py_consistent_quotes"],
    "chapter-03:sumfunc": ["py_pure_function", "py_augmented_assign"],
    "chapter-03:validate": ["py_direct_bool_return", "py_reuse_unpack", "py_tuple_unpacking"],
    "chapter-04:scaffold": ["py_line_length"],
    "chapter-04:guardmap": ["py_dict_literal", "py_one_pair_per_line"],
    "chapter-04:clearfloors": ["py_set_membership", "py_dict_values", "py_not_in"],
    "chapter-04.2:scaffold": ["py_blank_line_limit"],
    "chapter-04.2:reverseword": ["py_slice_reverse"],
    "chapter-04.2:encode": ["py_join_words", "py_split_whitespace", "py_comprehension_join"],
    "chapter-04.2:relayheader": ["py_narrow_except", "py_small_try", "py_fstring_header"],
    "chapter-07:scaffold": ["py_spaces_not_tabs"],
    "chapter-07:scan": ["py_nonlocal_counter", "py_finally_log", "py_endswith"],
    "chapter-07:recover": ["py_except_per_call", "py_specific_raise", "py_is_none"],
    "chapter-08:scaffold": ["py_no_space_inside_brackets"],
    "chapter-08:goroutine": ["py_task_reference", "py_asyncio_namespace"],
    "chapter-08:fanout": ["py_gather_not_loop", "py_gather_results"],
    "chapter-08:window": ["py_async_sleep", "py_zip_pairs"],
    "chapter-09:scaffold": ["py_no_extra_parens"],
    "chapter-09:hail": ["py_hail_plain_def", "py_ms_to_seconds"],
    "chapter-09:first": ["py_cancel_losers", "py_unpack_wait"],
    "chapter-09:timeout": ["py_sweep_plain_def", "py_timeout_from_param", "py_empty_falsy"],
    "chapter-10:scaffold": ["py_no_backslash"],
    "chapter-10:lock": ["py_lock_spans_await", "py_state_in_init"],
    "chapter-10:sweep": ["py_sweep_gather", "py_format_spec_pad"],
    "chapter-10:snapshot": ["py_sorted_copy", "py_reads_dont_mutate"],
    "chapter-10:pulse": ["py_atomic_statement", "py_underscore_unused"],
    "chapter-10.2:scaffold": ["py_no_star_import"],
    "chapter-10.2:parse": ["py_strptime_not_slicing", "py_let_it_raise"],
    "chapter-10.2:deadline": ["py_timedelta_math", "py_divmod"],
    "chapter-10.2:log": ["py_zip_log", "py_join_log"],
    "chapter-11:scaffold": ["py_no_builtin_shadow"],
    "chapter-11:location": ["py_required_keys", "py_explicit_fields"],
    "chapter-11:manifest": ["py_comprehension_build", "py_dataclass_types"],
    "chapter-11:fetch": ["py_with_response", "py_status_first"],
    "chapter-11:validate": ["py_raise_dont_print", "py_any_not_flag"],
  };
  for (const [stepId, ids] of Object.entries(FOLLOWED)) {
    it(`${stepId} earns its jolts`, () => {
      for (const id of ids) expect(follows(id, PY[stepId]), id).toBe(true);
      const res = analyzeZen(stepId, PY[stepId], undefined, "python");
      const expected = getZenRules(stepId, "python").filter((r) => ids.includes(r.id)).reduce((n, r) => n + r.bonusXP, 0);
      expect(res.bonusXP).toBeGreaterThanOrEqual(expected);
    });
  }
});

import { describe, expect, it } from "vitest";
import { JAVASCRIPT_ZEN_RULES } from "./zen-javascript";
import { analyzeZen, type ZenRule } from "./zen";
import { SOLUTIONS } from "@/lib/lang/fixtures";

const ALL = Object.values(JAVASCRIPT_ZEN_RULES).flat();

function rule(id: string): ZenRule {
  const r = ALL.find((x) => x.id === id);
  if (!r) throw new Error(`no rule ${id}`);
  return r;
}

/** Relevant and followed. */
function follows(id: string, code: string) {
  const r = rule(id);
  expect(r.isRelevant ? r.isRelevant(code) : true, `${id} relevant`).toBe(true);
  expect(r.check(code), `${id} followed`).toBe(true);
}

/** Relevant but not followed. */
function breaks(id: string, code: string) {
  const r = rule(id);
  expect(r.isRelevant ? r.isRelevant(code) : true, `${id} relevant`).toBe(true);
  expect(r.check(code), `${id} not followed`).toBe(false);
}

function irrelevant(id: string, code: string) {
  const r = rule(id);
  expect(r.isRelevant, `${id} has isRelevant`).toBeDefined();
  expect(r.isRelevant!(code), `${id} irrelevant`).toBe(false);
}

const SUM = `function sumCodes(...codes) {
  let total = 0;
  for (const c of codes) {
    total += c;
  }
  return total;
}`;

describe("javascript zen · reference solutions", () => {
  it("every relevant rule is followed by the reference solution", () => {
    for (const [stepId, rules] of Object.entries(JAVASCRIPT_ZEN_RULES)) {
      const code = SOLUTIONS.javascript[stepId];
      for (const r of rules) {
        if (r.isRelevant && !r.isRelevant(code)) continue;
        expect(r.check(code), `${stepId} · ${r.id}`).toBe(true);
      }
    }
  });

  it("awards XP and no suggestions on the reference solutions", () => {
    for (const stepId of Object.keys(JAVASCRIPT_ZEN_RULES)) {
      const result = analyzeZen(stepId, SOLUTIONS.javascript[stepId], undefined, "javascript");
      expect(result.suggestions, stepId).toEqual([]);
    }
  });
});

describe("chapter-01:scaffold", () => {
  it("js_semicolons", () => {
    follows("js_semicolons", `console.log("Hello World");`);
    follows("js_semicolons", `console.log("Hello World")`);
    follows("js_semicolons", `// greet\nconsole.log("a;b")\nconsole.log("c")`);
    follows("js_semicolons", `for (let i = 1; i <= 3; i++) {\n  console.log(i);\n}\nconsole.log("done");`);
    breaks("js_semicolons", `console.log("Hello");\nconsole.log("World")`);
    irrelevant("js_semicolons", `// nothing yet\n`);
  });
});

describe("chapter-02:scaffold", () => {
  it("js_top_level", () => {
    follows("js_top_level", `console.log("Hello World");`);
    follows("js_top_level", `// function main() {}\nconsole.log("function main() {")`);
    breaks("js_top_level", `function main() {\n  console.log("Hello World");\n}\nmain();`);
    breaks("js_top_level", `const main = () => {\n  console.log("Hello World");\n};\nmain();`);
  });
});

describe("chapter-03:scaffold", () => {
  it("js_consistent_quotes", () => {
    follows("js_consistent_quotes", `console.log("Hello World");`);
    follows("js_consistent_quotes", `console.log('Hello World');`);
    // a string holding the other quote doesn't count against the style
    follows("js_consistent_quotes", `console.log("Hello");\nconsole.log("it's");\nconsole.log('say "hi"');`);
    breaks("js_consistent_quotes", `console.log("Hello");\nconsole.log('World');`);
    irrelevant("js_consistent_quotes", "console.log(`Hello World`);");
  });
});

describe("chapter-01:location", () => {
  const IMPORT = `import { cell, sublevel } from "./cellblock.js";\n\n`;

  it("js_template_literal", () => {
    follows("js_template_literal", IMPORT + "console.log(`CELL ${cell} - SUBLEVEL ${sublevel}`);");
    breaks("js_template_literal", IMPORT + `console.log("CELL " + cell + " - SUBLEVEL " + sublevel);`);
    breaks("js_template_literal", IMPORT + "console.log(`CELL ${cell}` + \" - SUBLEVEL \" + sublevel);");
    irrelevant("js_template_literal", IMPORT + `console.log("CELL", cell, "- SUBLEVEL", sublevel);`);
    irrelevant("js_template_literal", IMPORT + `// "a" + b\nconsole.log(cell, sublevel);`);
  });

  it("js_named_imports", () => {
    follows("js_named_imports", IMPORT + "console.log(cell, sublevel);");
    breaks("js_named_imports", `import * as cellblock from "./cellblock.js";\nconsole.log(cellblock.cell);`);
    irrelevant("js_named_imports", `console.log("CELL B-09 - SUBLEVEL 3");`);
    irrelevant("js_named_imports", `// import { cell } from "./cellblock.js";\nconsole.log("import");`);
  });

  it("js_const_default", () => {
    follows("js_const_default", IMPORT + "const where = `CELL ${cell}`;\nconsole.log(where);");
    follows("js_const_default", IMPORT + "let level = sublevel;\nlevel += 0;\nconsole.log(cell, level);");
    breaks("js_const_default", IMPORT + "let where = `CELL ${cell}`;\nconsole.log(where);");
    breaks("js_const_default", IMPORT + "var where = cell;\nconsole.log(where);");
    expect(rule("js_const_default").getSuggestion!(IMPORT + "var where = cell;")).toMatch(/var/);
    irrelevant("js_const_default", IMPORT + "console.log(cell, sublevel);");
    irrelevant("js_const_default", `for (let i = 1; i <= 3; i++) {\n  console.log(i);\n}`);
  });
});

describe("chapter-02:loop", () => {
  it("js_let_counter", () => {
    follows("js_let_counter", `for (let i = 1; i <= 10; i++) {\n  console.log(i);\n}`);
    breaks("js_let_counter", `for (var i = 1; i <= 10; i++) {\n  console.log(i);\n}`);
    breaks("js_let_counter", `let i;\nfor (i = 1; i <= 10; i++) {\n  console.log(i);\n}`);
    expect(rule("js_let_counter").getSuggestion!(`for (var i = 1; i <= 10; i++) {}`)).toMatch(/var/);
    irrelevant("js_let_counter", `for (const c of [1, 2, 3]) {\n  console.log(c);\n}`);
    irrelevant("js_let_counter", `let i = 1;\nwhile (i <= 10) {\n  console.log(i);\n  i++;\n}`);
  });

  it("js_block_braces", () => {
    follows("js_block_braces", `for (let i = 1; i <= 10; i++) {\n  console.log(i);\n}`);
    follows("js_block_braces", `if (x) {\n  a();\n} else if (y) {\n  b();\n} else {\n  c();\n}`);
    irrelevant("js_block_braces", `console.log("for (x) y");`);
    breaks("js_block_braces", `for (let i = 1; i <= 10; i++)\n  console.log(i);`);
    breaks("js_block_braces", `for (let i = 1; i <= 10; i++) console.log(i);`);
    breaks("js_block_braces", `if (x) {\n  a();\n} else b();`);
    irrelevant("js_block_braces", `console.log(1);`);
  });
});

describe("chapter-02:classify", () => {
  const IF_CHAIN = SOLUTIONS.javascript["chapter-02:classify"];
  const SEPARATE_IFS = `for (let i = 1; i <= 10; i++) {
  if (i <= 3) {
    console.log(i, "DENY");
  }
  if (i > 3 && i <= 6) {
    console.log(i, "WARN");
  }
  if (i > 6 && i <= 9) {
    console.log(i, "GRANT");
  }
  if (i == 10) {
    console.log(i, "OVERRIDE");
  }
}`;

  it("js_exclusive_branches", () => {
    follows("js_exclusive_branches", IF_CHAIN);
    follows("js_exclusive_branches", SOLUTIONS.javascript["chapter-02:rewrite"]);
    breaks("js_exclusive_branches", SEPARATE_IFS);
    irrelevant("js_exclusive_branches", `for (let i = 1; i <= 10; i++) {\n  console.log(i);\n}`);
  });

  it("js_catch_all", () => {
    follows("js_catch_all", IF_CHAIN);
    follows("js_catch_all", SOLUTIONS.javascript["chapter-02:rewrite"]);
    breaks("js_catch_all", SEPARATE_IFS);
    breaks("js_catch_all", IF_CHAIN.replace("} else {", "} else if (i === 10) {"));
    irrelevant("js_catch_all", `for (let i = 1; i <= 10; i++) {\n  console.log(i);\n}`);
  });

  it("js_strict_equality", () => {
    follows("js_strict_equality", IF_CHAIN.replace("} else {", "} else if (i === 10) {"));
    follows("js_strict_equality", `if (i !== 10) {\n  console.log("==");\n}`);
    breaks("js_strict_equality", SEPARATE_IFS);
    breaks("js_strict_equality", `if (i != 10) {\n  console.log(i);\n}`);
    irrelevant("js_strict_equality", IF_CHAIN);
    irrelevant("js_strict_equality", `// i == 10\nconsole.log("a == b");`);
  });
});

describe("chapter-02:rewrite", () => {
  const SWITCH = SOLUTIONS.javascript["chapter-02:rewrite"];

  it("js_switch_break", () => {
    follows("js_switch_break", SWITCH);
    // grouped labels and a return also end a case cleanly
    follows("js_switch_break", `function level(n) {\n  switch (n) {\n    case 1:\n    case 2:\n      return "DENY";\n    default:\n      return "OVERRIDE";\n  }\n}`);
    follows("js_switch_break", `switch (true) {\n  case i <= 3: {\n    console.log(i, "DENY");\n    break;\n  }\n  default:\n    console.log(i, "OVERRIDE");\n}`);
    breaks("js_switch_break", SWITCH.replace(`console.log(i, "WARN");\n      break;`, `console.log(i, "WARN");`));
    breaks("js_switch_break", `switch (true) {\n  case i <= 3:\n    console.log(i, "DENY");\n  default:\n    console.log(i, "OVERRIDE");\n}`);
    irrelevant("js_switch_break", SOLUTIONS.javascript["chapter-02:classify"]);
    irrelevant("js_switch_break", `// switch (x) {}\nconsole.log("switch");`);
  });
});

describe("chapter-03:sumfunc", () => {
  it("js_rest_params", () => {
    follows("js_rest_params", SUM);
    follows("js_rest_params", `const sumCodes = (...codes) => codes.reduce((a, b) => a + b, 0);`);
    breaks("js_rest_params", `function sumCodes() {\n  let total = 0;\n  for (const c of arguments) {\n    total += c;\n  }\n  return total;\n}`);
    breaks("js_rest_params", `function sumCodes(codes) {\n  return codes.reduce((a, b) => a + b, 0);\n}`);
    irrelevant("js_rest_params", `function addUp(...codes) {\n  return 0;\n}`);
  });

  it("js_for_of", () => {
    follows("js_for_of", SUM);
    follows("js_for_of", `function sumCodes(...codes) {\n  return codes.reduce((sum, c) => sum + c, 0);\n}`);
    follows("js_for_of", `const sumCodes = (...codes) => codes.reduce((sum, c) => sum + c, 0);`);
    breaks("js_for_of", `function sumCodes(...codes) {\n  let total = 0;\n  for (let i = 0; i < codes.length; i++) {\n    total += codes[i];\n  }\n  return total;\n}`);
    const forIn = `function sumCodes(...codes) {\n  let total = 0;\n  for (const i in codes) {\n    total += codes[i];\n  }\n  return total;\n}`;
    breaks("js_for_of", forIn);
    expect(rule("js_for_of").getSuggestion!(forIn)).toMatch(/for\.\.\.in/);
    irrelevant("js_for_of", `function sumCodes(...codes) {\n  return codes[0] + codes[1];\n}`);
    irrelevant("js_for_of", `console.log("no function here");`);
  });

  it("js_pure_function", () => {
    follows("js_pure_function", SUM + `\n\nconsole.log("Sum:", sumCodes(1, 2));`);
    breaks("js_pure_function", `function sumCodes(...codes) {\n  let total = 0;\n  for (const c of codes) {\n    total += c;\n  }\n  console.log("Sum:", total);\n  return total;\n}`);
    irrelevant("js_pure_function", `console.log(1 + 2);`);
  });
});

describe("chapter-03:validate", () => {
  const VALIDATE = SOLUTIONS.javascript["chapter-03:validate"];
  const IF_ELSE = `${SUM}

function validateCode(...codes) {
  const total = sumCodes(...codes);
  if (total > 100) {
    return [total, true];
  } else {
    return [total, false];
  }
}`;
  const OWN_LOOP = `function validateCode(...codes) {
  let total = 0;
  for (const c of codes) {
    total += c;
  }
  return [total, total > 100];
}`;

  it("js_direct_bool", () => {
    follows("js_direct_bool", VALIDATE);
    follows("js_direct_bool", `${SUM}\nconst validateCode = (...codes) => [sumCodes(...codes), sumCodes(...codes) > 100];`);
    breaks("js_direct_bool", IF_ELSE);
    breaks("js_direct_bool", `function validateCode(...codes) {\n  const total = sumCodes(...codes);\n  return [total, total > 100 ? true : false];\n}`);
    irrelevant("js_direct_bool", SUM);
  });

  it("js_reuse_sum", () => {
    follows("js_reuse_sum", VALIDATE);
    breaks("js_reuse_sum", OWN_LOOP);
    irrelevant("js_reuse_sum", SUM);
  });

  it("js_destructure", () => {
    follows("js_destructure", VALIDATE);
    follows("js_destructure", `${OWN_LOOP}\nlet [total, ok] = validateCode(1, 2);`);
    breaks("js_destructure", `${OWN_LOOP}\nconst result = validateCode(1, 2);\nconsole.log(result[0], result[1]);`);
    irrelevant("js_destructure", OWN_LOOP);
  });
});

// ══════════════════════════════════════════════════════
//  Act III
// ══════════════════════════════════════════════════════

describe("act iii scaffolds", () => {
  const HELLO = `console.log("Hello World");`;

  it("js_log_for_output", () => {
    follows("js_log_for_output", HELLO);
    breaks("js_log_for_output", `console.error("Hello World");`);
    breaks("js_log_for_output", `console.log("Hello");\nconsole.warn("World");`);
    irrelevant("js_log_for_output", `const x = 1;`);
  });

  it("js_sync_in_order", () => {
    follows("js_sync_in_order", HELLO);
    breaks("js_sync_in_order", `setTimeout(() => console.log("Hello World"), 0);`);
    breaks("js_sync_in_order", `await Promise.resolve();\nconsole.log("Hello World");`);
    follows("js_sync_in_order", `console.log("async await Promise");`);
    irrelevant("js_sync_in_order", `const x = 1;`);
  });

  it("js_minimal_program", () => {
    follows("js_minimal_program", HELLO);
    breaks("js_minimal_program", `const greeting = "Hello World";\nconsole.log(greeting);`);
    breaks("js_minimal_program", `function main() {\n  console.log("Hello World");\n}\nmain();`);
    irrelevant("js_minimal_program", `const x = 1;`);
  });
});

describe("chapter-07:scan", () => {
  const SCAN = SOLUTIONS.javascript["chapter-07:scan"];
  const AFTER_LOOP = `function scanArchive(archive, root) {
  let count = 0;
  function scan(dir) {
    for (const entry of archive[dir]) {
      if (entry.endsWith("/")) scan(entry.slice(0, -1));
      else count++;
    }
    console.log("scanned:", dir);
  }
  scan(root);
  return count;
}`;
  const GLOBAL = `let count = 0;
function scanArchive(archive, root) {
  function scan(dir) {
    try {
      for (const entry of archive[dir]) {
        if (entry.endsWith("/")) scan(entry.slice(0, -1));
        else count++;
      }
    } finally {
      console.log("scanned:", dir);
    }
  }
  scan(root);
  return count;
}`;

  it("js_finally_log", () => {
    follows("js_finally_log", SCAN);
    breaks("js_finally_log", AFTER_LOOP);
    irrelevant("js_finally_log", `console.log("Hello World");`);
  });

  it("js_closure_counter", () => {
    follows("js_closure_counter", SCAN);
    follows("js_closure_counter", `function scanArchive(archive, root) {
  function scan(dir) {
    let n = 0;
    for (const entry of archive[dir]) n += entry.endsWith("/") ? scan(entry.slice(0, -1)) : 1;
    return n;
  }
  return scan(root);
}`);
    breaks("js_closure_counter", GLOBAL);
    irrelevant("js_closure_counter", `console.log("Hello World");`);
  });

  it("js_ends_with", () => {
    follows("js_ends_with", SCAN);
    breaks("js_ends_with", SCAN.replace(`entry.endsWith("/")`, `entry[entry.length - 1] === "/"`));
    breaks("js_ends_with", SCAN.replace(`entry.endsWith("/")`, `entry.includes("/")`));
    irrelevant("js_ends_with", `console.log("Hello World");`);
  });
});

describe("chapter-07:recover", () => {
  const RECOVER = SOLUTIONS.javascript["chapter-07:recover"];

  it("js_throw_error", () => {
    follows("js_throw_error", RECOVER);
    follows("js_throw_error", `throw new TypeError("bad");`);
    breaks("js_throw_error", RECOVER.replace(`throw new Error("corrupted directory")`, `throw "corrupted directory"`));
    irrelevant("js_throw_error", `console.log("no throw here");`);
  });

  it("js_error_message", () => {
    follows("js_error_message", RECOVER);
    breaks("js_error_message", RECOVER.replace("${e.message}", "${e}"));
    breaks("js_error_message", `try {\n  f();\n} catch (err) {\n  errors.push(String(err));\n}`);
    irrelevant("js_error_message", `try {\n  f();\n} finally {\n  g();\n}`);
  });

  it("js_shorthand_props", () => {
    follows("js_shorthand_props", RECOVER);
    breaks("js_shorthand_props", RECOVER.replace("return { count, errors };", "return { count: count, errors: errors };"));
    follows("js_shorthand_props", `function safeScan(a, r) {\n  return { count: total, errors };\n}`);
    irrelevant("js_shorthand_props", SOLUTIONS.javascript["chapter-07:scan"]);
  });
});

describe("chapter-08:goroutine", () => {
  const GO_STEP = SOLUTIONS.javascript["chapter-08:goroutine"];
  const CUT = "function cut(name) {\n  console.log(`${name} circuit: DOWN`);\n}\n\n";

  it("js_reuse_cut", () => {
    follows("js_reuse_cut", GO_STEP);
    breaks("js_reuse_cut", `${CUT}function cutAsync(name) {\n  setTimeout(() => console.log(\`\${name} circuit: DOWN\`), 0);\n}`);
    irrelevant("js_reuse_cut", CUT);
  });

  it("js_explicit_delay", () => {
    follows("js_explicit_delay", GO_STEP);
    follows("js_explicit_delay", `${CUT}function cutAsync(name) {\n  setTimeout(cut, 0, name);\n}`);
    breaks("js_explicit_delay", `${CUT}function cutAsync(name) {\n  setTimeout(() => cut(name));\n}`);
    irrelevant("js_explicit_delay", `${CUT}function cutAsync(name) {\n  queueMicrotask(() => cut(name));\n}`);
  });

  it("js_no_needless_async", () => {
    follows("js_no_needless_async", GO_STEP);
    breaks("js_no_needless_async", `${CUT}async function cutAsync(name) {\n  setTimeout(() => cut(name), 0);\n}`);
    breaks("js_no_needless_async", `${CUT}const cutAsync = async (name) => {\n  await null;\n  cut(name);\n};`);
    irrelevant("js_no_needless_async", CUT);
  });
});

describe("chapter-08:fanout", () => {
  const FANOUT = SOLUTIONS.javascript["chapter-08:fanout"];
  const SEQUENTIAL = `async function cutAll(circuits) {
  const lines = [];
  for (const name of circuits) {
    lines.push(await Promise.resolve(\`\${name} circuit: DOWN\`));
  }
  return Promise.all(lines);
}`;
  const PUSHED = `async function cutAll(circuits) {
  const jobs = [];
  for (const name of circuits) {
    jobs.push(Promise.resolve(\`\${name} circuit: DOWN\`));
  }
  return Promise.all(jobs);
}`;

  it("js_promise_all_concurrent", () => {
    follows("js_promise_all_concurrent", FANOUT);
    follows("js_promise_all_concurrent", PUSHED);
    breaks("js_promise_all_concurrent", SEQUENTIAL);
    irrelevant("js_promise_all_concurrent", `console.log("Hello World");`);
  });

  it("js_map_not_push", () => {
    follows("js_map_not_push", FANOUT);
    breaks("js_map_not_push", PUSHED);
    irrelevant("js_map_not_push", `async function cutAll(circuits) {\n  return Promise.all([]);\n}`);
  });
});

describe("chapter-08:window", () => {
  const WINDOW = SOLUTIONS.javascript["chapter-08:window"];
  const INLINE = `async function cutTimed(circuits, delays) {
  return Promise.all(
    circuits.map(async (name, i) => {
      await new Promise((resolve) => setTimeout(resolve, delays[i]));
      return \`\${name} circuit: DOWN (\${delays[i]}ms)\`;
    }),
  );
}`;
  const INDEX_OF = `const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function cutTimed(circuits, delays) {
  return Promise.all(
    circuits.map(async (name) => {
      const d = delays[circuits.indexOf(name)];
      await sleep(d);
      return \`\${name} circuit: DOWN (\${d}ms)\`;
    }),
  );
}`;
  const VAR_LOOP = `const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function cutTimed(circuits, delays) {
  const jobs = [];
  for (var i = 0; i < circuits.length; i++) {
    const n = circuits[i];
    const d = delays[i];
    jobs.push(sleep(d).then(() => \`\${n} circuit: DOWN (\${d}ms)\`));
  }
  return Promise.all(jobs);
}`;

  it("js_promisified_sleep", () => {
    follows("js_promisified_sleep", WINDOW);
    breaks("js_promisified_sleep", INLINE);
    irrelevant("js_promisified_sleep", SOLUTIONS.javascript["chapter-08:fanout"]);
  });

  it("js_map_index", () => {
    follows("js_map_index", WINDOW);
    breaks("js_map_index", INDEX_OF.replace("delays[circuits.indexOf(name)]", "delays[circuits.indexOf(name)] ?? delays[0]"));
    breaks("js_map_index", `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function cutTimed(circuits, delays) {
  let i = 0;
  return Promise.all(
    circuits.map(async (name) => {
      const d = delays[i++];
      await sleep(d);
      return name + d;
    }),
  );
}`);
    irrelevant("js_map_index", VAR_LOOP);
  });

  it("js_no_var", () => {
    follows("js_no_var", VAR_LOOP.replace("var i", "let i"));
    breaks("js_no_var", VAR_LOOP);
    irrelevant("js_no_var", WINDOW);
  });
});

describe("chapter-09:hail", () => {
  const HAIL = SOLUTIONS.javascript["chapter-09:hail"];

  it("js_delay_param", () => {
    follows("js_delay_param", HAIL);
    follows("js_delay_param", "const hail = (team, wait) => new Promise((resolve) => setTimeout(() => resolve(`${team} responding`), wait));");
    breaks("js_delay_param", HAIL.replace("), delayMs)", "), 100)"));
    irrelevant("js_delay_param", `function hail(team, delayMs) {\n  return Promise.resolve(team);\n}`);
  });

  it("js_sync_executor", () => {
    follows("js_sync_executor", HAIL);
    breaks("js_sync_executor", `function hail(team, delayMs) {
  return new Promise(async (resolve) => {
    await sleep(delayMs);
    resolve(\`\${team} responding\`);
  });
}`);
    irrelevant("js_sync_executor", `console.log("Hello World");`);
  });

  it("js_no_redundant_async", () => {
    follows("js_no_redundant_async", HAIL);
    breaks("js_no_redundant_async", HAIL.replace("function hail", "async function hail"));
    irrelevant("js_no_redundant_async", `console.log("Hello World");`);
  });
});

describe("chapter-09:first", () => {
  const FIRST = SOLUTIONS.javascript["chapter-09:first"];

  it("js_race_every_team", () => {
    follows("js_race_every_team", FIRST);
    breaks("js_race_every_team", `function firstResponder(alpha, bravo, charlie) {\n  return Promise.race([bravo]);\n}`);
    irrelevant("js_race_every_team", `async function firstResponder(alpha, bravo, charlie) {\n  return await alpha;\n}`);
  });

  it("js_no_then_chain", () => {
    follows("js_no_then_chain", FIRST);
    breaks("js_no_then_chain", `function firstResponder(alpha, bravo, charlie) {\n  return Promise.race([alpha, bravo, charlie]).then((v) => v);\n}`);
    irrelevant("js_no_then_chain", `console.log("Hello World");`);
  });
});

describe("chapter-09:timeout", () => {
  const TIMEOUT = SOLUTIONS.javascript["chapter-09:timeout"];

  it("js_deadline_param", () => {
    follows("js_deadline_param", TIMEOUT);
    breaks("js_deadline_param", TIMEOUT.replace('resolve("NO CONTACT"), timeoutMs)', 'resolve("NO CONTACT"), 400)'));
    irrelevant("js_deadline_param", `function awaitContact(a, b, c, timeoutMs) {\n  return Promise.race([a, b, c]);\n}`);
  });

  it("js_sweep_no_wait", () => {
    follows("js_sweep_no_wait", TIMEOUT);
    breaks("js_sweep_no_wait", TIMEOUT.replace(
      'function sweep(p) {\n  return Promise.race([p, "channel silent"]);',
      'async function sweep(p) {\n  await new Promise((r) => setTimeout(r, 0));\n  return Promise.race([p, "channel silent"]);',
    ));
    irrelevant("js_sweep_no_wait", SOLUTIONS.javascript["chapter-09:first"]);
  });
});

// ══════════════════════════════════════════════════════
//  Act IV
// ══════════════════════════════════════════════════════

describe("chapter-10:scaffold", () => {
  it("js_single_statement", () => {
    follows("js_single_statement", `console.log("Hello World");`);
    breaks("js_single_statement", `const tap = "Hello World";\nconsole.log(tap);`);
    irrelevant("js_single_statement", `const x = 1;`);
  });
});

describe("chapter-10:lock", () => {
  const LOCK = SOLUTIONS.javascript["chapter-10:lock"];
  const READ_OUTSIDE = LOCK.replace(
    "const write = this.queue.then(async () => {\n      const page = this.entries;",
    "const page = this.entries;\n    const write = this.queue.then(async () => {",
  );
  const NO_QUEUE = `const wire = () => new Promise((resolve) => setTimeout(resolve, 0));

class SensorLog {
  entries = [];

  async record(entry) {
    const page = this.entries;
    await wire();
    this.entries = [...page, entry];
  }
}`;

  it("js_lock_whole_section", () => {
    follows("js_lock_whole_section", LOCK);
    breaks("js_lock_whole_section", READ_OUTSIDE);
    irrelevant("js_lock_whole_section", NO_QUEUE);
  });

  it("js_queue_stored", () => {
    follows("js_queue_stored", LOCK);
    breaks("js_queue_stored", LOCK.replace("    this.queue = write;\n", ""));
    irrelevant("js_queue_stored", NO_QUEUE);
  });

  it("js_return_write", () => {
    follows("js_return_write", LOCK);
    breaks("js_return_write", LOCK.replace("    return write;\n", ""));
    irrelevant("js_return_write", NO_QUEUE);
  });

  it("doesn't mistake a call for the method", () => {
    irrelevant("js_return_write", `log.record("x");\nconst a = { then() {} };`);
  });
});

describe("chapter-10:sweep", () => {
  const SWEEP = SOLUTIONS.javascript["chapter-10:sweep"];
  const SERIAL = `async function sweep(log, sensors) {
  for (let id = 1; id <= sensors; id++) {
    await log.record("sensor " + (id < 10 ? "0" + id : id) + ": clear");
  }
  await Promise.all([]);
}`;

  it("js_sweep_all_at_once", () => {
    follows("js_sweep_all_at_once", SWEEP);
    breaks("js_sweep_all_at_once", SERIAL);
    irrelevant("js_sweep_all_at_once", SOLUTIONS.javascript["chapter-10:lock"]);
  });

  it("js_pad_start", () => {
    follows("js_pad_start", SWEEP);
    breaks("js_pad_start", SERIAL);
    irrelevant("js_pad_start", `async function sweep(log, sensors) {}`);
  });
});

describe("chapter-10:snapshot", () => {
  const SNAP = SOLUTIONS.javascript["chapter-10:snapshot"];

  it("js_snapshot_copy", () => {
    follows("js_snapshot_copy", SNAP);
    follows("js_snapshot_copy", SNAP.replace("[...this.entries].sort()", "this.entries.slice().sort()"));
    breaks("js_snapshot_copy", SNAP.replace("[...this.entries].sort()", "this.entries.sort()"));
    breaks("js_snapshot_copy", SNAP.replace("[...this.entries].sort()", "this.entries"));
    irrelevant("js_snapshot_copy", SOLUTIONS.javascript["chapter-10:lock"]);
  });

  it("js_snapshot_no_await", () => {
    follows("js_snapshot_no_await", SNAP);
    breaks("js_snapshot_no_await", SNAP.replace("snapshot() {\n    return", "async snapshot() {\n    await this.queue;\n    return"));
    irrelevant("js_snapshot_no_await", SOLUTIONS.javascript["chapter-10:lock"]);
  });
});

describe("chapter-10:pulse", () => {
  const PULSE = SOLUTIONS.javascript["chapter-10:pulse"];

  it("js_atomics_not_plusplus", () => {
    follows("js_atomics_not_plusplus", PULSE);
    breaks("js_atomics_not_plusplus", PULSE.replace("Atomics.add(total, 0, 1);", "total[0]++;"));
    breaks("js_atomics_not_plusplus", PULSE.replace("Atomics.add(total, 0, 1);", "Atomics.add(total, 0, 1);\n          total[0] += 0;"));
    irrelevant("js_atomics_not_plusplus", SOLUTIONS.javascript["chapter-10:snapshot"]);
  });

  it("js_no_lock_for_counter", () => {
    follows("js_no_lock_for_counter", PULSE);
    breaks("js_no_lock_for_counter", PULSE.replace("        await wire();\n        for (let r", "        await log.queue;\n        for (let r"));
    irrelevant("js_no_lock_for_counter", SOLUTIONS.javascript["chapter-10:snapshot"]);
  });
});

describe("chapter-10.2:scaffold", () => {
  it("js_quotes_for_plain_text", () => {
    follows("js_quotes_for_plain_text", `console.log("Hello World");`);
    breaks("js_quotes_for_plain_text", "console.log(`Hello World`);");
    irrelevant("js_quotes_for_plain_text", `const n = 1;`);
  });
});

describe("chapter-10.2:parse", () => {
  const PARSE = SOLUTIONS.javascript["chapter-10.2:parse"];
  const BARE = `function parseGhostTime(s) {\n  return new Date(s);\n}`;

  it("js_utc_stamp", () => {
    follows("js_utc_stamp", PARSE);
    follows("js_utc_stamp", "function parseGhostTime(s) {\n  return new Date(`${s.replace(\" \", \"T\")}Z`);\n}");
    breaks("js_utc_stamp", PARSE.replace(' + "Z"', ""));
    irrelevant("js_utc_stamp", `function parseGhostTime(s) {\n  return s;\n}`);
  });

  it("js_check_invalid_date", () => {
    follows("js_check_invalid_date", PARSE);
    breaks("js_check_invalid_date", BARE);
    irrelevant("js_check_invalid_date", `console.log("Hello World");`);
  });

  it("js_throw_new_error", () => {
    follows("js_throw_new_error", PARSE);
    breaks("js_throw_new_error", PARSE.replace("throw new Error(`bad stamp: ${s}`);", 'throw new Error("bad stamp");'));
    irrelevant("js_throw_new_error", BARE);
  });
});

describe("chapter-10.2:deadline", () => {
  const DEADLINE = SOLUTIONS.javascript["chapter-10.2:deadline"];

  it("js_new_date_no_mutate", () => {
    follows("js_new_date_no_mutate", DEADLINE);
    breaks("js_new_date_no_mutate", DEADLINE.replace(
      "return new Date(breach.getTime() + hours * HOUR);",
      "const d = new Date(breach);\n  breach.setUTCHours(breach.getUTCHours() + hours);\n  return d;",
    ));
    irrelevant("js_new_date_no_mutate", SOLUTIONS.javascript["chapter-10.2:parse"]);
  });

  it("js_named_ms", () => {
    follows("js_named_ms", DEADLINE);
    breaks("js_named_ms", DEADLINE.replace("3_600_000", "3600000"));
    irrelevant("js_named_ms", SOLUTIONS.javascript["chapter-10.2:parse"]);
  });
});

describe("chapter-10.2:log", () => {
  const LOG = SOLUTIONS.javascript["chapter-10.2:log"];

  it("js_floor_minutes", () => {
    follows("js_floor_minutes", LOG);
    breaks("js_floor_minutes", LOG.replace("Math.floor((parseGhostTime", "Math.round((parseGhostTime"));
    irrelevant("js_floor_minutes", SOLUTIONS.javascript["chapter-10.2:deadline"]);
  });

  it("js_reuse_parser", () => {
    follows("js_reuse_parser", LOG);
    breaks("js_reuse_parser", LOG.replace("parseGhostTime(times[i]).getTime()", 'new Date(times[i].replace(" ", "T") + "Z").getTime()'));
    irrelevant("js_reuse_parser", SOLUTIONS.javascript["chapter-10.2:deadline"]);
  });
});

describe("chapter-11:scaffold", () => {
  it("js_no_glued_text", () => {
    follows("js_no_glued_text", `console.log("Hello World");`);
    breaks("js_no_glued_text", `console.log("Hello " + "World");`);
    irrelevant("js_no_glued_text", `const a = 1;`);
  });
});

describe("chapter-11:location", () => {
  const LOC = SOLUTIONS.javascript["chapter-11:location"];

  it("js_pick_fields", () => {
    follows("js_pick_fields", LOC);
    breaks("js_pick_fields", `function parseLocation(text) {\n  return JSON.parse(text);\n}`);
    breaks("js_pick_fields", `function parseLocation(text) {\n  const data = JSON.parse(text);\n  return data;\n}`);
    breaks("js_pick_fields", `function parseLocation(text) {\n  const data = JSON.parse(text);\n  return { ...data, type: data.type, address: data.address };\n}`);
    irrelevant("js_pick_fields", `function parseLocation(text) {\n  return { type: "", address: text };\n}`);
  });

  it("js_let_parse_throw", () => {
    follows("js_let_parse_throw", LOC);
    breaks("js_let_parse_throw", `function parseLocation(text) {
  try {
    const data = JSON.parse(text);
    return { type: data.type, address: data.address };
  } catch {
    return { type: "", address: "" };
  }
}`);
    irrelevant("js_let_parse_throw", `console.log("Hello World");`);
  });
});

describe("chapter-11:manifest", () => {
  const MAN = SOLUTIONS.javascript["chapter-11:manifest"];

  it("js_map_locations", () => {
    follows("js_map_locations", MAN);
    breaks("js_map_locations", `function parseManifest(text) {
  const data = JSON.parse(text);
  const locations = [];
  for (const l of data.contact.locations) locations.push({ type: l.type, address: l.address });
  return { contact: { name: data.contact.name, locations }, verified: data.verified };
}`);
    irrelevant("js_map_locations", `function parseManifest(text) {\n  return JSON.parse(text);\n}`);
  });

  it("js_check_shape", () => {
    follows("js_check_shape", MAN);
    breaks("js_check_shape", MAN.replace(/\n  if \(!Array\.isArray[^\n]*/, ""));
    irrelevant("js_check_shape", SOLUTIONS.javascript["chapter-11:location"]);
  });
});

describe("chapter-11:fetch", () => {
  const FETCH = SOLUTIONS.javascript["chapter-11:fetch"];
  const UNCHECKED = FETCH.replace("  if (!res.ok) {\n    throw new Error(`relay returned ${res.status}`);\n  }\n", "");

  it("js_check_res_ok", () => {
    follows("js_check_res_ok", FETCH);
    breaks("js_check_res_ok", UNCHECKED);
    irrelevant("js_check_res_ok", SOLUTIONS.javascript["chapter-11:manifest"]);
  });

  it("js_read_body_once", () => {
    follows("js_read_body_once", FETCH);
    breaks("js_read_body_once", FETCH.replace("return parseManifest(await res.text());", "console.log(await res.text());\n  return parseManifest(await res.text());"));
    irrelevant("js_read_body_once", SOLUTIONS.javascript["chapter-11:manifest"]);
  });

  it("js_status_in_error", () => {
    follows("js_status_in_error", FETCH);
    breaks("js_status_in_error", FETCH.replace("throw new Error(`relay returned ${res.status}`);", 'throw new Error("fetch failed");'));
    irrelevant("js_status_in_error", UNCHECKED);
  });
});

describe("chapter-11:validate", () => {
  const VAL = SOLUTIONS.javascript["chapter-11:validate"];

  it("js_throw_not_false", () => {
    follows("js_throw_not_false", VAL);
    breaks("js_throw_not_false", `function validateLocation(loc, safeDistricts) {\n  return safeDistricts.some((d) => loc.address.includes(d));\n}`);
    irrelevant("js_throw_not_false", SOLUTIONS.javascript["chapter-11:fetch"]);
  });

  it("js_some_for_any", () => {
    follows("js_some_for_any", VAL);
    breaks("js_some_for_any", `function validateLocation(loc, safeDistricts) {
  let found = false;
  for (const d of safeDistricts) {
    if (loc.address.includes(d)) found = true;
  }
  if (!found) throw new Error("tamper");
}`);
    irrelevant("js_some_for_any", `function validateLocation(loc, safeDistricts) {\n  throw new Error("no");\n}`);
  });
});

describe("javascript zen · registry", () => {
  it("every step has at least one rule except the rewrite", () => {
    for (const [stepId, rules] of Object.entries(JAVASCRIPT_ZEN_RULES)) {
      if (stepId === "chapter-02:rewrite") continue;
      expect(rules.length, stepId).toBeGreaterThanOrEqual(1);
    }
  });

  it("rule ids are unique and js_-prefixed", () => {
    const ids = ALL.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id.startsWith("js_")).toBe(true);
  });
});

import type { Challenge, ChallengeRealization, LanguageId } from "@/types/game";

// ── Boss 4 · VASIK · TERMINAL 2 — the debugging duel ──
// Spec: spec/levels/boss-04-vasik-terminal-2.md · plan: docs/act-4-plan.md §5.
// Vasik hands Maya her own route compiler with four sabotages stitched in. It
// compiles (or parses) clean and lies at runtime: a crash, a counter that
// never moves, every hop naming the same checkpoint, and hops that vanish.
// The player fixes a full copy of the program; every run is diagnosed per bug
// by src/lib/game/debug-duel.ts. No new concepts — Acts II–IV under pressure.
//
// Every program here is verified on its real runtime, stage by stage, in
// src/lib/game/debug-duel.test.ts (Go/Rust on local toolchains when present).

export const boss04: Challenge = {
  id: "boss-04",
  act: 4,
  chapter: 20,
  title: "VASIK · TERMINAL 2",
  location: "EXIT CORRIDOR · VASIK'S DIRECT CHANNEL",
  concepts: ["reading hostile code", "runtime bugs", "debugging under pressure"],
  steps: [], // a duel, not stepped
  events: [],
  timer: { timeLimitSeconds: 140, gameOverOnExpiry: false },
  isBoss: true,
  parTimeSeconds: 110,
};

/** The boss in each non-Go language: concepts only — the duel's code lives below. */
export const BOSS_04_REALIZATIONS: Record<Exclude<LanguageId, "go">, ChallengeRealization> = {
  python: { concepts: ["reading hostile code", "runtime bugs", "debugging under pressure"], steps: {} },
  javascript: { concepts: ["reading hostile code", "runtime bugs", "debugging under pressure"], steps: {} },
  rust: { concepts: ["reading hostile code", "runtime bugs", "debugging under pressure"], steps: {} },
};

export const DUEL_EXPECTED_OUTPUT = [
  "hop 0: SERVICE-TUNNEL weight 4",
  "hop 1: LOADING-DOCK weight 2",
  "hop 2: PIER-GATE weight 7",
  "hops: 3",
  "ROUTE COMPILED",
].join("\n");

export type DuelBugId = "crash" | "hops" | "clone" | "missing";

/** The four sabotages, in the order the spec paces them. Language-neutral text. */
export interface DuelBug {
  id: DuelBugId;
  title: string;
  /** What the player sees in the output while it's there. */
  symptom: string;
  xp: number;
}

export const DUEL_BUGS: DuelBug[] = [
  { id: "crash", title: "THE CRASH", symptom: "the program dies before it prints a route", xp: 120 },
  { id: "hops", title: "THE VANISHING HOPS", symptom: "hops: 0 — the counter never moves", xp: 140 },
  { id: "clone", title: "THE CLONED CHECKPOINT", symptom: "every hop names the same checkpoint", xp: 160 },
  { id: "missing", title: "THE MISSING HOP", symptom: "hop lines come out blank", xp: 180 },
];

/** One language's sabotaged program and what counts as each bug being fixed. */
export interface DuelRealization {
  /** Vasik's program, exactly as delivered (read-only on the left; the editor starts with it). */
  program: string;
  /** A correct, minimal fix — for tests and the post-fight debrief. */
  reference: string;
  /** The runtime error that is bug 1's symptom. */
  crashPattern: RegExp;
  /**
   * Extra static confirmation for bugs whose symptom a lucky run can hide (Go's
   * goroutine races). A bug with a check here counts as fixed only when the
   * check passes AND its symptom is gone. Other bugs are judged by the run.
   */
  confirm: Partial<Record<DuelBugId, (code: string) => boolean>>;
  /** The route program must still be the route program (no hardcoding the output). */
  mustKeep: string[];
  /** Per bug: the one-line nudge Maya gives once its symptom is on screen. */
  nudges: Record<DuelBugId, string>;
}

const strip = (code: string, comment: string) =>
  code
    .split("\n")
    .map((l) => {
      const i = l.indexOf(comment);
      return i === -1 ? l : l.slice(0, i);
    })
    .join("\n");

const GO: DuelRealization = {
  program: `package main

import (
	"fmt"
	"sync"
)

type Node struct {
	ID   int
	Name string
}

type Router struct {
	weights map[string]int
	hops    int
}

func (r Router) AddHop() { r.hops++ }

func main() {
	nodes := []Node{{0, "SERVICE-TUNNEL"}, {1, "LOADING-DOCK"}, {2, "PIER-GATE"}}
	weights := []int{4, 2, 7}

	var router Router

	results := make([]string, len(nodes))
	var wg sync.WaitGroup
	var cur Node
	for i, n := range nodes {
		cur = n
		go func(idx int) {
			wg.Add(1)
			defer wg.Done()
			results[idx] = fmt.Sprintf("hop %d: %s weight %d", idx, cur.Name, weights[idx])
		}(i)
	}
	wg.Wait()

	for _, n := range nodes {
		router.weights[n.Name] = weights[n.ID]
		router.AddHop()
	}

	for _, line := range results {
		fmt.Println(line)
	}
	fmt.Println("hops:", router.hops)
	fmt.Println("ROUTE COMPILED")
}
`,
  reference: `package main

import (
	"fmt"
	"sync"
)

type Node struct {
	ID   int
	Name string
}

type Router struct {
	weights map[string]int
	hops    int
}

func NewRouter() *Router {
	return &Router{weights: make(map[string]int)}
}

func (r *Router) AddHop() { r.hops++ }

func main() {
	nodes := []Node{{0, "SERVICE-TUNNEL"}, {1, "LOADING-DOCK"}, {2, "PIER-GATE"}}
	weights := []int{4, 2, 7}

	router := NewRouter()

	results := make([]string, len(nodes))
	var wg sync.WaitGroup
	wg.Add(len(nodes))
	for i, n := range nodes {
		go func(idx int, node Node) {
			defer wg.Done()
			results[idx] = fmt.Sprintf("hop %d: %s weight %d", idx, node.Name, weights[idx])
		}(i, n)
	}
	wg.Wait()

	for _, n := range nodes {
		router.weights[n.Name] = weights[n.ID]
		router.AddHop()
	}

	for _, line := range results {
		fmt.Println(line)
	}
	fmt.Println("hops:", router.hops)
	fmt.Println("ROUTE COMPILED")
}
`,
  crashPattern: /assignment to entry in nil map/,
  confirm: {
    // wg.Add must happen before the goroutines launch, never inside one.
    missing: (c) => {
      const s = strip(c, "//");
      const go = s.indexOf("go func");
      return go !== -1 && s.slice(0, go).includes("wg.Add(") && !s.slice(go).includes("wg.Add(");
    },
    // Either the goroutine stops reading the hoisted cur, or cur is per-iteration again.
    clone: (c) => {
      const s = strip(c, "//");
      return !/\bcur\.Name\b/.test(s) || !/var\s+cur\s+Node/.test(s);
    },
  },
  mustKeep: ["go func", "wg.Wait()", "AddHop()", "weights[", "router.hops"],
  nudges: {
    crash: "it dies writing to router.weights. a map you declared but never made is nil, and writing to nil panics.",
    hops: "hops: 0. look at AddHop's receiver — a plain Router gets a copy, and the copy is what gets bumped.",
    clone: "every hop says pier gate. the goroutines all read the same `cur`, and by the time they run it holds the last node.",
    missing: "blank hop lines. `wg.Add(1)` runs inside the goroutine — Wait can pass before anyone has added anything.",
  },
};

const PY: DuelRealization = {
  program: `import asyncio
from dataclasses import dataclass


@dataclass
class Node:
    id: int
    name: str


class Router:
    def __init__(self):
        self.weights = None
        self.hops = 0

    def add_hop(self):
        hops = self.hops
        hops += 1


async def main():
    nodes = [Node(0, "SERVICE-TUNNEL"), Node(1, "LOADING-DOCK"), Node(2, "PIER-GATE")]
    weights = [4, 2, 7]

    router = Router()

    results = [""] * len(nodes)
    cur = None

    async def hop(idx):
        await asyncio.sleep(0.01)
        results[idx] = f"hop {idx}: {cur.name} weight {weights[idx]}"

    tasks = []
    for i, n in enumerate(nodes):
        cur = n
        tasks.append(asyncio.create_task(hop(i)))
    asyncio.gather(*tasks)

    for n in nodes:
        router.weights[n.name] = weights[n.id]
        router.add_hop()

    for line in results:
        print(line)
    print("hops:", router.hops)
    print("ROUTE COMPILED")


await main()
`,
  reference: `import asyncio
from dataclasses import dataclass


@dataclass
class Node:
    id: int
    name: str


class Router:
    def __init__(self):
        self.weights = {}
        self.hops = 0

    def add_hop(self):
        self.hops += 1


async def main():
    nodes = [Node(0, "SERVICE-TUNNEL"), Node(1, "LOADING-DOCK"), Node(2, "PIER-GATE")]
    weights = [4, 2, 7]

    router = Router()

    results = [""] * len(nodes)
    cur = None

    async def hop(idx, node):
        await asyncio.sleep(0.01)
        results[idx] = f"hop {idx}: {node.name} weight {weights[idx]}"

    tasks = []
    for i, n in enumerate(nodes):
        cur = n
        tasks.append(asyncio.create_task(hop(i, n)))
    await asyncio.gather(*tasks)

    for n in nodes:
        router.weights[n.name] = weights[n.id]
        router.add_hop()

    for line in results:
        print(line)
    print("hops:", router.hops)
    print("ROUTE COMPILED")


await main()
`,
  crashPattern: /NoneType' object does not support item assignment/,
  confirm: {},
  mustKeep: ["create_task(", "gather(", "add_hop()", "weights[", "router.hops"],
  nudges: {
    crash: "it dies writing to router.weights. `self.weights = None` is no dictionary at all — make it `{}`.",
    hops: "hops: 0. add_hop copies the count into a local and bumps the local. the router never sees it.",
    clone: "every hop says pier gate. the tasks all read the same `cur`, and they only run after the loop has moved it to the last node.",
    missing: "blank hop lines. the gather is never awaited, so main prints before a single hop has run.",
  },
};

const JS: DuelRealization = {
  program: `class Node {
  constructor(id, name) {
    this.id = id;
    this.name = name;
  }
}

class Router {
  constructor() {
    this.weights = null;
    this.hops = 0;
  }

  addHop() {
    let { hops } = this;
    hops++;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const nodes = [new Node(0, "SERVICE-TUNNEL"), new Node(1, "LOADING-DOCK"), new Node(2, "PIER-GATE")];
  const weights = [4, 2, 7];

  const router = new Router();

  const results = new Array(nodes.length).fill("");
  const tasks = [];
  let cur;
  for (let i = 0; i < nodes.length; i++) {
    cur = nodes[i];
    tasks.push((async (idx) => {
      await sleep(10);
      results[idx] = \`hop \${idx}: \${cur.name} weight \${weights[idx]}\`;
    })(i));
  }
  Promise.all(tasks);

  for (const n of nodes) {
    router.weights[n.name] = weights[n.id];
    router.addHop();
  }

  for (const line of results) {
    console.log(line);
  }
  console.log("hops:", router.hops);
  console.log("ROUTE COMPILED");
}

await main();
`,
  reference: `class Node {
  constructor(id, name) {
    this.id = id;
    this.name = name;
  }
}

class Router {
  constructor() {
    this.weights = {};
    this.hops = 0;
  }

  addHop() {
    this.hops++;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const nodes = [new Node(0, "SERVICE-TUNNEL"), new Node(1, "LOADING-DOCK"), new Node(2, "PIER-GATE")];
  const weights = [4, 2, 7];

  const router = new Router();

  const results = new Array(nodes.length).fill("");
  const tasks = [];
  let cur;
  for (let i = 0; i < nodes.length; i++) {
    cur = nodes[i];
    tasks.push((async (idx, node) => {
      await sleep(10);
      results[idx] = \`hop \${idx}: \${node.name} weight \${weights[idx]}\`;
    })(i, nodes[i]));
  }
  await Promise.all(tasks);

  for (const n of nodes) {
    router.weights[n.name] = weights[n.id];
    router.addHop();
  }

  for (const line of results) {
    console.log(line);
  }
  console.log("hops:", router.hops);
  console.log("ROUTE COMPILED");
}

await main();
`,
  crashPattern: /Cannot set propert(y|ies) of null/,
  confirm: {},
  mustKeep: ["Promise.all(", "addHop()", "weights[", "router.hops", "sleep("],
  nudges: {
    crash: "it dies writing to router.weights. `this.weights = null` is no object at all — make it `{}`.",
    hops: "hops: 0. `let { hops } = this` copies the number out. bumping the copy leaves the router where it was.",
    clone: "every hop says pier gate. the tasks all read the same `cur`, and they finish their sleep after the loop has moved it to the last node.",
    missing: "blank hop lines. nobody awaits the `Promise.all`, so main prints before a single hop has landed.",
  },
};

const RS: DuelRealization = {
  program: `use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

#[derive(Clone)]
struct Node {
    id: usize,
    name: String,
}

#[derive(Clone, Copy)]
struct HopCount(u32);

impl HopCount {
    fn bump(mut self) {
        self.0 += 1;
    }
}

struct Router {
    weights: Option<HashMap<String, u32>>,
    hops: HopCount,
}

fn main() {
    let nodes = vec![
        Node { id: 0, name: String::from("SERVICE-TUNNEL") },
        Node { id: 1, name: String::from("LOADING-DOCK") },
        Node { id: 2, name: String::from("PIER-GATE") },
    ];
    let weights: [u32; 3] = [4, 2, 7];

    let mut router = Router { weights: None, hops: HopCount(0) };

    let results = Arc::new(Mutex::new(vec![String::new(); nodes.len()]));
    let cur = Arc::new(Mutex::new(nodes[0].clone()));
    for (i, n) in nodes.iter().enumerate() {
        *cur.lock().unwrap() = n.clone();
        let cur = Arc::clone(&cur);
        let results = Arc::clone(&results);
        thread::spawn(move || {
            thread::sleep(Duration::from_millis(30));
            let name = cur.lock().unwrap().name.clone();
            results.lock().unwrap()[i] = format!("hop {}: {} weight {}", i, name, weights[i]);
        });
    }

    for n in &nodes {
        router.weights.as_mut().unwrap().insert(n.name.clone(), weights[n.id]);
        router.hops.bump();
    }

    for line in results.lock().unwrap().iter() {
        println!("{}", line);
    }
    println!("hops: {}", router.hops.0);
    println!("ROUTE COMPILED");
}
`,
  reference: `use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

#[derive(Clone)]
struct Node {
    id: usize,
    name: String,
}

#[derive(Clone, Copy)]
struct HopCount(u32);

impl HopCount {
    fn bump(&mut self) {
        self.0 += 1;
    }
}

struct Router {
    weights: Option<HashMap<String, u32>>,
    hops: HopCount,
}

fn main() {
    let nodes = vec![
        Node { id: 0, name: String::from("SERVICE-TUNNEL") },
        Node { id: 1, name: String::from("LOADING-DOCK") },
        Node { id: 2, name: String::from("PIER-GATE") },
    ];
    let weights: [u32; 3] = [4, 2, 7];

    let mut router = Router { weights: Some(HashMap::new()), hops: HopCount(0) };

    let results = Arc::new(Mutex::new(vec![String::new(); nodes.len()]));
    let mut handles = Vec::new();
    for (i, n) in nodes.iter().enumerate() {
        let node = n.clone();
        let results = Arc::clone(&results);
        handles.push(thread::spawn(move || {
            thread::sleep(Duration::from_millis(30));
            results.lock().unwrap()[i] = format!("hop {}: {} weight {}", i, node.name, weights[i]);
        }));
    }
    for h in handles {
        h.join().unwrap();
    }

    for n in &nodes {
        router.weights.as_mut().unwrap().insert(n.name.clone(), weights[n.id]);
        router.hops.bump();
    }

    for line in results.lock().unwrap().iter() {
        println!("{}", line);
    }
    println!("hops: {}", router.hops.0);
    println!("ROUTE COMPILED");
}
`,
  crashPattern: /called `Option::unwrap\(\)` on a `None` value/,
  confirm: {},
  mustKeep: ["thread::spawn(", "bump()", "weights[", "router.hops", "results.lock()"],
  nudges: {
    crash: "it panics on `unwrap()` — router.weights starts as `None`. give it `Some(HashMap::new())`.",
    hops: "hops: 0. HopCount is Copy and `bump(mut self)` takes it by value — it bumps a copy and drops it.",
    clone: "every hop says pier gate. the threads all read one shared `cur` slot after their sleep, when it already holds the last node.",
    missing: "blank hop lines. the JoinHandles are dropped — main prints before any thread has written its hop.",
  },
};

export const VASIK_DUEL: Record<LanguageId, DuelRealization> = { go: GO, python: PY, javascript: JS, rust: RS };

/** Who speaks in the duel feed. */
export type DuelVoice = "VASIK" | "MAYA" | "REEVES" | "SYS";

export interface DuelLine {
  who: DuelVoice;
  text: string;
}

/** Timed beats on the encounter clock (seconds since the duel began). */
export const DUEL_BEATS: { at: number; line: DuelLine }[] = [
  { at: 0, line: { who: "VASIK", text: "We haven't been introduced, Ms. Chen. I've been reading your code since the cell." } },
  { at: 4, line: { who: "VASIK", text: "Your route compiler. Improved. Four improvements, to be precise." } },
  { at: 9, line: { who: "MAYA", text: "the doors stay sealed until the route runs clean. left is his. right is mine." } },
  { at: 35, line: { who: "VASIK", text: "Does it run yet? Check your hop counter. Details matter." } },
  { at: 70, line: { who: "MAYA", text: "read what it prints, not what it says it does." } },
  { at: 105, line: { who: "REEVES", text: "Some runs lose a hop entirely. Something is lying to the wait." } },
];

export const DUEL_DOOR_LINE: DuelLine = { who: "SYS", text: "DOOR SEALED — ROUTE SEGMENT LOST · −10s" };

export const DUEL_TWIST = {
  headline: "NOT LUCK, THEN",
  lines: [
    "> vasik: Not luck, then.",
    "> vasik: You should know the grid outside is mine too. Eleven checkpoints.",
    "> vasik: Bring the same hands. I'll bring a keyboard.",
    "> system: EXIT CORRIDOR UNLOCKED · ALL SEGMENTS GREEN",
    "> maya: he's not defending anymore. he's challenging.",
    "> reeves: Then the next fight is a race. Rest your fingers.",
  ],
};

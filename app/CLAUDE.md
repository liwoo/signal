# SIGNAL — Project Rules

## What This Is

A narrative coding game teaching Go (and, for every built chapter — Act I, Ch 4/4.2, Acts III–IV — Python, JavaScript and Rust) through an escape thriller. Next.js 16 + React 19 + Tailwind 4 + TypeScript 5.

## Non-Negotiable Rules

### Styling

- **Use `var()` for all colors and fonts.** `text-[var(--color-signal)]`, never `text-green-400` or `text-[#6effa0]`.
- **No `rounded-*` classes. No `border-radius`.** Everything is sharp rectangles — this is a terminal.
- **No `shadow-*` classes. No `box-shadow`.** Glow effects use `text-shadow` in CSS, not Tailwind utilities.
- **Fonts via variable reference only.** `font-[family-name:var(--font-display)]` for Orbitron, `font-[family-name:var(--font-mono)]` for JetBrains Mono. Body default is already JetBrains Mono.
- Color palette is in `src/app/globals.css` under `@theme inline`. Do not add new colors without reading the existing palette first.
- **Exception — the teacher console (`/teach`).** Teachers get a standard shadcn-style dashboard, not the terminal look: rounded cards, shadows, Geist, neutral palette, light + dark. It uses the hand-built primitives in `src/components/teacher-ui/` (Button, Card, Badge, Table, Dialog, Sheet, DropdownMenu…) and `tc-*` tokens that only resolve inside `.teacher-ui` (globals.css). Never use `tc-*` tokens or teacher-ui primitives in the game, and never use game tokens in the console. Don't run `shadcn init` — it would overwrite the game's `--color-background`/`--color-border` tokens. Student-facing screens (`/join`) stay in the game look.

### Architecture

- **Game logic in `src/lib/game/` must be pure functions.** No React imports, no DOM, no localStorage. Takes inputs, returns outputs.
- **Never call localStorage/sessionStorage directly.** Use `src/lib/storage/local.ts` helpers (`loadProgress()`, `saveStats()`, etc.).
- **All game types live in `src/types/game.ts`.** Don't create parallel interfaces elsewhere.
- **Named exports only.** `export function X()`, never `export default`.
- **`"use client"` on any component with state, effects, or event handlers.**
- **Code editor uses transparent-textarea overlay pattern.** Syntax highlighting via the active language's tokenizer renders into a `<pre>`, input captured by a transparent `<textarea>` on top. Vim mode lives in `src/hooks/useVim.ts` — never add vim logic to the editor component directly.
- **Never import a language directly.** Editor, engine, zen, notes, and boss code resolve `getLanguageService(language)` (`src/lib/lang/registry.ts`); components below `GameRouter` read it from `LanguageProvider` (`useLanguage()`/`useLanguageService()`). `lib/go/*`, `lib/javascript/*`, `lib/python/*` sit behind that seam. See `../spec/infrastructure/languages.md`.

### Content

- **Maya speaks lowercase.** No caps except the `||COMPLETE||` token. No exclamation marks. No bullet points. No markdown formatting.
- **`||COMPLETE||` token is sacred.** It's how the game detects correct submissions. Never remove it from prompt logic.
- **Every challenge needs a spec first.** Specs live in `../spec/levels/`. Don't create challenge data without a corresponding spec.
- **The Concept Tracker shows the WHOLE game, built + unbuilt.** `src/data/curriculum.ts` is a forward-looking roadmap: all 9 acts / 24 chapters (from `docs/design.md`). Built chapters pull `concepts` straight from their `Challenge` (auto-synced) and carry a `chapterId`; planned chapters list static concepts and have NO `chapterId` → rendered dim with a "SOON" tag so players see the road ahead. `src/lib/game/curriculum.ts` → `summarizeCurriculum()` marks each chapter covered/current/upcoming/planned from `completedChapterIds` (derived from SAVED progress via `completedChapterIdsFor`, never the chapter cursor) + active `challenge.id`, and gives the current chapter partial credit for cleared steps (`currentSteps`); the % is over PLAYABLE (built) concepts, with `planned` surfaced as "+N AHEAD". Renders as a far-right rail on desktop (`ConceptTracker`, ≥lg) and behind a "CONCEPTS LEARNED · N%" entry in the mobile MORE tab. **When you build a planned chapter, set its `chapterId` in curriculum.ts** so it lights up; concepts stay deduped (first occurrence wins).
- **Every step leads with the WHY.** Set `ChallengeStep.stake` — one plain-language sentence, ZERO code words, on what this step does for Maya / the escape. Playtests (Oct 2026) showed non-coders can finish a step without ever knowing why they wrote it. `stake` renders as the green "WHY" block (MissionPanel) + the prominent ObjectiveBar line; `brief` is the short WHAT (the action, one line). Maya's step `intro` (engine bank) should also open with the stake, not a package/import/main enumeration. Keep all three short — reading is the #1 complaint.

### Languages (Go · Python · JavaScript · Rust)

- **The step is the spine; the code is the realization.** A `ChallengeStep`'s story fields (stake, XP, events, rush, timer) are shared. Code-shaped fields are realized per language in `src/data/challenges/<lang>/` and merged by `realizeChallenge(challenge, lang)`. Go is authored inline in the chapter files. A chapter appears in a language only if it has a realization for every step.
- **Every non-Go step grades by `expectedOutput`** (scaffolds too — `Hello World`). Use per-language `expectedOutput` when idiomatic output differs (Python's `True`); don't contort code to force identical bytes.
- **`requiredCode` must not be satisfiable by the hardcoded answer string** — JS/Python check it against code with import lines stripped. Pick names that don't appear in the expected output (JS `cell`/`sublevel`).
- **Rust ships every built chapter** (Act I + LOCKMASTER, Ch 4/4.2, Ch 7–9 + Kira, Ch 10/10.2/11 + Vasik T2; `docs/rust-act-1-plan.md`, design choices in `../spec/infrastructure/languages.md` §Divergences). It compiles on the Rust Playground through `/api/rust` (one file: harness swaps `fn main`, a shipped `cellblock.rs` is inlined on the player's `mod cellblock;` line). Tests use a local `rustc` (`installLocalRustc()`), never the network. Rust threads sleep on a **real clock** (no virtual time like the other sandboxes) — keep Ch 8/9-style delays small with wide timing margins. Rust banks are split per act (`banks/rust.ts`, `rust-act2.ts`, `rust-act3.ts`); shared code readers live in `banks/rust-read.ts` — import from there, never from `rust.ts` (circular). Tests iterate `chaptersRealizedIn(lang)`, so a partial language is held to the full contract for the chapters it plays; `TAKEAWAYS` and `ALLEGIANCE` are total over `LanguageId`. Every `println!` in Maya's lines must sit in backticks (the voice check bans bare `!`).
- **Per-language content keys off the shared ids:** banks `src/lib/ai/banks/<lang>.ts`, zen `src/lib/game/zen-<lang>.ts` (ids `js_*`/`py_*`/`rs_*`) + `src/data/zen-examples.<lang>.ts`, notes `src/data/beginner-notes.<lang>.ts` (no Go diagram blocks). Add a reference solution to the act's fixtures (`src/lib/lang/act1.fixtures.ts` — incl. Rust, `act2.fixtures.ts`, `act3.fixtures.ts`, Act IV one file per language `act4.<lang>.fixtures.ts`; Go reference solutions in `act3.go.fixtures.ts` / `act4.go.fixtures.ts`, run by `act3-go.test.ts` / `act4-go.test.ts` when a local `go` toolchain exists) for every new step and list a newly realized chapter in `src/lib/lang/fixtures.ts`; `golden.test.ts` and `content.test.ts` enforce the rest.
- **Async code runs on a virtual clock** in the Go/Python/JS sandboxes (Go Playground's fake time; Python's `_SignalLoop`; JS's sandbox timers). Harnesses may use top-level `await` and measure time (`loop.time()`, `performance.now()`); sleeps are instant. See `../spec/infrastructure/languages.md`.
- **Other voices on the channel.** `TimedEvent.speaker` (`KIRA` / `REEVES` / `GHOST`) renders a story beat in that voice's colour (`--color-kira`, paper for Reeves, danger for GHOST). Maya stays lowercase; Kira and Reeves speak in sentence case.
- **JS template literals in Maya's text:** inline code can't nest backticks — wrap it in a double-backtick span: ``console.log(`x ${y}`)``.
- **Progress is per language** (`ProgressStore.byLanguage`); XP/hearts/library are shared. Never read `progress.completedChapters` directly — use `progressFor(store, lang)`.
- **Save the moment a step clears, with a checkpoint.** `useGame` emits `SavePayload.checkpoint` (next step + code) or `completedChapter` right when a step passes — never defer saves behind Maya's "continue" taps. `PlayerProgress.resume` (reduced by the pure `applyProgressSave` in `src/lib/game/progress.ts`) lets a reload land back on that step and skip the already-played intro beat. Saves are stamped (`PersistedState.meta`); the cloud backend reconciles cloud vs local mirror with `reconcileSaves()` on load.

### File Organization

```
src/
├── app/           # Next.js routes and layouts
├── components/
│   ├── game/      # HUD, editor, chat, energy bar
│   ├── story/     # TypeText, TwistReveal, Interrupt
│   ├── ui/        # Button, Panel, Badge
│   └── layout/    # Page shells
├── data/
│   └── challenges/ # Challenge definitions (chapter-XX.ts, boss-XX.ts)
├── hooks/         # React hooks (state orchestration)
├── lib/
│   ├── ai/        # LLM backend detection, prompt builders
│   ├── game/      # Pure game logic (xp, energy, streaks)
│   └── storage/   # localStorage/sessionStorage wrappers
└── types/         # TypeScript types (game.ts is the source of truth)
```

### Hints, Onboarding & Shipped Packages (current patterns — follow these)

- **Hints = the "STUCK?" helper, in the chat only.** A step's `quickCheck` is NOT a quiz — it's a hint FAQ. Shape (`src/types/game.ts`): `QuickCheck { prompt?, items: { question, answer }[] }`. Each item is a question the player is *stuck WITH* ("how do i declare a package?") that reveals Maya's answer as a hint. Rendered by `ChatQuickCheck`/`QuickCheck` in `src/components/game/QuickCheck.tsx`.
- **The `? HINT` button lives in `ChatPanel`'s input row and is always present** (see `quickCheck` + `stuck` props). It opens the STUCK? helper as a focused popout (`HintOverlay` in `QuickCheck.tsx`): a `fixed inset-0` card over a blurred backdrop, larger/clearer than the inline chat, closed by the ✕, Escape, or a backdrop tap. **The hint is closed by default and must never linger** — `ChatPanel` snaps it shut on step change AND whenever Maya moves the story on (a new message lands → `lastMsgId` changes). Do NOT re-add: the progressive-hint XP ladder UI (removed from `ObjectiveBar`/`MissionPanel`), the 3s idle auto-popup, or scripted "tap HINT above the code" nudges. All hinting flows through the chat button.
- **Never inject scaffold/comment "starter code" into the editor.** Prefer `starterCode: null` (carry the player's own code forward). Put all guidance in the chat (Maya intro + hint ladder + quickCheck), not as editor clutter.
- **Steps can ship a real Go package to import** via `ChallengeStep.compileModule` (`CompileModule` in `game.ts`). The engine wraps the player's code + the package into a Go Playground **txtar module** (`buildModuleSource` in `src/lib/ai/engine.ts`); `StepTestConfig.compileModule` is threaded from `useGame.ts`. Prevent hardcoding with `expectedOutput` + `requiredCode` (must reference the package's exported names). Example: Chapter 1 Step 2 ships `terminal/cellblock` (exports `Cell` const, `Sublevel` var).
- **Autocomplete for shipped packages is automatic.** `extraPackagesFromModule(compileModule)` (in `src/lib/go/completions.ts`) parses exported `const`/`var`/`func`/`type`; `play/page.tsx` passes the result as `CodeEditor`'s `extraPackages` prop. So `pkg.` lists members and a bare prefix suggests the package once imported. Don't hardcode game packages into the stdlib registry.
- **Every chapter's scaffold step starts by printing `Hello World` into an empty editor** (`starterCode: ""`, no injected code) — printing teases out package/import/main naturally. Don't frame scaffold steps as "set up the skeleton." Example follow-on: Ch1 Step 2 imports `terminal/cellblock` and prints `Cell`/`Sublevel` (teaches importing a package's exported members, blocks hardcoding).

### Test / Transmit, Pace & Takeaways

- **TEST is free, TRANSMIT counts.** `useGame.testCode` runs the same grading as a transmission but is not an attempt, never messages Maya, and doesn't touch the first-try bonus; the clock keeps running. Both show the mission-check panel (runs / uses / output + expected-vs-actual diff) from `MayaResponse.report`. Keep button labels stable (`▷ TEST`, `TRANSMIT TO MAYA ▸`). Spec: `../spec/infrastructure/test-transmit-pace-takeaway.md`.
- **Pace is separate from guided mode.** `settings.pace` (`study` = no countdown, no rush, no time rewards; unset = `thriller`) is passed to `useGame`. Guided mode is instruction, pace is pressure.
- **First session is one choice per screen** (hook → what you know → pace), driven by `onboarding` state in `GameRouter`. Don't add choices to the intro panel.
- **Every realized chapter needs a takeaway** in `src/data/takeaways.ts` (headline, pattern, per-language snippet rule + fallback, why, where it's used, one transfer question). `takeaway.test.ts` enforces it. Preview all of this at `/dev/ux`.

### Mobile game feel (Act I)

- **Spec: `../spec/infrastructure/mobile-game-feel.md`.** Phone players build ch1's first program from pieces (`ChallengeStep.arrange`), get per-step code chips (`chips`, `|` = cursor), and slide to transmit; every clear plays the transmit cam (`consequence`, parsed from the real output) before the reward card; clean transmits in a row are a combo (`STREAK_TIERS`); steps earn ★ cleared · first try · clean code (`PlayerProgress.stepStars`, best kept).
- **Every Act I step needs `chips` in every language and a `consequence` on the spine** — `src/lib/lang/game-feel.test.ts` enforces it. Chips are the step's NEW pieces only (they fade by curriculum). Don't add `arrange` puzzles beyond first contact; blocks are a ramp, not the game.
- **Feel goes through `useFeel().cue(...)`** (`components/game/FeelContext.tsx`, vocabulary in `lib/game/feel.ts`). Never call `navigator.vibrate` or build ad-hoc Web Audio elsewhere. UI "feel" sounds are synthesized (`lib/audio/synth.ts`, 0 KB); recorded SFX stay for voice/ambience/stingers — pass `{ silent: true }` when a recorded sting already covers the moment.
- Preview: `/dev/feel?screen=arrange|chips|cam|reward&lang=…&step=…`.

### Story branches (Act IV on)

- **Kira's verdict changes the clock, not the code.** `Challenge.branches` (`a` trusted / `b` rejected → `timeLimitSeconds`, `rushDeltaSeconds`) and `TimedEvent.branch` (a beat that only fires on one path) are resolved by the pure `applyStoryBranch` (`src/lib/game/branch.ts`) inside `chaptersFor(language, storyBranch)` in `play/page.tsx`. No verdict plays branch `b`'s beats on the base clock. Never branch harnesses or expected outputs — every language would need a second golden set.
- **The Go Playground has no sockets.** `httptest.NewServer` times out there; Ch 11's harness swaps `http.DefaultTransport` for an in-memory relay instead. Python/JS/Rust import a shipped `relay` module (requests / fetch / reqwest-blocking shaped). Rust also ships a small `json` module (serde_json's `Value` API) — no crates locally.

### Debugging duel (Act IV — Vasik Terminal 2)

- `ChapterConfig.duel` routes to `DebugDuelBoss` (`src/components/boss/duel/`): Vasik's sabotaged program read-only on the left, the player's copy on the right, 140s clock, a door seals (−10s) every 25s without progress. Programs + per-language bug nudges live in `src/data/challenges/boss-04.ts`; diagnosis, clock and XP are pure in `src/lib/game/debug-duel.ts`. Every stage of every language's program is verified on its real runtime in `debug-duel.test.ts`. Preview `/dev/vasik?lang=…[&study=1]`.

### Judgment boss (Act III — Kira)

- Boss 3 is not a fight: `ChapterConfig.allegiance` routes to `AllegianceBoss` (study → prose verdict → optional redemption). No hearts, no game over. Rules are pure in `src/lib/game/allegiance.ts` (marks, the offline explanation grader, outcome matrix, XP). The verdict saves to `PlayerProgress.kiraVerdict`/`storyBranch` (A trusted, B rejected) for Act IV. Preview `/dev/kira?lang=…`.

### Adventure Levels (playable story beats)

- **Cinematics are now playable.** Each chapter's intro and aftermath is an `AdventureLevel` (`src/lib/adventure/levels.ts`): a Sims-style 3D stealth beat where the player steers Maya and she only relinquishes control at her terminal. `ChapterConfig.introLevel` / `completeLevel` in `play/page.tsx`; the old `introScenes` / `completeScenes` are the WebGL fallback only.
- **The field manual.** Reeves' book *GO: A Field Manual* (`src/data/book.ts`) is the teaching device: every intro level hides exactly one chapter (`B` tile + `TAKE THE PAGES` objective before the terminal — enforced by tests), and the found chapter is the chapter's beginner notes rendered as a real book by `src/components/book/BookReader.tsx` (which replaced `BeginnerOverlay` in the pre-round flow). Preview: `/dev/book?chapter=<id>`. Reeves is she/her.
- **Sim logic is pure** (`src/lib/adventure/{grid,sim}.ts`, no React/DOM); rendering lives in `src/components/adventure/`. New levels must pass `src/lib/adventure/levels.test.ts` (reachability, guard routes, lowercase voice). See `.claude/skills/adventure-level/` for the map legend, objective/cue shapes, and the `/dev/adventure` + `test-visual/*adventure*.mjs` QA loop.

## Reference Files

- **Design doc:** `../docs/design.md` — game mechanics, story arc, curriculum map
- **Level specs:** `../spec/levels/` — per-chapter/boss requirements
- **Infrastructure specs:** `../spec/infrastructure/` — LSP, LLM, testing, persistence, auth, analytics
- **Prototype:** `../inspo/inspo.jsx` — working single-file prototype (read for patterns, don't copy inline styles)
- **Skills:** `.claude/skills/` — detailed how-to guides for content authoring, components, game logic, story, prompts, sprite art, visual testing

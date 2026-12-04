# Mobile game feel (Act I)

Why: 90% of players are on phones (83% Android). The first classroom cohort
showed an 8% activation cliff: players reached chapter 1 and left before
writing a line. Playtests said getting it right "didn't feel rewarding" and
non-coders didn't know what their code did. This layer makes a phone session
feel like a game without adding screens or panels (one idea per screen).

Source audit: the "make it feel like a GAME" report (Dec 2026). This spec
covers what shipped for Act I in Go, Python, JavaScript and Rust.

## What the player gets

| Mechanic | Where | Phone only? |
|---|---|---|
| **Build the program** (Parsons puzzle) | Ch1 step 1 replaces the empty editor with the program's shuffled pieces. Tap to place, tap to take back, drag lines to reorder. `⌨ TYPE IT` leaves for the keyboard and keeps what was built. Lines light ✓ when in the right place. | yes |
| **Code chips** | Every Act I step ships the pieces it is built from as a scrolling chip row above the symbol keys. `|` marks where the cursor lands (`fmt.Println(|)`). Chips are only the step's *new* pieces, so they fade out chapter by chapter (in Go the ch1 scaffold has five, the ch3 scaffold one). | yes |
| **Slide to transmit** | TRANSMIT TO MAYA is a bolt you slide across (80% of the track). A tap nudges it instead of spending an attempt. Keyboard/switch users still activate it as a button. TEST stays a plain button (it's free). | yes |
| **Transmit cam** | A cleared step first plays what the program did in Maya's world (2–3.5 s, tap to skip), then the reward card. Built from the program's real output, so it works in every language. | no |
| **Combo** | Clean transmits in a row multiply step XP using the existing `STREAK_TIERS` (×1.2 at 2 … ×2.0 at 5). A rejected transmit breaks it; TEST never touches it. Shown live in the TopBar and as a `COMBO ×1.4 +N` badge. | no |
| **Three-star steps** | ★ cleared · ★ first try · ★ clean code (every relevant zen rule passed). The best per step is saved (`PlayerProgress.stepStars`) and the chapter total shows in the win modal. | no |
| **Haptics + synth sounds** | One shared vocabulary of cues (`tick snap lift success error ready transmit danger crit knock unlock`). Vibration on Android Chrome; UI sounds are synthesized with Web Audio (0 KB download). Recorded `.ogg` stays for voices, ambience and stingers. LOCKMASTER buzzes on hits, damage, arming and the result. | vibration: phones |

## Data

All new step fields live on `ChallengeStep` (`src/types/game.ts`):

- `chips?: string[]` — realized per language (`StepRealization.chips`). Go is authored inline in `chapter-0X.ts`.
- `arrange?: ArrangePuzzle` — `{ unit: "line" | "token", pieces, decoys }`. In line mode an empty string is a blank line after the piece before it (not a tile). Realized per language. Only `chapter-01:scaffold` has one: lines in Go and Rust, tokens in Python and JavaScript (their Hello World is one line).
- `consequence?: StepConsequence` — `{ kind, caption }` on the spine (language-neutral). Kinds: `signal` (terminal lights with the first line), `locate` (pin drops on the cell's sublevel), `keypad` (keys light in printed order), `door` (keys in access colours, door opens on OVERRIDE), `shaft` (junction totals fill gauges), `gate` (totals against the >100 line, the gate opens if any pass).

Like `quickCheck`, `chips` and `arrange` never leak from the Go spine into another language (`realize.ts`).

## Code

- Pure: `src/lib/game/{feel,combo,stars,arrange,chips,consequence}.ts`, plus `reward.ts` (combo XP, stars) and `progress.ts` (best stars per step).
- Audio: `src/lib/audio/synth.ts`. Feel provider: `src/components/game/FeelContext.tsx` (`useFeel().cue(...)`; does nothing outside a provider; respects `prefers-reduced-motion`, the ≋ toggle (`PlayerSettings.hapticsEnabled`) and the sound setting; skips vibration before the first tap).
- UI: `ArrangeBoard`, `SlideToTransmit`, chips row in `CodeEditor`, `TransmitCam` (`components/story`), stars in `RewardCard` and `WinModal`, combo + ≋ in `TopBar`.

## Tests

- Unit: `src/lib/game/{arrange,combo,stars,chips,feel,consequence,reward,progress}.test.ts`.
- Contract: `src/lib/lang/game-feel.test.ts`. Every Act I step in every language has distinct one-line chips; every step's cam parses that language's expected output; the ch1 puzzle's decoys are really wrong; and the solved puzzle passes zen (so three stars are reachable), has no diagnostics, and (Python/JS/Rust) runs and prints `Hello World`.
- E2E (phone): `test-mobile/game-feel.spec.ts`. Builds ch1 from pieces in the signed-in `/play` flow, then chips insert code, a tap on the bolt doesn't send and a slide does.
- Preview: `/dev/feel?screen=arrange|chips|cam|reward&lang=…&step=…`.

## Adding a chapter

Give each step `chips` (its new pieces only, ≤ 12, distinct labels) in every
language, and a `consequence` on the spine whose parser can read the step's
output. Add an `arrange` puzzle only for a chapter's first contact with a new
shape of program; blocks are a ramp, not the game.

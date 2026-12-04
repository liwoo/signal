// ── Core Game Types ──

export type Act = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type GamePhase = "intro" | "playing" | "boss" | "twist" | "gameover";

export type JeopardyEvent =
  | "guard_entered"
  | "power_reduced"
  | "signal_scramble"
  | "energy_drain"
  | "hint_burned";

export type StoryBranch = "a" | "b" | null;

// ── Language ──

/** A language the player can learn in. The story is shared; lessons are realized per language. */
export type LanguageId = "go" | "python" | "javascript" | "rust";

export const LANGUAGE_IDS: readonly LanguageId[] = ["go", "python", "javascript", "rust"];
export type KiraVerdict = "trusted" | "rejected" | null;

// ── Challenge ──

export interface ChallengeStep {
  id: string;                        // e.g. "chapter-01:scaffold"
  title: string;                     // e.g. "SCAFFOLD"
  /**
   * The ASK — the single, very short imperative headline (ideally ≤ ~7 words,
   * e.g. "Print Hello World"). This is the one distinct, succinct line the
   * ObjectiveBar shows above the editor so the player always knows what to do
   * right now. The full WHY/WHAT live behind "SEE LEVEL OBJECTIVES". Optional:
   * falls back to `brief` when unset.
   */
  ask?: string;
  /**
   * The WHY, in one plain-language sentence with zero code words — what this
   * step does for Maya / the escape. This is the first thing a non-coder needs
   * so they understand the point before the task. Shown in the level-objectives
   * brief. Optional so older chapters fall back to `brief` alone.
   */
  stake?: string;
  brief: string;                     // the WHAT — the concrete action, kept short
  starterCode: string | null;        // null = carry forward from previous step
  expectedBehavior: string;
  hints: ChallengeHint[];
  rushMode: RushConfig | null;       // step-scoped rush (optional)
  xp: XPConfig;
  events: TimedEvent[];              // step-scoped timed events
  /** Go main() that tests the user's code with fixed inputs. Engine swaps this in before compiling. */
  testHarness?: string;
  /** Exact stdout the testHarness produces when the code is correct. */
  expectedOutput?: string;
  /** Patterns the user's code must contain (even if output matches) to prevent hardcoding answers. */
  requiredCode?: string[];
  /** Extra files shipped alongside the user's code (a Go package, a JS/Python module) so they can practice a real import. */
  compileModule?: CompileModule;
  /** Optional "stuck?" helper shown beside the active objective. */
  quickCheck?: QuickCheck;
  /**
   * Phone only: the pieces of code this step is built from, shown as tappable
   * chips above the keyboard (`fmt.Println(|)` — `|` marks where the cursor
   * lands). Only the step's NEW pieces, so chips fade out chapter by chapter.
   */
  chips?: string[];
  /** Phone only: build the program from shuffled pieces instead of typing it. */
  arrange?: ArrangePuzzle;
  /** What the code visibly does in Maya's world when it clears (language-neutral). */
  consequence?: StepConsequence;
}

/**
 * A Parsons-style puzzle: the program's pieces, shuffled, to put back in
 * order. `line` pieces are whole lines (drag to reorder); `token` pieces build
 * a single line left to right. Graded like typed code — it IS the code.
 */
export interface ArrangePuzzle {
  unit: "line" | "token";
  /** The correct pieces in order. In line mode an empty string is a blank line kept after the piece before it (not a tile). */
  pieces: string[];
  /** Plausible wrong pieces mixed into the tray. */
  decoys?: string[];
}

/** The world reaction a cleared step plays in the transmit cam. */
export type ConsequenceKind = "signal" | "locate" | "keypad" | "door" | "shaft" | "gate";

export interface StepConsequence {
  kind: ConsequenceKind;
  /** Short HUD caption, e.g. "KEYPAD · CODES CYCLED". */
  caption: string;
}

/**
 * The code-shaped half of a step, authored per language. The step itself (story,
 * stake, XP, events, rush, timer) is the language-neutral spine; a realization
 * overrides only the fields that depend on the language being taught. Go is the
 * spine's own realization, so Go needs none. `brief` and `hints` are required
 * because they nearly always name code; optional fields the realization omits
 * (harness, module, quickCheck…) are dropped rather than inherited from Go.
 */
export interface StepRealization {
  title?: string;
  stake?: string;
  brief: string;
  starterCode?: string | null;
  expectedBehavior?: string;
  testHarness?: string;
  expectedOutput?: string;
  requiredCode?: string[];
  compileModule?: CompileModule;
  hints: ChallengeHint[];
  quickCheck?: QuickCheck;
  chips?: string[];
  arrange?: ArrangePuzzle;
}

/** A whole chapter realized in one language, keyed by the shared step ids. */
export interface ChallengeRealization {
  /** Concepts as this language names them (e.g. "console.log" instead of "fmt.Println"). */
  concepts?: string[];
  steps: Record<string, StepRealization>;
}

/**
 * A tiny Go module compiled together with the player's code. It lets a step hand
 * the player a real package to `import` (with exported consts/vars) instead of
 * letting them hardcode the answer. Sent to the compiler as a txtar archive.
 */
export interface CompileModule {
  /** go.mod module path, e.g. "terminal" — the player imports "terminal/<pkg>". */
  module: string;
  /** go.mod Go version. Defaults to "1.21". */
  goVersion?: string;
  /** Extra package files, keyed by txtar path (e.g. "cellblock/cellblock.go"). */
  files: CompileModuleFile[];
}

export interface CompileModuleFile {
  /** Path inside the module, e.g. "cellblock/cellblock.go". */
  path: string;
  /** Full Go source of the file. */
  content: string;
}

/**
 * A no-penalty helper that surfaces the questions a player is likely stuck WITH
 * on this step ("how do i declare a package?") and reveals Maya's answer as a
 * hint. It is not a quiz — there is no correct option to guess.
 */
export interface QuickCheck {
  /** Optional lead-in, e.g. "stuck on the skeleton? tap what you're wondering." */
  prompt?: string;
  /** The questions a player might be stuck on. Tapping one reveals its answer. */
  items: QuickCheckItem[];
}

export interface QuickCheckItem {
  /** A question in the player's own voice, e.g. "how do i mark this as runnable?" */
  question: string;
  /** Maya's answer — a hint, not a grade. */
  answer: string;
}

export interface Challenge {
  id: string;
  act: Act;
  chapter: number;
  title: string;
  location: string;
  concepts: string[];
  steps: ChallengeStep[];
  events: TimedEvent[];              // level-wide timed events (fire once at level start)
  timer: LevelTimerConfig;
  isBoss: boolean;
  parTimeSeconds: number;
  /** Act IV+: timing per story branch ("a" trusted Kira, "b" rejected). */
  branches?: Partial<Record<"a" | "b", BranchTuning>>;
}

export interface ChallengeHint {
  level: 1 | 2 | 3;
  text: string;
  energyCost: number;
}

export interface TimedEvent {
  triggerAtSeconds: number;
  type: "story" | "rush" | "powercut" | "system";
  message: string;
  /**
   * Who says a story beat. Default MAYA (lowercase voice). Act III brings in
   * other voices on the channel — KIRA, REEVES, GHOST — each in its own colour.
   */
  speaker?: "MAYA" | "KIRA" | "REEVES" | "GHOST" | "VASIK";
  effect?: JeopardyEvent;
  /**
   * Act IV: only fires on this story branch (Kira's verdict — "a" trusted,
   * "b" rejected). Unset fires on both. Resolved by `applyStoryBranch`.
   */
  branch?: "a" | "b";
}

/**
 * How a chapter changes on a story branch (Act IV onward, keyed by Kira's
 * verdict). Timing only — the code the player writes is the same on both paths.
 */
export interface BranchTuning {
  /** Level timer on this branch. */
  timeLimitSeconds?: number;
  /** Added to every rush window's duration (negative = tighter). */
  rushDeltaSeconds?: number;
}

export interface RushConfig {
  durationSeconds: number;
  label: string;
  onExpiry: JeopardyEvent;
  bonusTimeSeconds: number; // time added to level timer on rush completion
}

export interface LevelTimerConfig {
  timeLimitSeconds: number;  // total time to complete the level
  gameOverOnExpiry: boolean; // true = Maya captured, false = jeopardy only
}

export interface XPConfig {
  base: number;
  firstTryBonus: number;
  parTimeSeconds: number;
}

// ── Player State ──

export interface PlayerProgress {
  version: number;
  currentAct: Act;
  currentChapter: number;
  completedChapters: number[];
  bossesDefeated: string[];
  kiraVerdict: KiraVerdict;
  storyBranch: StoryBranch;
  checkpointData: CheckpointData;
  /**
   * Mid-chapter checkpoint for the chapter in progress. Without it a reload
   * restarts the chapter from its intro (Nov 2026 playtest: "had to replay the
   * cutscene, the stealth section and Hello World"). Cleared on chapter clear.
   */
  resume?: ChapterResume | null;
  /** Best stars earned per step id (1 cleared · 2 first try · 3 first try + clean code). */
  stepStars?: Record<string, number>;
}

/** Where to pick a chapter back up after leaving mid-way. */
export interface ChapterResume {
  /** The chapter (Challenge id) this checkpoint belongs to. */
  chapterId: string;
  /** Index of the step to resume at — every step before it is cleared. */
  stepIndex: number;
  /** The chapter's intro beat (prologue + playable intro level) has been played through. */
  introDone: boolean;
  /** The player's code when the checkpoint was taken — carried into a step whose starterCode is null. */
  code?: string;
}

/** Bookkeeping stamped on every save so a cloud and a local copy can be reconciled. */
export interface SaveMeta {
  /** Epoch ms of the last write. */
  savedAt: number;
  /** The signed-in user the save belongs to (null = guest/local-only). */
  userId: string | null;
}

/**
 * Progress is tracked per language: chapter 3 in Python is a different place
 * than chapter 3 in Go. Version 1 saves held a single PlayerProgress; they
 * migrate into `byLanguage.go`.
 */
export interface ProgressStore {
  version: 2;
  byLanguage: Partial<Record<LanguageId, PlayerProgress>>;
}

export interface CheckpointData {
  chapter: number;
  energy: number;
  jeopardyCarryover: JeopardyEvent[];
}

export interface PlayerStats {
  xp: number;
  level: number;
  energy: number;
  energyMax: number;
  aiTokens: number;
  streak: number;
  streakMultiplier: number;
  totalAttempts: number;
  firstTryCount: number;
  totalPlayTimeMs: number;
  hearts: number;
}

export interface PlayerUnlocks {
  syntaxHighlighting: "locked" | "timed" | "permanent";
  syntaxHighlightTimeRemainingMs: number;
  vimMode: boolean;
  blackMarket: boolean;
  permanentHighlighting: boolean;
  ghostChannel: boolean;
  extraEnergyCapacity: boolean;
  webModeTheme: boolean;
  httpPreviewPanel: boolean;
  expandedTokenCapacity: boolean;
  nexusDossier: boolean;
}

export interface PlayerSettings {
  vimModeEnabled: boolean;
  fontSize: number;
  soundEnabled: boolean;
  /** Background music + ambience loops. One-shot SFX are unaffected. */
  musicEnabled: boolean;
  beginnerMode: boolean;
  chatWidthPercent: number;
  /** Tutorial text size multiplier (1 = original 11px, 2 = default 22px) */
  tutorialFontScale: number;
  tourCompleted: boolean;
  /** The language the player is learning in. */
  language: LanguageId;
  /** True once the player has seen the language picker (asked once, defaults to Go). */
  languageChosen: boolean;
  /** True once the opening "how she got here" prologue has played (it plays once). */
  prologueSeen: boolean;
  /** Study (no countdown, no rush) or Thriller (the timed escape). Unset = thriller. */
  pace?: Pace;
  /** What the player already codes in, asked on the first session. */
  priorLanguage?: PriorLanguage;
  /** Phone vibration on taps, snaps, clears and errors. Unset = on. */
  hapticsEnabled?: boolean;
}

// ── Chat ──

export type MessageSender = "MAYA" | "YOU" | "SYS" | "GHOST" | "KIRA" | "VASIK" | "REEVES" | "FIXER";
export type MessageEra = "current" | "previous";

export interface ChatMessage {
  id: string;
  sender: MessageSender;
  text: string;
  timestamp: number;
  era: MessageEra;
  type?: "separator" | "system" | "chat";
}

// ── Editor ──

export type VimMode = "NORMAL" | "INSERT" | "VISUAL";

export interface EditorState {
  code: string;
  cursorLine: number;
  cursorCol: number;
  vimMode: VimMode;
  scrollTop: number;
}

export interface GameDraft {
  version: 1;
  challengeId: string;
  stepId: string;
  stepIndex: number;
  code: string;
  attempts: number;
  updatedAt: number;
}

// ── Submission ──

export interface SubmissionResult {
  pass: boolean;
  feedback: string;
  xpEarned?: number;
  speedBonus?: number;
  firstTry?: boolean;
}

/** The actionable result of a TEST run or a rejected transmission, kept beside the editor. */
export interface SubmissionFeedback {
  /** The compiler or mission-check message in plain language. */
  message: string;
  /** One-based source line, when the checker can identify one. */
  line?: number;
  /** A small, opt-in nudge that teaches the underlying idea without solving it. */
  lesson?: string;
  /** A free local TEST run, or a TRANSMIT to Maya that she rejected. Defaults to "transmit". */
  source?: "test" | "transmit";
  /** What "correct" means for this step, check by check, as of this run. */
  report?: CheckReport;
  /** The code that was run — the panel reads as stale once the player edits past it. */
  code?: string;
}

// ── Mission checks ──
// "Correct" is three separate things — it runs, it uses the data it should, and
// its output matches. Reporting them separately lets the player see which one
// failed instead of a single pass/fail.

export type CheckId = "runs" | "uses" | "output";
/** "pending" = not reached this run (e.g. output can't be checked when it doesn't compile). */
export type CheckStatus = "pass" | "fail" | "pending";

export interface MissionCheck {
  id: CheckId;
  /** Short, stable label, e.g. "Runs without errors". */
  label: string;
  status: CheckStatus;
  /** Why it failed, in one line (only set on "fail"). */
  detail?: string;
}

/** One line of output split around the part that differs. */
export interface DiffLine {
  before: string;
  /** The differing segment — empty when this side is missing something. */
  mid: string;
  after: string;
}

/** The first place the program's output departs from the expected output. */
export interface OutputDiff {
  /** One-based line number of the first mismatch. */
  line: number;
  /** Lines in the expected output. */
  totalLines: number;
  expected: DiffLine;
  /** null when the program printed fewer lines than expected. */
  actual: DiffLine | null;
  /** One plain sentence naming the difference, e.g. `missing "- " before "SUBLEVEL"`. */
  note: string;
}

export interface CheckReport {
  checks: MissionCheck[];
  /** Every check passed — the step would clear on TRANSMIT. */
  passed: boolean;
  /** Present when the output was compared and didn't match. */
  diff?: OutputDiff;
  /** What the program printed (when it ran). */
  actual?: string;
  /** The compiler couldn't be reached; only local checks ran. */
  offline?: boolean;
}

/** How much pressure the player wants: study = no countdown or rush; thriller = the timed escape. */
export type Pace = "study" | "thriller";

/** What the player already codes in before SIGNAL — drives the syntax bridge. */
export type PriorLanguage = LanguageId | "none";

// ── Economy ──

export interface MarketItem {
  id: string;
  name: string;
  description: string;
  costXp: number;
  effect: string;
}

// ── AI Backend ──

export type AIBackend = "gemini-nano" | "anthropic-api";

// ── Level Config ──

export interface LevelThreshold {
  level: number;
  xpRequired: number;
  unlock: string;
}

export const LEVEL_THRESHOLDS: LevelThreshold[] = [
  { level: 1, xpRequired: 0, unlock: "Basic editor" },
  { level: 2, xpRequired: 300, unlock: "Syntax highlighting — 5 minutes" },
  { level: 3, xpRequired: 700, unlock: "Vim mode unlocked permanently" },
  { level: 4, xpRequired: 1200, unlock: "AI hint token x3" },
  { level: 5, xpRequired: 2000, unlock: "Black Market access" },
  { level: 6, xpRequired: 3500, unlock: "Syntax highlighting — permanent" },
  { level: 7, xpRequired: 5500, unlock: "Extra energy capacity (+50)" },
  { level: 8, xpRequired: 8000, unlock: "GHOST channel" },
  { level: 9, xpRequired: 10000, unlock: "Web acts (VI–IX) + Web Mode theme" },
  { level: 10, xpRequired: 12500, unlock: "HTTP request preview panel" },
  { level: 11, xpRequired: 15000, unlock: "AI token capacity +5" },
  { level: 12, xpRequired: 18000, unlock: "NEXUS dossier" },
];

// ── Boss Fight ──

export interface BossTab {
  id: string;                        // "aim" | "load" | "fire"
  filename: string;                  // "aim.go"
  label: string;                     // tab display label
  starterCode: string;               // initial code in this tab
  functionSignature: string;         // shown as reference
}

export interface BossTurn {
  id: number;                        // 1-based turn number
  telegraph: string;                 // boss announcement
  hint: string;                      // player guidance
  activeTab: string;                 // which tab to highlight
  windowSeconds: number;             // coding time for this turn
  testHarness: string;               // generated main() for validation
  expectedOutput: string;            // stdout when correct
  damage: number;                    // HP removed on hit (out of 100)
  bossCharge: string;                // animation key during telegraph
  hitEffect: string;                 // animation key on hit
  missEffect: string;                // animation key on miss
}

export interface BossFightConfig {
  bossName: string;
  bossHP: number;                    // starting HP (usually 100)
  tabs: BossTab[];                   // weapon subsystem files
  turns: BossTurn[];                 // sequence of combat turns
  defeatXP: number;                  // XP on full defeat
  survivalXP: number;               // XP if survived but didn't fully defeat
  retreatThreshold: number;          // boss HP at or below which boss retreats
  perHitXP: number;                  // XP per successful hit
  flawlessBonus: number;            // XP bonus for no hearts lost
  speedBonus: number;               // XP bonus for avg < 5s/turn
}

export type BossCombatPhase =
  | "ready"
  | "telegraph"
  | "player_window"
  | "executing"
  | "hit"
  | "miss"
  | "victory"
  | "boss_retreats"
  | "gameover";

// ── Streak ──

export interface StreakTier {
  count: number;
  multiplier: number;
  label: string;
}

export const STREAK_TIERS: StreakTier[] = [
  { count: 2, multiplier: 1.2, label: "SHARP" },
  { count: 3, multiplier: 1.4, label: "ON FIRE" },
  { count: 4, multiplier: 1.7, label: "CRACKING" },
  { count: 5, multiplier: 2.0, label: "GHOST MODE" },
];

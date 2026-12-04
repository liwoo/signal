"use client";

import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import dynamic from "next/dynamic";
import { chapter01, chapter01Twist } from "@/data/challenges/chapter-01";
import { chapter02, chapter02Twist } from "@/data/challenges/chapter-02";
import { chapter03, chapter03Twist } from "@/data/challenges/chapter-03";
import { chapter04, chapter04Twist } from "@/data/challenges/chapter-04";
import { chapter04_2, chapter04_2Twist } from "@/data/challenges/chapter-04.2";
import { boss01, boss01Config } from "@/data/challenges/boss-01";
import { chapter07, chapter07Twist } from "@/data/challenges/chapter-07";
import { chapter08, chapter08Twist } from "@/data/challenges/chapter-08";
import { chapter09, chapter09Twist } from "@/data/challenges/chapter-09";
import { boss03 } from "@/data/challenges/boss-03";
import { chapter10, chapter10Twist } from "@/data/challenges/chapter-10";
import { chapter10_2, chapter10_2Twist } from "@/data/challenges/chapter-10.2";
import { chapter11, chapter11Twist } from "@/data/challenges/chapter-11";
import { boss04 } from "@/data/challenges/boss-04";
import { applyStoryBranch } from "@/lib/game/branch";
import { calculateLevel } from "@/lib/game/xp";
import { useGame } from "@/hooks/useGame";
import { useAuth } from "@/components/auth/AuthProvider";
import { SignInScreen } from "@/components/auth/SignInScreen";
import type { InitialPersistedState, SavePayload } from "@/hooks/useGame";
import { TopBar } from "@/components/game/TopBar";
import { ChatPanel } from "@/components/game/ChatPanel";
import { CodeEditor } from "@/components/game/CodeEditor";
import { LevelObjectivesOverlay } from "@/components/game/MissionPanel";
import { ObjectiveBar } from "@/components/game/ObjectiveBar";
import { isStuck } from "@/lib/game/hints";
import { getLanguageService } from "@/lib/lang/registry";
import { LanguageProvider } from "@/components/game/LanguageContext";
import { isChallengeAvailable, realizeAdventureLevel, realizeBossLevel, realizeChallenge } from "@/data/challenges/realizations";
import { LevelTimer, type TimerUrgency } from "@/components/game/LevelTimer";
import { Interrupt } from "@/components/story/Interrupt";
import { PowerCut } from "@/components/story/PowerCut";
import { TwistReveal } from "@/components/story/TwistReveal";
import { XPBurst } from "@/components/story/XPBurst";
import { RewardCard } from "@/components/story/RewardCard";
import { ZenDebrief } from "@/components/game/ZenDebrief";
import { StreakLabel } from "@/components/story/StreakLabel";
import { GameOver } from "@/components/story/GameOver";
import { WinModal } from "@/components/game/WinModal";
import { ChapterTakeaway } from "@/components/game/ChapterTakeaway";
import { takeawayFor } from "@/data/takeaways";
import { LibraryPanel } from "@/components/game/LibraryPanel";
import { NotesPanel } from "@/components/game/NotesPanel";
import { ConceptTracker } from "@/components/game/ConceptTracker";
import { summarizeCurriculum } from "@/lib/game/curriculum";
import type { AdventureLevel as AdventureLevelDef } from "@/lib/adventure/types";
import {
  CHAPTER_01_INTRO_LEVEL,
  CHAPTER_01_COMPLETE_LEVEL,
  CHAPTER_02_INTRO_LEVEL,
  CHAPTER_02_COMPLETE_LEVEL,
  CHAPTER_03_INTRO_LEVEL,
  CHAPTER_03_COMPLETE_LEVEL,
  BOSS_01_INTRO_LEVEL,
  BOSS_01_COMPLETE_LEVEL,
  CHAPTER_04_INTRO_LEVEL,
  CHAPTER_04_COMPLETE_LEVEL,
  CHAPTER_04_2_INTRO_LEVEL,
  CHAPTER_04_2_COMPLETE_LEVEL,
  CHAPTER_07_INTRO_LEVEL,
  CHAPTER_07_COMPLETE_LEVEL,
  CHAPTER_08_INTRO_LEVEL,
  CHAPTER_08_COMPLETE_LEVEL,
  CHAPTER_09_INTRO_LEVEL,
  CHAPTER_09_COMPLETE_LEVEL,
  BOSS_03_INTRO_LEVEL,
  BOSS_03_COMPLETE_LEVEL,
  CHAPTER_10_INTRO_LEVEL,
  CHAPTER_10_COMPLETE_LEVEL,
  CHAPTER_10_2_INTRO_LEVEL,
  CHAPTER_10_2_COMPLETE_LEVEL,
  CHAPTER_11_INTRO_LEVEL,
  CHAPTER_11_COMPLETE_LEVEL,
  BOSS_04_INTRO_LEVEL,
  BOSS_04_COMPLETE_LEVEL,
} from "@/lib/adventure/levels";
import {
  PROLOGUE_SCENES,
  INTRO_SCENES,
  CHAPTER_01_COMPLETE_SCENES,
  CHAPTER_02_INTRO_SCENES,
  CHAPTER_02_COMPLETE_SCENES,
  CHAPTER_03_INTRO_SCENES,
  CHAPTER_03_COMPLETE_SCENES,
  BOSS_01_INTRO_SCENES,
  BOSS_01_COMPLETE_SCENES,
  CHAPTER_04_INTRO_SCENES,
  CHAPTER_04_COMPLETE_SCENES,
  CHAPTER_04_2_INTRO_SCENES,
  CHAPTER_04_2_COMPLETE_SCENES,
  CHAPTER_07_INTRO_SCENES,
  CHAPTER_07_COMPLETE_SCENES,
  CHAPTER_08_INTRO_SCENES,
  CHAPTER_08_COMPLETE_SCENES,
  CHAPTER_09_INTRO_SCENES,
  CHAPTER_09_COMPLETE_SCENES,
  BOSS_03_INTRO_SCENES,
  BOSS_03_COMPLETE_SCENES,
  CHAPTER_10_INTRO_SCENES,
  CHAPTER_10_COMPLETE_SCENES,
  CHAPTER_10_2_INTRO_SCENES,
  CHAPTER_10_2_COMPLETE_SCENES,
  CHAPTER_11_INTRO_SCENES,
  CHAPTER_11_COMPLETE_SCENES,
  BOSS_04_INTRO_SCENES,
  BOSS_04_COMPLETE_SCENES,
} from "@/lib/sprites/scenes";
import type { SceneType } from "@/lib/sprites/scene-painter";
import type { CharAnimation } from "@/lib/sprites/character-painter";
import { LOCKMASTER_ARENA } from "@/lib/adventure/boss-levels";
import { bookChapterFor } from "@/data/book";
import { GuidedTour } from "@/components/game/GuidedTour";
import { MobileGameLayout } from "@/components/game/MobileGameLayout";
import { FeelProvider } from "@/components/game/FeelContext";
import { TransmitCam } from "@/components/story/TransmitCam";
import { chapterStars } from "@/lib/game/stars";
import { Warmup } from "@/components/game/Warmup";
import { AISuggestPanel } from "@/components/game/AISuggestPanel";
import { getBeginnerNotes } from "@/data/beginner-notes";
import { useGameAudio } from "@/hooks/useGameAudio";
import { useMobileViewport } from "@/hooks/useMobileViewport";
import {
  loadPersistedState,
  savePersistedState,
  progressFor,
  withProgress,
  type PersistedState,
} from "@/lib/storage/persistence";
import {
  applyProgressSave,
  completedChapterIdsFor,
  resumeChapterIndex,
  resumeFor,
  type ProgressSave,
} from "@/lib/game/progress";
import type { Challenge, LanguageId, Pace, PlayerSettings, PriorLanguage, BossFightConfig, StoryBranch } from "@/types/game";
import type { SceneDefinition } from "@/lib/sprites/scenes";
import {
  trackChapterStart,
  trackCinematicStart,
  trackBeginnerStart,
  trackBeginnerComplete,
  trackBossVictory,
  trackGameOver,
  trackRetry,
  trackSettingChange,
} from "@/lib/analytics";
import { recordActivity } from "@/lib/classroom/activity";
import { LanguagePicker } from "@/components/game/LanguagePicker";
import { KnowStep, LoopStrip, PaceStep } from "@/components/game/FirstSession";
import { BootScreen } from "@/components/game/BootScreen";

// ── Heavy stages, split out of the first load ──
// Three.js (the playable beats, the 3D boss), Pixi (the cinematics and the
// intro backdrop) and the book are only needed after the player presses
// start. Keeping them out of the /play bundle gets the intro on screen
// sooner; `prefetchStages()` warms them while the player reads it.
// Full-screen stages hold the boot screen (never a black frame) if their code
// is still arriving when they're needed.
const StageLoading = () => <BootScreen step={2} label="OPENING CAMERA FEED" />;

/**
 * A code-split component plus its preloader. Once preloaded, new mounts use the
 * real component directly (no loading frame); a mount that started on the
 * dynamic wrapper keeps it for its whole life, so nothing remounts mid-scene.
 */
function splitStage<P extends object>(
  load: () => Promise<React.ComponentType<P>>,
  loading?: () => React.ReactElement,
): [React.ComponentType<P>, () => Promise<unknown>] {
  let Loaded: React.ComponentType<P> | null = null;
  const preload = () => load().then((C) => { Loaded = C; return C; });
  const Dynamic = dynamic<P>(preload, { ssr: false, loading });
  function Stage(props: P) {
    const [Component] = useState<React.ComponentType<P>>(() => Loaded ?? Dynamic);
    return <Component {...props} />;
  }
  return [Stage, preload];
}

const [AdventureLevel, preloadAdventureLevel] = splitStage(
  () => import("@/components/adventure/AdventureLevel").then((m) => m.AdventureLevel), StageLoading);
const [CinematicScene, preloadCinematicScene] = splitStage(
  () => import("@/components/story/CinematicScene").then((m) => m.CinematicScene), StageLoading);
const [BookReader, preloadBookReader] = splitStage(
  () => import("@/components/book/BookReader").then((m) => m.BookReader), StageLoading);
const [BossFight3D, preloadBossFight3D] = splitStage(
  () => import("@/components/boss/BossFight3D").then((m) => m.BossFight3D), StageLoading);
const [AllegianceBoss] = splitStage(
  () => import("@/components/boss/allegiance/AllegianceBoss").then((m) => m.AllegianceBoss), StageLoading);
const [DebugDuelBoss] = splitStage(
  () => import("@/components/boss/duel/DebugDuelBoss").then((m) => m.DebugDuelBoss), StageLoading);
const [BossArena, preloadBossArena] = splitStage(
  () => import("@/components/boss/BossArena").then((m) => m.BossArena), StageLoading);
// Decorative / inline: nothing while loading.
const [PixiScene] = splitStage(() => import("@/components/story/PixiScene").then((m) => m.PixiScene));
const [MayaAnimation, preloadMayaAnimation] = splitStage(
  () => import("@/components/story/MayaAnimation").then((m) => m.MayaAnimation));

let stagesPrefetched = false;
/** Start downloading the post-intro stages in the background (once). */
function prefetchStages(): void {
  if (stagesPrefetched) return;
  stagesPrefetched = true;
  // The prologue and the first playable beat first; the rest after.
  void preloadCinematicScene()
    .then(() => preloadAdventureLevel())
    .then(() => Promise.all([preloadBookReader(), preloadMayaAnimation(), preloadBossFight3D(), preloadBossArena()]))
    .catch(() => { stagesPrefetched = false; });
}

// ── Cam-feed scene mapping — where Maya actually is per chapter ──

const CAM_FEED_CONFIG: Record<string, { scene: SceneType; animation: CharAnimation; rushAnimation: CharAnimation }> = {
  "chapter-01": { scene: "cell",   animation: "hack",       rushAnimation: "walk-right" },
  "chapter-02": { scene: "cell",   animation: "keypad",     rushAnimation: "walk-right" },
  "chapter-03": { scene: "vent",   animation: "crawl-right", rushAnimation: "crawl-right" },
  "boss-01":    { scene: "boss-arena", animation: "hack",  rushAnimation: "hack" },
  "chapter-04.2": { scene: "server", animation: "hack", rushAnimation: "hack" },
  "chapter-07": { scene: "server", animation: "hack", rushAnimation: "hack" },
  "chapter-08": { scene: "server", animation: "hack", rushAnimation: "hack" },
  "chapter-09": { scene: "server", animation: "hack", rushAnimation: "hack" },
  "chapter-10": { scene: "corridor", animation: "hack", rushAnimation: "hack" },
  "chapter-10.2": { scene: "server", animation: "hack", rushAnimation: "hack" },
  "chapter-11": { scene: "server", animation: "hack", rushAnimation: "hack" },
};

const DEFAULT_CAM = { scene: "cell" as SceneType, animation: "hack" as CharAnimation, rushAnimation: "walk-right" as CharAnimation };

// ── Chapter Registry ──

interface ChapterConfig {
  challenge: Challenge;
  twist?: { headline: string; lines: string[] };
  /** The opening film — how Maya got here. Plays once, before this chapter's intro. */
  prologueScenes?: SceneDefinition[];
  /** Legacy film shots — now the WebGL fallback for the playable beats. */
  introScenes: SceneDefinition[];
  completeScenes: SceneDefinition[];
  /** Playable story beats: the player steers Maya until she reaches her terminal. */
  introLevel: AdventureLevelDef;
  completeLevel: AdventureLevelDef;
  introTitle: string;
  introSubtitle: string;
  completeTitle: string;
  completeSubtitle: string;
  // Intro screen content
  tagline: string;
  storyLines: [string, string];
  /** Where a story line names Go concepts, the line in another language. */
  storyLinesByLanguage?: Partial<Record<LanguageId, [string, string]>>;
  ctaLabel: string;
  // Boss fight config (only for boss chapters)
  bossFightConfig?: BossFightConfig;
  /** 3D boss arena (the physical duel + code-at-cover). Replaces the 2D BossArena when set. */
  bossLevel?: AdventureLevelDef;
  /** The judgment boss (Kira): study, verdict, redemption — no hearts, no game over. */
  allegiance?: boolean;
  /** The debugging duel (Vasik T2): fix his sabotaged program against a sealing clock. */
  duel?: boolean;
}

const CHAPTERS: ChapterConfig[] = [
  {
    challenge: chapter01,
    twist: chapter01Twist,
    prologueScenes: PROLOGUE_SCENES,
    introScenes: INTRO_SCENES,
    completeScenes: CHAPTER_01_COMPLETE_SCENES,
    introLevel: CHAPTER_01_INTRO_LEVEL,
    completeLevel: CHAPTER_01_COMPLETE_LEVEL,
    introTitle: "SIGNAL",
    introSubtitle: "FIRST CONTACT",
    completeTitle: "CHAPTER 1 COMPLETE",
    completeSubtitle: "HANDSHAKE ESTABLISHED",
    tagline: "▸ ENCRYPTED SIGNAL · ACT I",
    storyLines: [
      "maya chen. missing 72hrs. she's alive — hacked a terminal in sublevel 3.",
      "she needs a {LANG} programmer. write the code. get her out.",
    ],
    ctaLabel: "CONNECT TO MAYA",
  },
  {
    challenge: chapter02,
    twist: chapter02Twist,
    introScenes: CHAPTER_02_INTRO_SCENES,
    completeScenes: CHAPTER_02_COMPLETE_SCENES,
    introLevel: CHAPTER_02_INTRO_LEVEL,
    completeLevel: CHAPTER_02_COMPLETE_LEVEL,
    introTitle: "CHAPTER 2",
    introSubtitle: "DOOR CODE",
    completeTitle: "CHAPTER 2 COMPLETE",
    completeSubtitle: "KEYPAD CRACKED",
    tagline: "▸ SUBLEVEL 3 · CELL B-09",
    storyLines: [
      "the keypad on maya's cell door cycles codes 1-10. she needs them classified.",
      "for loops. branching logic. crack the sequence. open the door.",
    ],
    ctaLabel: "START CHAPTER",
  },
  {
    challenge: chapter03,
    twist: chapter03Twist,
    introScenes: CHAPTER_03_INTRO_SCENES,
    completeScenes: CHAPTER_03_COMPLETE_SCENES,
    introLevel: CHAPTER_03_INTRO_LEVEL,
    completeLevel: CHAPTER_03_COMPLETE_LEVEL,
    introTitle: "CHAPTER 3",
    introSubtitle: "SHAFT CODES",
    completeTitle: "CHAPTER 3 COMPLETE",
    completeSubtitle: "JUNCTION CLEARED",
    tagline: "▸ VENTILATION SHAFT · SUBLEVEL 3",
    storyLines: [
      "the ventilation shaft connects to cell B-10. each junction has a code panel.",
      "functions. variadic parameters. multiple returns. compute the codes. open the gates.",
    ],
    ctaLabel: "START CHAPTER",
  },
  {
    challenge: boss01,
    bossFightConfig: boss01Config,
    bossLevel: LOCKMASTER_ARENA,
    introScenes: BOSS_01_INTRO_SCENES,
    completeScenes: BOSS_01_COMPLETE_SCENES,
    introLevel: BOSS_01_INTRO_LEVEL,
    completeLevel: BOSS_01_COMPLETE_LEVEL,
    introTitle: "BOSS FIGHT",
    introSubtitle: "LOCKMASTER",
    completeTitle: "BOSS DEFEATED",
    completeSubtitle: "LOCKMASTER DOWN",
    tagline: "▸ SERVER ROOM · SUBLEVEL 3",
    storyLines: [
      "the server room door runs a lockmaster AI. it generates codes and you must predict the next.",
      "everything you've learned — functions, loops, logic. 90 seconds. prove you're ready.",
    ],
    ctaLabel: "FACE THE LOCKMASTER",
  },
  {
    challenge: chapter04,
    twist: chapter04Twist,
    introScenes: CHAPTER_04_INTRO_SCENES,
    completeScenes: CHAPTER_04_COMPLETE_SCENES,
    introLevel: CHAPTER_04_INTRO_LEVEL,
    completeLevel: CHAPTER_04_COMPLETE_LEVEL,
    introTitle: "CHAPTER 4",
    introSubtitle: "GUARD ROSTER",
    completeTitle: "CHAPTER 4 COMPLETE",
    completeSubtitle: "ROSTER DECODED",
    tagline: "▸ FLOOR 1-3 · SURVEILLANCE",
    storyLines: [
      "dr. reeves photographed the guard schedule. five guards, four floors.",
      "maps. range. find the gap. one floor goes clear in the next window.",
    ],
    storyLinesByLanguage: {
      python: [
        "dr. reeves photographed the guard schedule. five guards, four floors.",
        "dictionaries. sets. find the gap. one floor goes clear in the next window.",
      ],
      javascript: [
        "dr. reeves photographed the guard schedule. five guards, four floors.",
        "objects. sets. find the gap. one floor goes clear in the next window.",
      ],
    },
    ctaLabel: "START CHAPTER",
  },
  {
    challenge: chapter04_2,
    twist: chapter04_2Twist,
    introScenes: CHAPTER_04_2_INTRO_SCENES,
    completeScenes: CHAPTER_04_2_COMPLETE_SCENES,
    introLevel: CHAPTER_04_2_INTRO_LEVEL,
    completeLevel: CHAPTER_04_2_COMPLETE_LEVEL,
    introTitle: "CHAPTER 4.2",
    introSubtitle: "CIPHER RELAY",
    completeTitle: "CHAPTER 4.2 COMPLETE",
    completeSubtitle: "RELAY ENCRYPTED",
    tagline: "▸ FLOOR 2 · COMMS ROOM",
    storyLines: [
      "GHOST's keyword scanners intercept every outgoing message. plain text is death.",
      "strings. runes. strconv. build the cipher. encrypt the relay. stay invisible.",
    ],
    storyLinesByLanguage: {
      python: [
        "GHOST's keyword scanners intercept every outgoing message. plain text is death.",
        "strings. slices. try/except. build the cipher. encrypt the relay. stay invisible.",
      ],
      javascript: [
        "GHOST's keyword scanners intercept every outgoing message. plain text is death.",
        "strings. characters. NaN. build the cipher. encrypt the relay. stay invisible.",
      ],
    },
    ctaLabel: "START CHAPTER",
  },
  // ── Act III · DEEPER IN ── (plays straight after 4.2 until the rest of Act II is built)
  {
    challenge: chapter07,
    twist: chapter07Twist,
    introScenes: CHAPTER_07_INTRO_SCENES,
    completeScenes: CHAPTER_07_COMPLETE_SCENES,
    introLevel: CHAPTER_07_INTRO_LEVEL,
    completeLevel: CHAPTER_07_COMPLETE_LEVEL,
    introTitle: "CHAPTER 7",
    introSubtitle: "FILE TREE",
    completeTitle: "CHAPTER 7 COMPLETE",
    completeSubtitle: "THESIS LOCATED",
    tagline: "▸ ACT III · SERVER ROOM · ARCHIVE",
    storyLines: [
      "three copies of maya's thesis sit somewhere in a nested archive. GHOST is booby-trapping it.",
      "closures. recursion. defer. walk the tree, survive the traps, find the thesis.",
    ],
    storyLinesByLanguage: {
      python: [
        "three copies of maya's thesis sit somewhere in a nested archive. GHOST is booby-trapping it.",
        "closures. recursion. try/finally. walk the tree, survive the traps, find the thesis.",
      ],
      javascript: [
        "three copies of maya's thesis sit somewhere in a nested archive. GHOST is booby-trapping it.",
        "closures. recursion. try/finally. walk the tree, survive the traps, find the thesis.",
      ],
    },
    ctaLabel: "START CHAPTER",
  },
  {
    challenge: chapter08,
    twist: chapter08Twist,
    introScenes: CHAPTER_08_INTRO_SCENES,
    completeScenes: CHAPTER_08_COMPLETE_SCENES,
    introLevel: CHAPTER_08_INTRO_LEVEL,
    completeLevel: CHAPTER_08_COMPLETE_LEVEL,
    introTitle: "CHAPTER 8",
    introSubtitle: "CIRCUIT CUT",
    completeTitle: "CHAPTER 8 COMPLETE",
    completeSubtitle: "GRID BLIND",
    tagline: "▸ ACT III · POWER PLANT · CIRCUIT ARRAY",
    storyLines: [
      "four circuits feed the alarm grid. cut them one at a time and it seals the facility.",
      "goroutines. waitgroups. all four breakers, one power cycle.",
    ],
    storyLinesByLanguage: {
      python: [
        "four circuits feed the alarm grid. cut them one at a time and it seals the facility.",
        "async. tasks. gather. all four breakers, one power cycle.",
      ],
      javascript: [
        "four circuits feed the alarm grid. cut them one at a time and it seals the facility.",
        "the event loop. promises. all four breakers, one power cycle.",
      ],
    },
    ctaLabel: "START CHAPTER",
  },
  {
    challenge: chapter09,
    twist: chapter09Twist,
    introScenes: CHAPTER_09_INTRO_SCENES,
    completeScenes: CHAPTER_09_COMPLETE_SCENES,
    introLevel: CHAPTER_09_INTRO_LEVEL,
    completeLevel: CHAPTER_09_COMPLETE_LEVEL,
    introTitle: "CHAPTER 9",
    introSubtitle: "CHANNEL OF ESCAPE",
    completeTitle: "CHAPTER 9 COMPLETE",
    completeSubtitle: "BRAVO CONFIRMS",
    tagline: "▸ ACT III · SERVER ROOM · COMMS ARRAY",
    storyLines: [
      "three extraction teams, three frequencies — all supplied by kira. any of them could be compromised.",
      "channels. select. timeouts. take the first voice that answers. never wait on a dead line.",
    ],
    storyLinesByLanguage: {
      python: [
        "three extraction teams, three frequencies — all supplied by kira. any of them could be compromised.",
        "tasks. asyncio.wait. timeouts. take the first voice that answers. never wait on a dead line.",
      ],
      javascript: [
        "three extraction teams, three frequencies — all supplied by kira. any of them could be compromised.",
        "promises. race. timeouts. take the first voice that answers. never wait on a dead line.",
      ],
    },
    ctaLabel: "START CHAPTER",
  },
  {
    challenge: boss03,
    allegiance: true,
    introScenes: BOSS_03_INTRO_SCENES,
    completeScenes: BOSS_03_COMPLETE_SCENES,
    introLevel: BOSS_03_INTRO_LEVEL,
    completeLevel: BOSS_03_COMPLETE_LEVEL,
    introTitle: "ACT III BOSS",
    introSubtitle: "KIRA · ALLEGIANCE",
    completeTitle: "VERDICT GIVEN",
    completeSubtitle: "THE STREAM IS SET",
    tagline: "▸ DOCK RELAY · KIRA'S CHANNEL",
    storyLines: [
      "kira sent six lines of code to protect the thesis on its way out. reeves says the frames came back wrong.",
      "no clock. no fight. read her code, say what it does, and decide what she is.",
    ],
    ctaLabel: "OPEN HER CODE",
  },
  {
    challenge: chapter10,
    twist: chapter10Twist,
    introScenes: CHAPTER_10_INTRO_SCENES,
    completeScenes: CHAPTER_10_COMPLETE_SCENES,
    introLevel: CHAPTER_10_INTRO_LEVEL,
    completeLevel: CHAPTER_10_COMPLETE_LEVEL,
    introTitle: "CHAPTER 10",
    introSubtitle: "SENSOR SWEEP",
    completeTitle: "CHAPTER 10 COMPLETE",
    completeSubtitle: "MIRROR STABLE",
    tagline: "▸ ACT IV · EXIT CORRIDOR · SENSOR GRID",
    storyLines: [
      "ten pressure sensors line the only way out, all writing into one log at once. a torn copy shows an empty corridor that isn't.",
      "mutexes. atomics. one writer at a time — and not one reading lost.",
    ],
    storyLinesByLanguage: {
      python: [
        "ten pressure sensors line the only way out, all writing into one log at once. a torn copy shows an empty corridor that isn't.",
        "asyncio locks. the await in the middle. one writer at a time — and not one reading lost.",
      ],
      javascript: [
        "ten pressure sensors line the only way out, all writing into one log at once. a torn copy shows an empty corridor that isn't.",
        "a lock built from promises. atomics. one writer at a time — and not one reading lost.",
      ],
      rust: [
        "ten pressure sensors line the only way out, all writing into one log at once. a torn copy shows an empty corridor that isn't.",
        "mutex. arc. atomics. one writer at a time — and not one reading lost.",
      ],
    },
    ctaLabel: "START CHAPTER",
  },
  {
    challenge: chapter10_2,
    twist: chapter10_2Twist,
    introScenes: CHAPTER_10_2_INTRO_SCENES,
    completeScenes: CHAPTER_10_2_COMPLETE_SCENES,
    introLevel: CHAPTER_10_2_INTRO_LEVEL,
    completeLevel: CHAPTER_10_2_COMPLETE_LEVEL,
    introTitle: "CHAPTER 10.2",
    introSubtitle: "COUNTDOWN CLOCK",
    completeTitle: "CHAPTER 10.2 COMPLETE",
    completeSubtitle: "THREE STOLEN HOURS",
    tagline: "▸ ACT IV · EXIT CORRIDOR · SECURITY HUB",
    storyLines: [
      "the grid logged a sweep team forty minutes from now. ghost's clock can't be trusted — maya does the math herself.",
      "parse every timestamp. add, subtract, count down. trust arithmetic, not displays.",
    ],
    ctaLabel: "START CHAPTER",
  },
  {
    challenge: chapter11,
    twist: chapter11Twist,
    introScenes: CHAPTER_11_INTRO_SCENES,
    completeScenes: CHAPTER_11_COMPLETE_SCENES,
    introLevel: CHAPTER_11_INTRO_LEVEL,
    completeLevel: CHAPTER_11_COMPLETE_LEVEL,
    introTitle: "CHAPTER 11",
    introSubtitle: "CONTACT RETRIEVAL",
    completeTitle: "CHAPTER 11 COMPLETE",
    completeSubtitle: "THE ADDRESS WAS REWRITTEN",
    tagline: "▸ ACT IV · EXIT CORRIDOR · UPLINK CLOSET",
    storyLines: [
      "the safe house left its addresses on a dead-drop relay. vasik owns the network they cross.",
      "fetch it. decode it. check every address before you walk toward it.",
    ],
    ctaLabel: "START CHAPTER",
  },
  {
    challenge: boss04,
    duel: true,
    introScenes: BOSS_04_INTRO_SCENES,
    completeScenes: BOSS_04_COMPLETE_SCENES,
    introLevel: BOSS_04_INTRO_LEVEL,
    completeLevel: BOSS_04_COMPLETE_LEVEL,
    introTitle: "ACT IV BOSS",
    introSubtitle: "VASIK · TERMINAL 2",
    completeTitle: "ROUTE COMPILED",
    completeSubtitle: "THE CORRIDOR OPENS",
    tagline: "▸ EXIT CORRIDOR · VASIK'S DIRECT CHANNEL",
    storyLines: [
      "every screen in the corridor goes black. vasik has maya's route compiler — and four sabotages stitched into it.",
      "it compiles. it lies. find all four before he seals the doors.",
    ],
    ctaLabel: "OPEN HIS CODE",
  },
];

export default function PlayPage() {
  return <GameRouter />;
}

/** The chapters playable in a language, each realized in it (Act I and the built Act II ship in every language). */
function chaptersFor(language: LanguageId, branch: StoryBranch = null): ChapterConfig[] {
  return CHAPTERS.filter((c) => isChallengeAvailable(c.challenge.id, language)).map((c) => ({
    ...c,
    // Act IV on: Kira's verdict retunes the clock and picks who's on the channel.
    challenge: applyStoryBranch(realizeChallenge(c.challenge, language), branch),
    introLevel: realizeAdventureLevel(c.introLevel, language),
    completeLevel: realizeAdventureLevel(c.completeLevel, language),
    bossLevel: c.bossLevel ? realizeBossLevel(c.bossLevel, language) : undefined,
    storyLines: (c.storyLinesByLanguage?.[language] ?? c.storyLines).map((l) =>
      l.replace("{LANG}", getLanguageService(language).label),
    ) as [string, string],
  }));
}

/**
 * Shown when a player clears the last chapter built in their language. A route
 * that stops after Act I (none today — kept for the next new language) says so
 * plainly and points at the language switch on the chapter intro; the others
 * are waiting on new chapters.
 */
function endOfRouteNote(language: LanguageId): string {
  const name = getLanguageService(language).label.toLowerCase();
  if (!isChallengeAvailable("chapter-04", language)) {
    return `that's all of act i in ${name}. act ii in ${name} is on its way — your progress is saved. to keep the escape going now, switch language on the chapter intro.`;
  }
  return `that's every chapter built so far. the next ones are on their way — your ${name} progress is saved.`;
}

/** The id/number pairs progress logic needs. */
function chapterRefs(chapters: ChapterConfig[]) {
  return chapters.map((c) => ({ id: c.challenge.id, chapter: c.challenge.chapter }));
}

/** Resume where this language's progress left off (mid-chapter checkpoint first). */
function resumeIndex(state: PersistedState, language: LanguageId): number {
  return resumeChapterIndex(chapterRefs(chaptersFor(language)), progressFor(state.progress, language));
}

function GameRouter() {
  const { user, loading: authLoading } = useAuth();
  const [persisted, setPersisted] = useState<PersistedState | null>(null);
  const [chapterIndex, setChapterIndex] = useState(0);
  const language: LanguageId = persisted?.settings.language ?? "go";
  const storyBranch = persisted ? progressFor(persisted.progress, language).storyBranch : null;
  const chapters = useMemo(() => chaptersFor(language, storyBranch), [language, storyBranch]);
  const [isMobile, setIsMobile] = useState(false);
  const [mobileChecked, setMobileChecked] = useState(false);
  // The first-session screens (hook → what you know → pace). Held here, above
  // GameScreen, because picking a language re-keys (remounts) GameScreen.
  const [onboarding, setOnboarding] = useState<OnboardingStage | null>(null);

  // Compact gameplay uses a dedicated single-pane shell.
  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    function check() {
      setIsMobile(media.matches);
      setMobileChecked(true);
    }
    check();
    media.addEventListener("change", check);
    return () => media.removeEventListener("change", check);
  }, []);

  // Signed in: warm the story stages (prologue, playable beat) in the
  // background so CONNECT TO MAYA starts instantly.
  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(prefetchStages, 400);
    return () => clearTimeout(timer);
  }, [user]);

  // Load persisted state once auth has settled. Loading on mount raced the
  // auth check: the save was read before AuthProvider had installed the cloud
  // backend, so a signed-in player could be shown (and then overwrite) the
  // wrong copy. Re-runs if the signed-in user changes.
  const userId = user?.id ?? null;
  useEffect(() => {
    if (authLoading || !userId) return;
    let active = true;
    loadPersistedState().then((state) => {
      if (!active) return;
      setPersisted(state);
      if (!state.settings.languageChosen) setOnboarding("hook");
      // Resume at this language's checkpoint / first uncleared chapter
      const lang = state.settings.language ?? "go";
      setChapterIndex(resumeIndex(state, lang));
    });
    return () => {
      active = false;
    };
  }, [authLoading, userId]);

  const handleSave = useCallback((payload: SavePayload) => {
    setPersisted((prev) => {
      if (!prev) return prev;
      // Story progress belongs to the language being played; XP and hearts are the player's.
      const lang = prev.settings.language ?? "go";
      const updated: PersistedState = {
        ...prev,
        stats: {
          ...prev.stats,
          xp: payload.xp,
          level: payload.level,
          hearts: payload.hearts,
          aiTokens: (prev.stats.aiTokens ?? 0) + (payload.aiTokensEarned ?? 0),
        },
        library: payload.library,
        progress: withProgress(prev.progress, lang, applyProgressSave(progressFor(prev.progress, lang), payload)),
      };
      savePersistedState(updated);
      return updated;
    });
  }, []);

  // Progress-only saves (e.g. "intro beat played through") — no stats change.
  const handleProgress = useCallback((save: ProgressSave) => {
    setPersisted((prev) => {
      if (!prev) return prev;
      const lang = prev.settings.language ?? "go";
      const current = progressFor(prev.progress, lang);
      const next = applyProgressSave(current, save);
      if (next === current) return prev;
      const updated: PersistedState = { ...prev, progress: withProgress(prev.progress, lang, next) };
      savePersistedState({ progress: updated.progress });
      return updated;
    });
  }, []);

  const handleSaveSettings = useCallback((partial: Partial<PlayerSettings>) => {
    for (const [key, value] of Object.entries(partial)) {
      if (value !== undefined) trackSettingChange(key, value as string | boolean);
    }
    setPersisted((prev) => {
      if (!prev) return prev;
      const updated: PersistedState = {
        ...prev,
        settings: { ...prev.settings, ...partial },
      };
      savePersistedState({ settings: updated.settings });
      return updated;
    });
  }, []);

  const advanceChapter = useCallback(() => {
    setChapterIndex((i) => Math.min(i + 1, chapters.length - 1));
  }, [chapters.length]);

  // Switching language resumes that language's own progress.
  const changeLanguage = useCallback((next: LanguageId) => {
    if (!persisted) return;
    trackSettingChange("language", next);
    const updated: PersistedState = {
      ...persisted,
      settings: { ...persisted.settings, language: next, languageChosen: true },
    };
    setPersisted(updated);
    savePersistedState({ settings: updated.settings });
    setChapterIndex(resumeIndex(updated, next));
  }, [persisted]);

  // Gate: Google sign-in is required before the game runs. The boot screen is
  // what the server renders, so the title is up before any JS has loaded.
  if (authLoading) {
    return <BootScreen step={0} label="ESTABLISHING SECURE CHANNEL" />;
  }
  if (!user) {
    return <SignInScreen />;
  }

  // Persistence + mobile check
  if (!persisted || !mobileChecked) {
    return <BootScreen step={1} label="RESTORING SAVE DATA" />;
  }

  const config = chapters[Math.min(chapterIndex, chapters.length - 1)];
  const langProgress = progressFor(persisted.progress, language);
  const resume = resumeFor(langProgress, config.challenge.id, config.challenge.steps.length);
  const initialState: InitialPersistedState = {
    xp: persisted.stats.xp,
    level: persisted.stats.level,
    hearts: persisted.stats.hearts,
    library: persisted.library,
    resume: resume ? { stepIndex: resume.stepIndex, code: resume.code } : null,
  };

  return (
    <LanguageProvider language={language}>
      <FeelProvider soundEnabled={persisted.settings.soundEnabled} hapticsEnabled={persisted.settings.hapticsEnabled ?? true}>
      <GameScreen
        key={`${language}:${config.challenge.id}`}
        config={config}
        hasNextChapter={chapterIndex < chapters.length - 1}
        onNextChapter={advanceChapter}
        initialState={initialState}
        onSave={handleSave}
        onIntroDone={() => handleProgress({ chapterId: config.challenge.id, introDone: true })}
        introDone={resume?.introDone ?? false}
        onSaveSettings={handleSaveSettings}
        onChangeLanguage={changeLanguage}
        onboarding={onboarding}
        onOnboardingChange={setOnboarding}
        language={language}
        settings={persisted.settings}
        isMobile={isMobile}
        // From the saved progress, not the chapter cursor: the cursor only
        // moves on CONTINUE, so a just-cleared chapter (or one cleared before
        // a reload that resumed elsewhere) never counted toward Concepts.
        completedChapterIds={completedChapterIdsFor(chapterRefs(chapters), langProgress)}
        stepStars={langProgress.stepStars}
      />
      </FeelProvider>
    </LanguageProvider>
  );
}

interface GameScreenProps {
  config: ChapterConfig;
  hasNextChapter: boolean;
  onNextChapter: () => void;
  initialState: InitialPersistedState;
  onSave: (payload: SavePayload) => void;
  /** Persist that this chapter's intro beat has been played through. */
  onIntroDone: () => void;
  /** This chapter's intro beat was already played (saved checkpoint) — don't force it again. */
  introDone: boolean;
  onSaveSettings: (settings: Partial<PlayerSettings>) => void;
  onChangeLanguage: (language: LanguageId) => void;
  /** First-session screen being shown on the intro, or null for the normal intro. */
  onboarding: OnboardingStage | null;
  onOnboardingChange: (stage: OnboardingStage | null) => void;
  language: LanguageId;
  completedChapterIds: string[];
  settings: PlayerSettings;
  isMobile: boolean;
  /** Best stars per step in this language (saved progress). */
  stepStars?: Record<string, number>;
}

function GameScreen({ config, hasNextChapter, onNextChapter, initialState, onSave, onIntroDone, introDone, onSaveSettings, onChangeLanguage, onboarding, onOnboardingChange, language, settings, completedChapterIds, isMobile, stepStars }: GameScreenProps) {
  const { challenge, twist, introScenes, completeScenes } = config;
  const pace = settings.pace ?? "thriller";
  const [state, actions] = useGame(challenge, twist ?? null, initialState, onSave, isMobile ? 1.5 : 1, language, pace);
  const lang = getLanguageService(language);
  // Heavy backends (Python's interpreter) start loading while the intro plays.
  useEffect(() => {
    lang.warmup?.();
  }, [lang]);
  const musicOn = settings.musicEnabled ?? true;
  const audio = useGameAudio(state, settings.soundEnabled, musicOn);
  const toggleMusic = () => onSaveSettings({ musicEnabled: !musicOn });
  const hapticsOn = settings.hapticsEnabled ?? true;
  const toggleHaptics = () => onSaveSettings({ hapticsEnabled: !hapticsOn });
  // Phone: a step with an arrange puzzle starts as pieces to put in order. The
  // player can leave for the keyboard (per step); the arranged code carries over.
  const [typedInstead, setTypedInstead] = useState<Record<string, true>>({});
  const arrangePuzzle =
    isMobile && state.currentStep.arrange && !typedInstead[state.currentStep.id] ? state.currentStep.arrange : null;
  const arrangeSeed = useMemo(() => {
    let h = 2166136261;
    for (const ch of `${language}:${state.currentStep.id}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return h >>> 0;
  }, [language, state.currentStep.id]);
  const chapterStarTally = chapterStars(stepStars, challenge.steps.map((st) => st.id));
  const [showPrologue, setShowPrologue] = useState(false);
  const [showCinematic, setShowCinematic] = useState(false);
  const [showWinCinematic, setShowWinCinematic] = useState(false);
  const [debriefDone, setDebriefDone] = useState(false);
  // Warm-up type-along opens the lesson (muscle memory) before explanations.
  const [showWarmup, setShowWarmup] = useState(false);
  const [showBeginner, setShowBeginner] = useState(false);
  // The detailed walkthrough is still one click away, but it no longer gates
  // a new player's first mission.
  const [forceBeginner, setForceBeginner] = useState(false);
  const [showBossArena, setShowBossArena] = useState(false);
  const [showAllegiance, setShowAllegiance] = useState(false);
  const [showDuel, setShowDuel] = useState(false);
  const [bossVictory, setBossVictory] = useState(false);
  // The full level brief, opened on demand from the objective bar. Closes itself
  // on step change so it never lingers over a new task.
  const [showObjectives, setShowObjectives] = useState(false);
  useEffect(() => {
    setShowObjectives(false);
  }, [state.currentStepIndex]);
  const [showTour, setShowTour] = useState(!settings.tourCompleted && !isMobile && settings.beginnerMode);
  // Clock urgency drives the "running out of time" screen shake. The timer
  // reports its own tier (none/warn/crit); we only shake on crit.
  const [timeUrgency, setTimeUrgency] = useState<TimerUrgency>("none");
  const timeCritical = timeUrgency === "crit" && state.phase === "playing";
  const mobileViewportHeight = useMobileViewport(isMobile);
  const beginnerNotes = getBeginnerNotes(challenge.id, language);

  // "Stuck" re-evaluates every few seconds so the hint button can light up on
  // idle time as well as on failed attempts.
  const [stuckTick, setStuckTick] = useState(0);
  useEffect(() => {
    if (state.phase !== "playing") return;
    const iv = setInterval(() => setStuckTick((n) => n + 1), 5000);
    return () => clearInterval(iv);
  }, [state.phase]);
  const stuck = useMemo(
    () => state.phase === "playing" && state.stepStartedAt > 0 && isStuck(state.attempts, Date.now() - state.stepStartedAt),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stuckTick is the clock
    [state.phase, state.attempts, state.stepStartedAt, stuckTick],
  );

  // Packages this step ships (e.g. cellblock) so their members autocomplete.
  const extraPackages = useMemo(
    () => (state.currentStep.compileModule ? lang.extraPackagesFromModule(state.currentStep.compileModule) : []),
    [state.currentStep.compileModule, lang],
  );

  // The terminal is "on" (lit, thick cursor) when it's the player's turn to type.
  const awaitingInput =
    state.phase === "playing" &&
    !state.busy &&
    !state.gamePaused &&
    !state.waitingForContinue;
  const prevAwaitingRef = useRef(false);
  useEffect(() => {
    if (awaitingInput && !prevAwaitingRef.current) {
      audio.playSfx("terminal-beep", 0.35);
    }
    prevAwaitingRef.current = awaitingInput;
  }, [awaitingInput, audio]);

  // Mobile focus: one thing at a time. When Maya is talking (generating, mid-
  // message, or waiting for the player to read), the phone should be on CHAT;
  // when it's the player's turn to type, it should be on CODE. Hint reveals post
  // a Maya message, so they ride this into CHAT and read full-width rather than as
  // a truncated banner over the editor. null = don't force a switch (e.g. mission
  // modal, transitions) so we never fight a deliberate MISSION/MORE tap.
  const focusMode: "narrative" | "code" | null =
    state.phase !== "playing"
      ? null
      : state.busy || state.gamePaused || state.waitingForContinue
        ? "narrative"
        : awaitingInput
          ? "code"
          : null;

  // Resizable split
  const [chatWidth, setChatWidth] = useState(settings.chatWidthPercent || 42);
  const draggingRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleDragStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    draggingRef.current = true;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const onMove = (ev: MouseEvent) => {
      if (!draggingRef.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      const clamped = Math.max(25, Math.min(65, pct));
      setChatWidth(clamped);
    };
    const onUp = () => {
      draggingRef.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
      // Persist
      setChatWidth((w) => {
        onSaveSettings({ chatWidthPercent: Math.round(w) });
        return w;
      });
    };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }, [onSaveSettings]);

  // A guided UI tour owns the screen first; do not let Maya start narrating
  // beneath it. Her mission briefing begins only when the player completes/skips it.
  const startRound = () => actions.startGame({ deferMission: showTour });

  // After the warm-up: open the field manual. Every level opens the book first —
  // you can't skip opening it, only skip reading it (close it straight away).
  const enterExplanations = () => {
    if (beginnerNotes) {
      trackBeginnerStart(challenge.id);
      setShowBeginner(true);
    } else if (config.allegiance) {
      setShowAllegiance(true);
    } else if (config.duel) {
      setShowDuel(true);
    } else if (config.bossFightConfig) {
      requestAnimationFrame(() => setShowBossArena(true));
    } else {
      startRound();
    }
  };

  // Leave the intro screen for the story: the prologue first (once, or on
  // request), then the playable intro beat.
  const resumeStep = initialState.resume?.stepIndex ?? 0;
  const resuming = introDone || resumeStep > 0;
  // Steps cleared in this chapter, for the Concepts tracker's partial credit.
  // The saved checkpoint leads the live index (it's written the moment a step
  // clears, before the player taps on to the next one).
  const currentSteps = {
    done: state.phase === "win" || state.phase === "twist"
      ? state.totalSteps
      : Math.max(state.currentStepIndex, resumeStep),
    total: state.totalSteps,
  };
  const beginStory = (replayPrologue = false) => {
    if (!settings.languageChosen) onSaveSettings({ languageChosen: true });
    if (resuming && !replayPrologue) {
      // Returning mid-chapter: the prologue and the playable intro beat were
      // already played, so go straight back to work. Mid-step resumes skip
      // the field manual too (it's in NOTES); a resume at step 1 still opens
      // it, since that's where the round begins.
      trackChapterStart(challenge.id, challenge.chapter);
      recordActivity({ kind: "chapter_start", language, chapterId: challenge.id });
      if (resumeStep > 0 && !config.bossFightConfig) startRound();
      else enterExplanations();
      return;
    }
    const prologue = !!config.prologueScenes && (replayPrologue || !settings.prologueSeen);
    // Gesture-anchored drone for the intro beat — held silent under the
    // prologue, which brings its own sound bed.
    audio.startLoop("dark-drone-1", prologue ? 0 : 0.08, 5000);
    trackChapterStart(challenge.id, challenge.chapter);
    recordActivity({ kind: "chapter_start", language, chapterId: challenge.id });
    if (prologue) {
      // Marked seen as it starts: it plays once, and is replayable from here.
      if (!settings.prologueSeen) onSaveSettings({ prologueSeen: true });
      setShowPrologue(true);
      trackCinematicStart(challenge.id, "prologue");
    } else {
      setShowCinematic(true);
      trackCinematicStart(challenge.id, "intro");
    }
  };

  const startGuided = () => {
    setForceBeginner(true);
    onSaveSettings({ beginnerMode: true });
    if (!isMobile) setShowTour(true);
    beginStory();
  };

  if (state.phase === "intro" && !showPrologue && !showCinematic && !showWarmup && !showBeginner && !showBossArena && !showAllegiance && !showDuel) {
    return <IntroScreen
      config={config}
      language={language}
      languageChosen={settings.languageChosen}
      ctaOverride={resuming
        ? resumeStep > 0
          ? `CONTINUE · STEP ${resumeStep + 1}/${challenge.steps.length}`
          : "CONTINUE"
        : undefined}
      onChangeLanguage={onChangeLanguage}
      onStart={() => beginStory()}
      onGuidedStart={startGuided}
      pace={pace}
      onChangePace={(next) => onSaveSettings({ pace: next })}
      onboarding={onboarding}
      onOnboardingChange={onOnboardingChange}
      priorLanguage={settings.priorLanguage}
      onChangePrior={(prior) => onSaveSettings({ priorLanguage: prior })}
      onFinishOnboarding={(next) => {
        // Instruction and pressure are separate choices: what you already
        // know decides guided mode; the pace decides the clock.
        onSaveSettings({ pace: next });
        onOnboardingChange(null);
        if (settings.priorLanguage === "none") startGuided();
        else {
          if (settings.beginnerMode) onSaveSettings({ beginnerMode: false });
          beginStory();
        }
      }}
      onReplayPrologue={config.prologueScenes && settings.prologueSeen ? () => beginStory(true) : undefined}
    />;
  }

  if (showPrologue && config.prologueScenes) {
    return (
      <CinematicScene
        scenes={config.prologueScenes}
        title="PROLOGUE"
        subtitle="HOW SHE GOT HERE"
        soundEnabled={settings.soundEnabled}
        loopsEnabled={musicOn}
        onComplete={() => {
          audio.setLoopVolume("dark-drone-1", 0.08, 1500);
          setShowPrologue(false);
          setShowCinematic(true);
          trackCinematicStart(challenge.id, "intro");
        }}
      />
    );
  }

  if (showCinematic) {
    return (
      <AdventureLevel
        level={config.introLevel}
        fallbackScenes={introScenes}
        fallbackTitle={config.introTitle}
        fallbackSubtitle={config.introSubtitle}
        soundEnabled={settings.soundEnabled}
        loopsEnabled={musicOn}
        compact={isMobile}
        onComplete={() => {
          // The gesture-anchored drone from the intro screen ends with the film.
          audio.stopLoop("dark-drone-1", 1500);
          setShowCinematic(false);
          // Checkpoint: a reload from here on never forces this beat again.
          onIntroDone();
          // Round 1 opens with the type-along warm-up, then explanations.
          // (Later chapters need their own lesson-specific warm-up content.)
          if (challenge.chapter === 1 && (settings.beginnerMode || forceBeginner)) {
            setShowWarmup(true);
          } else {
            enterExplanations();
          }
        }}
      />
    );
  }

  // ── Warm-up (type-along) — muscle memory before the concepts are explained ──
  if (showWarmup) {
    return (
      <Warmup
        fontScale={settings.tutorialFontScale ?? 2}
        onFontScaleChange={(scale) => onSaveSettings({ tutorialFontScale: scale })}
        onComplete={() => {
          setShowWarmup(false);
          enterExplanations();
        }}
      />
    );
  }

  if (showBeginner && beginnerNotes) {
    return (
      <BookReader
        notes={beginnerNotes}
        chapter={bookChapterFor(challenge.id, language)}
        chapterId={challenge.id}
        soundEnabled={settings.soundEnabled}
        fontScale={settings.tutorialFontScale ?? 2}
        onFontScaleChange={(scale) => onSaveSettings({ tutorialFontScale: scale })}
        onReady={() => {
          setShowBeginner(false);
          trackBeginnerComplete(challenge.id, 0);
          if (config.allegiance) {
            setShowAllegiance(true);
          } else if (config.duel) {
            setShowDuel(true);
          } else if (config.bossFightConfig) {
            setShowBossArena(true);
          } else {
            startRound();
          }
        }}
        onHotspotXP={actions.addXP}
      />
    );
  }

  // ── Boss 3: the judgment (Kira) — no hearts, no game over ──
  if (showAllegiance && config.allegiance) {
    return (
      <AllegianceBoss
        language={language}
        compact={isMobile}
        soundEnabled={settings.soundEnabled}
        loopsEnabled={musicOn}
        vimEnabled={settings.vimModeEnabled}
        onFinish={(result) => {
          const xp = initialState.xp + result.tally.total;
          onSave({
            xp,
            level: calculateLevel(xp),
            hearts: initialState.hearts,
            library: initialState.library,
            completedChapter: challenge.chapter,
            kiraVerdict: result.verdict ?? undefined,
            aiTokensEarned: result.tally.tokens,
          });
          setShowAllegiance(false);
          setBossVictory(true);
          trackBossVictory(challenge.id, result.tally.total, 0);
          recordActivity({ kind: "chapter_complete", language, chapterId: challenge.id, data: { verdict: result.verdict ?? "none", outcome: result.outcome } });
        }}
      />
    );
  }

  // ── Boss 4: the debugging duel (Vasik T2) — doors and a clock, no hearts ──
  if (showDuel && config.duel) {
    return (
      <DebugDuelBoss
        language={language}
        compact={isMobile}
        soundEnabled={settings.soundEnabled}
        loopsEnabled={musicOn}
        vimEnabled={settings.vimModeEnabled}
        study={pace === "study"}
        onFinish={(result) => {
          const xp = initialState.xp + result.tally.total;
          onSave({
            xp,
            level: calculateLevel(xp),
            hearts: initialState.hearts,
            library: initialState.library,
            completedChapter: challenge.chapter,
            aiTokensEarned: result.tally.tokens,
          });
          setShowDuel(false);
          setBossVictory(true);
          trackBossVictory(challenge.id, result.tally.total, 0);
          recordActivity({ kind: "chapter_complete", language, chapterId: challenge.id, data: { seconds: Math.round(result.seconds) } });
        }}
      />
    );
  }

  // ── Boss Fight (3D physical duel + code-at-cover) ──
  if (showBossArena && config.bossLevel) {
    return (
      <BossFight3D
        level={config.bossLevel}
        chapterNumber={challenge.chapter}
        initialXP={initialState.xp}
        initialLevel={initialState.level}
        initialHearts={initialState.hearts}
        soundEnabled={settings.soundEnabled}
        loopsEnabled={musicOn}
        vimEnabled={settings.vimModeEnabled}
        compact={isMobile}
        language={language}
        onSave={(payload) => {
          onSave({
            xp: payload.xp,
            level: payload.level,
            hearts: payload.hearts,
            library: initialState.library,
            completedChapter: payload.completedChapter,
          });
        }}
        onVictory={() => {
          setShowBossArena(false);
          setBossVictory(true);
          trackBossVictory(challenge.id, 0, 0);
          recordActivity({ kind: "chapter_complete", language, chapterId: challenge.id });
        }}
        onGameOver={() => {
          trackGameOver(challenge.id, "boss_attack");
          recordActivity({ kind: "game_over", language, chapterId: challenge.id, data: { cause: "boss_attack" } });
        }}
        onRetry={() => {
          trackRetry(challenge.id);
        }}
      />
    );
  }

  // ── Boss Arena (legacy 2D — fallback for any chapter without a 3D arena) ──
  if (showBossArena && config.bossFightConfig) {
    return (
      <BossArena
        config={config.bossFightConfig}
        chapterNumber={challenge.chapter}
        initialXP={initialState.xp}
        initialLevel={initialState.level}
        initialHearts={initialState.hearts}
        soundEnabled={settings.soundEnabled}
        vimEnabled={settings.vimModeEnabled}
        compact={isMobile}
        onSave={(payload) => {
          onSave({
            xp: payload.xp,
            level: payload.level,
            hearts: payload.hearts,
            library: initialState.library,
            completedChapter: payload.completedChapter,
          });
        }}
        onVictory={() => {
          setShowBossArena(false);
          setBossVictory(true);
          trackBossVictory(challenge.id, 0, 0);
          recordActivity({ kind: "chapter_complete", language, chapterId: challenge.id });
        }}
        onGameOver={() => {
          trackGameOver(challenge.id, "boss_attack");
          recordActivity({ kind: "game_over", language, chapterId: challenge.id, data: { cause: "boss_attack" } });
        }}
        onRetry={() => {
          trackRetry(challenge.id);
        }}
      />
    );
  }

  // ── Boss Victory Path — always redirect to / after boss (Act I paywall) ──
  if (bossVictory) {
    if (!showWinCinematic) {
      return (
        <AdventureLevel
          level={config.completeLevel}
          fallbackScenes={completeScenes}
          fallbackTitle={config.completeTitle}
          fallbackSubtitle={config.completeSubtitle}
          soundEnabled={settings.soundEnabled}
          loopsEnabled={musicOn}
          compact={isMobile}
          onComplete={() => setShowWinCinematic(true)}
        />
      );
    }
    return (
      <WinModal
        xp={initialState.xp}
        level={initialState.level}
        library={initialState.library}
        title={config.completeTitle}
        subtitle={config.completeSubtitle}
        completedChapter={challenge.id}
        stars={chapterStarTally}
        onRetry={() => {
          // Kira's verdict is permanent for the run — there's no replaying it.
          if (config.allegiance) {
            window.location.href = "/";
            return;
          }
          setBossVictory(false);
          setShowWinCinematic(false);
          setShowBossArena(true);
        }}
        onContinue={() => { window.location.href = "/"; }}
        note={!hasNextChapter ? endOfRouteNote(language) : undefined}
      />
    );
  }

  if (state.phase === "gameover") {
    return (
      <GameOver
        onRetry={() => { trackRetry(challenge.id); actions.retryFromCheckpoint(); }}
        onRestart={() => { trackRetry(challenge.id); actions.restartGame(); }}
        onBuyHeart={actions.purchaseHeart}
        hearts={state.hearts}
        canBuyHeart={state.canBuyHeart}
        heartCostXP={state.heartCostXP}
      />
    );
  }

  if (state.phase === "win") {
    if (!showWinCinematic) {
      return (
        <AdventureLevel
          level={config.completeLevel}
          fallbackScenes={completeScenes}
          fallbackTitle={config.completeTitle}
          fallbackSubtitle={config.completeSubtitle}
          soundEnabled={settings.soundEnabled}
          loopsEnabled={musicOn}
          compact={isMobile}
          onComplete={() => setShowWinCinematic(true)}
        />
      );
    }
    // The zen lessons as a watchable debrief, before the summary.
    const chapterEntries = state.library.entries.filter((e) => e.stepId.startsWith(challenge.id + ":"));
    if (!debriefDone && chapterEntries.length > 0) {
      return (
        <ZenDebrief
          chapterTitle={challenge.title}
          entries={chapterEntries}
          soundEnabled={settings.soundEnabled}
          onDone={() => setDebriefDone(true)}
        />
      );
    }
    const replayChapter = () => {
      setShowWinCinematic(false);
      setDebriefDone(false);
      actions.retryFromCheckpoint();
    };
    const continueEscape = hasNextChapter ? onNextChapter : () => { window.location.href = "/"; };
    const endNote = !hasNextChapter ? endOfRouteNote(language) : undefined;
    // The takeaway: the pattern from the player's own solution, then an
    // optional transfer check. Falls back to the summary modal.
    const takeaway = takeawayFor(challenge.id);
    if (takeaway) {
      return (
        <ChapterTakeaway
          chapterId={challenge.id}
          title={config.completeTitle}
          subtitle={config.completeSubtitle}
          takeaway={takeaway}
          language={language}
          code={state.code}
          module={challenge.steps[challenge.steps.length - 1].compileModule}
          xp={state.xp}
          level={state.level}
          onRetry={replayChapter}
          onContinue={continueEscape}
          note={endNote}
        />
      );
    }
    return (
      <WinModal
        xp={state.xp}
        level={state.level}
        library={state.library}
        title={config.completeTitle}
        subtitle={config.completeSubtitle}
        completedChapter={challenge.id}
        stars={chapterStarTally}
        onRetry={replayChapter}
        onContinue={continueEscape}
        note={endNote}
      />
    );
  }

  let latestMayaMessage: string | undefined;
  for (let i = state.messages.length - 1; i >= 0; i--) {
    const message = state.messages[i];
    if (message.type === "maya" || message.type === "win") {
      latestMayaMessage = message.text;
      break;
    }
  }

  return (
    <>
      {/* Guided tour for first-time players */}
      {showTour && !isMobile && state.phase === "playing" && (
        <GuidedTour
          onComplete={() => {
            setShowTour(false);
            onSaveSettings({ tourCompleted: true });
            actions.beginMission();
          }}
        />
      )}

      {/* Overlay layers */}
      {/* A clear plays in two beats: what the code did (transmit cam), then what it earned. */}
      {state.consequence ? (
        <TransmitCam scene={state.consequence} onDone={actions.dismissConsequence} />
      ) : state.reward ? (
        <RewardCard reward={state.reward} soundEnabled={settings.soundEnabled} onDone={actions.dismissReward} />
      ) : null}
      {state.particles.map((p) => (
        <XPBurst
          key={p.id}
          amount={p.amount}
          onDone={() => actions.removeParticle(p.id)}
        />
      ))}
      {state.streaks.map((s) => (
        <StreakLabel
          key={s.id}
          text={s.text}
          onDone={() => actions.removeStreak(s.id)}
        />
      ))}
      {state.interrupt && (
        <Interrupt
          who={state.interrupt.who}
          text={state.interrupt.text}
          onDone={actions.dismissInterrupt}
        />
      )}
      {state.powerCut && <PowerCut onDone={() => {}} />}
      {state.twist && (
        <TwistReveal
          headline={state.twist.headline}
          lines={state.twist.lines}
          onDone={actions.dismissTwist}
        />
      )}

      {/* Scanline */}
      <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
        <div
          className="absolute w-full h-px"
          style={{
            background: "linear-gradient(transparent, rgba(var(--signal-rgb),.07), transparent)",
            animation: "scanline 7s linear infinite",
          }}
        />
      </div>

      {/* Main layout */}
      {isMobile ? (
        <MobileGameLayout
          height={mobileViewportHeight}
          shake={timeCritical}
          waitingForContinue={state.waitingForContinue}
          focusMode={focusMode}
          latestMessage={latestMayaMessage}
          topBar={
            <TopBar
              compact
              xp={state.xp}
              xpMax={300}
              level={state.level}
              inRush={state.inRush}
              busy={state.busy}
              hearts={state.hearts}
              musicEnabled={musicOn}
              onToggleMusic={toggleMusic}
              hapticsEnabled={hapticsOn}
              onToggleHaptics={toggleHaptics}
              combo={state.combo}
              timerSlot={state.timerStartMs > 0 ? pace === "study" ? <StudyPaceLabel compact /> : (
                <LevelTimer
                  compact
                  startTimeMs={state.timerStartMs}
                  timeLimitSeconds={state.timerLimitSeconds}
                  bonusSeconds={state.timerBonusSeconds}
                  gameOverOnExpiry={state.timerGameOver}
                  onExpire={actions.handleTimerExpire}
                  stopped={state.timerStopped}
                  onUrgencyChange={setTimeUrgency}
                  soundEnabled={settings.soundEnabled}
                />
              ) : undefined}
            />
          }
          chatPanel={
            <ChatPanel
              messages={state.messages}
              busy={state.busy}
              chatInput={state.chatInput}
              onChatChange={actions.setChatInput}
              onSend={actions.sendChat}
              challengeTitle={`${challenge.title} · ${state.currentStep.title}`}
              challengeConcepts={challenge.concepts.join(" · ")}
              location={challenge.location}
              onMayaTypingStart={actions.onMayaTypingStart}
              onMayaTypingEnd={actions.onMayaTypingEnd}
              waitingForContinue={state.waitingForContinue}
              explainUsed={state.explainUsed}
              onContinue={actions.resumeFromPause}
              onExplain={actions.requestExplain}
              quickCheck={state.currentStep.quickCheck}
              stuck={stuck}
              compact
            />
          }
          codePanel={
            <div className="relative flex h-full min-h-0 flex-col">
              <ObjectiveBar
                compact
                challenge={challenge}
                currentStep={state.currentStep}
                currentStepIndex={state.currentStepIndex}
                jeopardy={state.jeopardy.activeEffects}
                onOpenMission={() => setShowObjectives(true)}
              />
              {state.aiSuggestOpen && state.aiSuggestions.length > 0 ? (
                <AISuggestPanel
                  suggestions={state.aiSuggestions}
                  tokens={state.aiTokens}
                  onUseSuggestion={actions.useAISuggestion}
                  onClose={actions.closeAISuggest}
                />
              ) : null}
              <CodeEditor
                isMobile
                code={state.code}
                onCodeChange={actions.setCode}
                onSubmit={actions.submitCode}
                onTest={actions.testCode}
                testing={state.testing}
                busy={state.busy}
                disabled={state.gamePaused}
                submissionFeedback={state.submissionFeedback}
                onDismissSubmissionFeedback={actions.dismissSubmissionFeedback}
                awaitingInput={awaitingInput}
                attempts={state.attempts}
                inRush={state.inRush}
                baseXP={state.currentStep.xp.base}
                rushBonus={state.currentStep.rushMode ? state.currentStep.xp.base : 0}
                fontSize={Math.max(settings.fontSize ?? 15, 16)}
                onFontSizeChange={(size) => onSaveSettings({ fontSize: size })}
                vimEnabled={false}
                extraPackages={extraPackages}
                language={language}
                chips={state.currentStep.chips}
                arrange={arrangePuzzle}
                arrangeSeed={arrangeSeed}
                onArrangeExit={() => setTypedInstead((t) => ({ ...t, [state.currentStep.id]: true }))}
                aiButton={state.aiTokens > 0 && state.aiSuggestions.length > 0 ? (
                  <button
                    type="button"
                    onClick={actions.openAISuggest}
                    className="ai-glow min-h-11 px-3 text-[10px] tracking-[1px] font-[family-name:var(--font-display)]"
                    style={{
                      color: "var(--color-info)",
                      background: "rgba(122,184,216,.16)",
                      border: "1px solid rgba(122,184,216,.6)",
                      textShadow: "0 0 8px rgba(122,184,216,.6)",
                    }}
                  >
                    ◆ AI ASSIST · {state.aiTokens}
                  </button>
                ) : undefined}
              />
            </div>
          }
          libraryPanel={<LibraryPanel library={state.library} />}
          notesPanel={
            <NotesPanel
              currentChapterId={challenge.id}
              completedChapterIds={completedChapterIds}
              fontScale={settings.tutorialFontScale ?? 2}
              onFontScaleChange={(scale) => onSaveSettings({ tutorialFontScale: scale })}
            />
          }
          conceptPct={summarizeCurriculum(completedChapterIds, challenge.id, language, currentSteps).pct}
          conceptsPanel={
            <ConceptTracker
              completedChapterIds={completedChapterIds}
              currentChapterId={challenge.id}
              currentSteps={currentSteps}
            />
          }
        />
      ) : (
      <div
        className={`h-dvh flex flex-col transition-colors duration-1000${timeCritical ? " time-danger-shake" : ""}`}
        style={{
          background: "var(--color-background)",
        }}
      >
        <div data-tour="top-bar">
        <TopBar
          xp={state.xp}
          xpMax={300}
          level={state.level}
          inRush={state.inRush}
          busy={state.busy}
          hearts={state.hearts}
          musicEnabled={musicOn}
          onToggleMusic={toggleMusic}
          combo={state.combo}
          timerSlot={
            state.timerStartMs > 0 && (pace === "study" ? <StudyPaceLabel /> :
              <LevelTimer
                startTimeMs={state.timerStartMs}
                timeLimitSeconds={state.timerLimitSeconds}
                bonusSeconds={state.timerBonusSeconds}
                gameOverOnExpiry={state.timerGameOver && !showTour}
                onExpire={actions.handleTimerExpire}
                stopped={state.timerStopped || showTour}
                onUrgencyChange={setTimeUrgency}
                soundEnabled={settings.soundEnabled}
              />
            )
          }
        />
        </div>

        <div ref={containerRef} className="flex-1 flex overflow-hidden">
          {/* Left: Chat */}
          <div
            data-tour="chat-panel"
            className="min-w-0 flex flex-col"
            style={{
              width: `${state.jeopardy.editorNarrow ? Math.max(chatWidth, 55) : chatWidth}%`,
              opacity: state.jeopardy.chatLocked ? 0.5 : 1,
              transition: state.jeopardy.editorNarrow ? "width 500ms" : undefined,
            }}
          >
            <ChatPanel
              messages={state.messages}
              busy={state.busy}
              chatInput={state.chatInput}
              onChatChange={actions.setChatInput}
              onSend={actions.sendChat}
              challengeTitle={`${challenge.title} · ${state.currentStep.title}`}
              challengeConcepts={challenge.concepts.join(" · ")}
              location={challenge.location}
              onMayaTypingStart={actions.onMayaTypingStart}
              onMayaTypingEnd={actions.onMayaTypingEnd}
              waitingForContinue={state.waitingForContinue}
              explainUsed={state.explainUsed}
              onContinue={actions.resumeFromPause}
              onExplain={actions.requestExplain}
              quickCheck={state.currentStep.quickCheck}
              stuck={stuck}
            />
          </div>

          {/* Drag handle */}
          <div
            onMouseDown={handleDragStart}
            className="shrink-0 cursor-col-resize group flex items-center justify-center"
            style={{
              width: "5px",
              background: state.inRush ? "#2a1a0a" : "var(--color-border)",
            }}
          >
            <div
              className="w-px h-8 transition-colors group-hover:h-12"
              style={{ background: "rgba(var(--signal-rgb),.2)" }}
            />
          </div>

          {/* Right: Editor / Mission */}
          <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
            {/* Tabs */}
            <div
              data-tour="tab-bar"
              className="flex shrink-0"
              style={{
                background: "#04090f",
                borderBottom: "1px solid #0a1820",
              }}
            >
              {([["code", "CODE"], ["notes", "NOTES"], ["library", "LIBRARY"]] as const).map(
                ([t, label]) => {
                  const isHelp = t === "notes";
                  const active = state.tab === t;
                  return (
                    <button
                      key={t}
                      onClick={() => actions.setTab(t)}
                      className="bg-transparent text-[10px] tracking-[3px] px-4 py-2.5 cursor-pointer transition-colors"
                      style={{
                        color: active
                          ? isHelp ? "var(--color-info)" : "var(--color-signal)"
                          : "var(--color-foreground)",
                        opacity: active ? 1 : 0.6,
                        borderBottom: active
                          ? `2px solid ${isHelp ? "var(--color-info)" : "var(--color-signal)"}`
                          : "2px solid transparent",
                      }}
                    >
                      {label}
                    </button>
                  );
                }
              )}
            </div>

            {/* What to do right now — always visible above the work area */}
            <ObjectiveBar
              challenge={challenge}
              currentStep={state.currentStep}
              currentStepIndex={state.currentStepIndex}
              jeopardy={state.jeopardy.activeEffects}
              onOpenMission={() => setShowObjectives(true)}
            />

            {/* Tab content */}
            {state.tab === "code" && (
              <div data-tour="code-editor" className="relative flex-1 min-h-0 flex flex-col">
                {/* AI Suggest overlay */}
                {state.aiSuggestOpen && state.aiSuggestions.length > 0 && (
                  <AISuggestPanel
                    suggestions={state.aiSuggestions}
                    tokens={state.aiTokens}
                    onUseSuggestion={actions.useAISuggestion}
                    onClose={actions.closeAISuggest}
                  />
                )}
                <CodeEditor
                  code={state.code}
                  onCodeChange={actions.setCode}
                  onSubmit={actions.submitCode}
                onTest={actions.testCode}
                testing={state.testing}
                  busy={state.busy}
                  disabled={state.gamePaused}
                  submissionFeedback={state.submissionFeedback}
                  onDismissSubmissionFeedback={actions.dismissSubmissionFeedback}
                  awaitingInput={awaitingInput}
                  attempts={state.attempts}
                  inRush={state.inRush}
                  baseXP={state.currentStep.xp.base}
                  rushBonus={state.currentStep.rushMode ? state.currentStep.xp.base : 0}
                  fontSize={settings.fontSize ?? 15}
                  onFontSizeChange={(size) => onSaveSettings({ fontSize: size })}
                  vimEnabled={settings.vimModeEnabled}
                  onVimToggle={(enabled) => onSaveSettings({ vimModeEnabled: enabled })}
                  extraPackages={extraPackages}
                  language={language}
                  camFeed={(() => {
                    const cam = CAM_FEED_CONFIG[challenge.id] ?? DEFAULT_CAM;
                    return (
                      <MayaAnimation
                        scene={cam.scene}
                        animation={state.inRush ? cam.rushAnimation : cam.animation}
                        location={challenge.location}
                      />
                    );
                  })()}
                  aiButton={state.aiTokens > 0 && state.aiSuggestions.length > 0 ? (
                    <button
                      onClick={actions.openAISuggest}
                      className="ai-glow text-[10px] tracking-[2px] px-3 py-1.5 cursor-pointer font-[family-name:var(--font-display)]"
                      style={{
                        color: "var(--color-info)",
                        background: "rgba(122,184,216,.14)",
                        border: "1px solid rgba(122,184,216,.55)",
                        textShadow: "0 0 8px rgba(122,184,216,.6)",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = "rgba(122,184,216,.24)";
                        e.currentTarget.style.borderColor = "rgba(122,184,216,.85)";
                        e.currentTarget.style.animation = "none";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = "rgba(122,184,216,.14)";
                        e.currentTarget.style.borderColor = "rgba(122,184,216,.55)";
                        e.currentTarget.style.animation = "";
                      }}
                    >
                      ◆ AI ASSIST · {state.aiTokens}
                    </button>
                  ) : undefined}
                />
              </div>
            )}
            {state.tab === "library" && (
              <LibraryPanel library={state.library} />
            )}
            {state.tab === "notes" && (
              <NotesPanel
                currentChapterId={challenge.id}
                completedChapterIds={completedChapterIds}
                fontScale={settings.tutorialFontScale ?? 2}
                onFontScaleChange={(scale) => onSaveSettings({ tutorialFontScale: scale })}
              />
            )}
          </div>

          {/* Far right: whole-game concept map, always on (desktop ≥ lg) */}
          <div
            className="hidden lg:flex shrink-0 flex-col overflow-hidden"
            style={{ width: 210, borderLeft: "1px solid var(--color-border)" }}
          >
            <ConceptTracker
              compact
              completedChapterIds={completedChapterIds}
              currentChapterId={challenge.id}
              currentSteps={currentSteps}
            />
          </div>
        </div>
      </div>
      )}

      {showObjectives && (
        <LevelObjectivesOverlay
          challenge={challenge}
          currentStep={state.currentStep}
          currentStepIndex={state.currentStepIndex}
          totalSteps={state.totalSteps}
          onClose={() => setShowObjectives(false)}
        />
      )}
    </>
  );
}

/** Where the countdown would be, in study pace: say plainly there's no clock. */
function StudyPaceLabel({ compact = false }: { compact?: boolean }) {
  return (
    <span
      className={`font-[family-name:var(--font-display)] tracking-[2px] ${compact ? "text-[10px]" : "text-[11px]"}`}
      style={{ color: "var(--color-info)" }}
      title="Study pace — no countdown. Switch to Thriller on any chapter intro."
    >
      {compact ? "STUDY" : "STUDY · NO CLOCK"}
    </span>
  );
}

// Live establishing shot behind the chapter intro panel — the room the
// chapter opens in, breathing under its own light, on a slow ping-pong drift.
function introAmbientShot(config: ChapterConfig): SceneDefinition {
  const first = config.introScenes[0];
  return {
    background: first.background,
    actors: first.actors.map((a) => ({ ...a, path: undefined, endAnimation: undefined })),
    // Framed left of the opening shot so the actor sits at the frame's edge,
    // clear of the brief in the middle of the screen.
    camera: [
      { x: first.camera[0].x - 110, y: first.camera[0].y, zoom: (first.camera[0].zoom ?? 1) * 0.98, time: 0 },
      { x: first.camera[0].x - 90, y: first.camera[0].y - 8, zoom: (first.camera[0].zoom ?? 1) * 1.1, time: 14000 },
    ],
    durationMs: 14000,
    location: first.location,
  };
}

type OnboardingStage = "hook" | "know" | "pace";

function IntroScreen({
  config, language, languageChosen, ctaOverride, onChangeLanguage, onStart, onGuidedStart, onReplayPrologue,
  pace, onChangePace, onboarding, onOnboardingChange, priorLanguage, onChangePrior, onFinishOnboarding,
}: {
  config: ChapterConfig;
  language: LanguageId;
  languageChosen: boolean;
  /** Replaces the chapter CTA, e.g. "CONTINUE · STEP 2/2" when resuming from a checkpoint. */
  ctaOverride?: string;
  onChangeLanguage: (language: LanguageId) => void;
  onStart: () => void;
  onGuidedStart: () => void;
  /** Set once the prologue has played: watch it again, then into the chapter. */
  onReplayPrologue?: () => void;
  pace: Pace;
  onChangePace: (pace: Pace) => void;
  /** First visit: hook → what you know → pace, one screen each. null = normal intro. */
  onboarding: OnboardingStage | null;
  onOnboardingChange: (stage: OnboardingStage | null) => void;
  priorLanguage: PriorLanguage | undefined;
  onChangePrior: (prior: PriorLanguage) => void;
  onFinishOnboarding: (pace: Pace) => void;
}) {
  const { challenge, tagline, introTitle, introSubtitle, storyLines, ctaLabel } = config;
  const langLabel = getLanguageService(language).label;
  const ambient = useMemo(() => introAmbientShot(config), [config]);
  const firstVisit = onboarding === "hook";

  return (
    <div
      className="min-h-dvh flex items-center justify-center px-5 relative overflow-hidden"
      style={{
        background: "var(--color-background)",
        backgroundImage:
          "radial-gradient(ellipse at 50% 110%, rgba(0,60,20,.2) 0%, transparent 65%)",
      }}
    >
      {/* Live 3.5D backdrop — the chapter's opening room, dimmed behind the brief */}
      <div className="fixed inset-0 pointer-events-none" aria-hidden="true" style={{ opacity: 0.45 }}>
        {/* Cover-fit: keep the 16:10 picture and let it overflow the viewport. */}
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          style={{ width: "max(100vw, 165dvh)", aspectRatio: "16 / 10" }}
        >
          <PixiScene scene={ambient} width={640} height={400} crtEffect loop="pingpong" />
        </div>
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 50% 45%, transparent 0%, color-mix(in srgb, var(--color-background) 55%, transparent) 55%, var(--color-background) 100%)",
          }}
        />
      </div>

      {/* Grid overlay */}
      <div
        className="fixed inset-0 opacity-10 pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(rgba(0,255,80,.25) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,80,.25) 1px, transparent 1px)",
          backgroundSize: "44px 44px",
        }}
      />

      {/* Scanline */}
      <div className="fixed inset-0 pointer-events-none z-20 overflow-hidden">
        <div
          className="absolute w-full h-0.5"
          style={{
            background: "linear-gradient(transparent, rgba(var(--signal-rgb),.12), transparent)",
            animation: "scanline 5s linear infinite",
          }}
        />
      </div>

      <div
        className="max-w-[480px] w-full relative px-5 py-6"
        style={{ background: "color-mix(in srgb, var(--color-background) 62%, transparent)" }}
      >
        {onboarding === "know" ? (
          <KnowStep
            language={language}
            prior={priorLanguage}
            onChangeLanguage={onChangeLanguage}
            onChangePrior={onChangePrior}
            onNext={() => onOnboardingChange("pace")}
            onBack={() => onOnboardingChange("hook")}
          />
        ) : onboarding === "pace" ? (
          <PaceStep
            pace={pace}
            onPick={onFinishOnboarding}
            onBack={() => onOnboardingChange("know")}
          />
        ) : (
        <>
        {/* Title — no entrance fade: it carries straight on from the boot
            screen's title, so there's no dark beat between the two. */}
        <div className="text-center mb-7">
          <div className="text-[var(--color-dim)] text-[10px] tracking-[3px] sm:tracking-[6px] mb-3.5">
            {tagline}
          </div>
          <div
            className="font-[family-name:var(--font-display)] font-black text-[var(--color-signal)] tracking-[6px] leading-none glow-pulse"
            style={{ fontSize: "clamp(36px, 10vw, 72px)" }}
          >
            {introTitle}
          </div>
          <div className="text-[var(--color-dim)] text-[10px] tracking-[5px] mt-1.5">
            {introSubtitle}
          </div>
        </div>

        {/* First visit: how a mission works. After that: the chapter at a glance. */}
        {firstVisit ? (
          <LoopStrip />
        ) : (
          <div
            className="flex gap-1.5 mb-4 opacity-0"
            style={{ animation: "intro-in .6s ease .1s forwards" }}
          >
            {[
              [String(challenge.steps.length), challenge.steps.length === 1 ? "STEP" : "STEPS"],
              [String(challenge.steps.reduce((s, st) => s + st.xp.base, 0)), "BASE XP"],
            ].map(([v, l]) => (
              <div
                key={l}
                className="flex-1 border border-[#0a2a1a] py-2.5 text-center"
                style={{ background: "rgba(0,255,80,.015)" }}
              >
                <div className="font-[family-name:var(--font-display)] text-[var(--color-signal)] text-base font-bold">
                  {v}
                </div>
                <div className="text-[var(--color-dim)] text-[10px] tracking-[2px] mt-0.5">
                  {l}
                </div>
              </div>
            ))}
            {/* Pace — one tap to switch between study and thriller */}
            <button
              type="button"
              onClick={() => onChangePace(pace === "study" ? "thriller" : "study")}
              className="flex-1 border border-[#0a2a1a] py-2.5 text-center cursor-pointer transition-colors hover:border-[var(--color-signal)]"
              style={{ background: "rgba(0,255,80,.015)" }}
              title={pace === "study" ? "Study: no countdown. Tap for the timed escape." : "Thriller: the timed escape. Tap for no countdown."}
            >
              <div className="font-[family-name:var(--font-display)] text-[var(--color-signal)] text-base font-bold">
                {pace === "study" ? "STUDY" : "THRILLER"}
              </div>
              <div className="text-[var(--color-dim)] text-[10px] tracking-[2px] mt-0.5">
                PACE · SWITCH ⇄
              </div>
            </button>
          </div>
        )}

        {/* Language — switchable on any chapter intro (asked on the first visit's next screen) */}
        {!firstVisit && (
          <LanguagePicker language={language} highlight={!languageChosen} onChange={onChangeLanguage} />
        )}

        {/* Story */}
        <div
          className="border border-[#0a2a1a] border-l-[3px] border-l-[#2a8a5a] p-3.5 mb-3.5 opacity-0"
          style={{
            background: "rgba(0,255,80,.015)",
            animation: "intro-in .6s ease .25s forwards",
          }}
        >
          <div className="text-[var(--color-dim)] text-[10px] tracking-[3px] mb-2">
            ▸ SIGNAL INTERCEPTED · 02:14:07
          </div>
          <p className="text-[var(--color-dim)] text-xs leading-[1.8]">
            {storyLines[0]}
          </p>
          <p className="text-[var(--color-signal)] text-xs leading-[1.8] mt-1.5">
            {/* The language is asked on the next screen — don't name one yet. */}
            {firstVisit ? storyLines[1].replace(`a ${langLabel} programmer`, "a programmer") : storyLines[1]}
          </p>
        </div>

        {/* CTA */}
        <div
          className="opacity-0"
          style={{ animation: "intro-in .6s ease .4s forwards" }}
        >
          <button
            onClick={firstVisit ? () => onOnboardingChange("know") : onStart}
            className="w-full py-3.5 bg-transparent border-2 border-[var(--color-signal)]
                       text-[var(--color-signal)] font-[family-name:var(--font-display)]
                       text-xs tracking-[6px] cursor-pointer
                       hover:bg-[var(--color-signal)] hover:text-[var(--color-background)]
                       transition-colors"
          >
            {ctaOverride ?? ctaLabel}
          </button>
          {!firstVisit && (
            <button
              type="button"
              onClick={onGuidedStart}
              className="w-full mt-2.5 py-2.5 bg-transparent text-[10px] tracking-[2px] cursor-pointer transition-colors"
              style={{ color: "var(--color-info)", border: "1px solid rgba(122,184,216,.3)" }}
            >
              NEW TO {langLabel.toUpperCase()}? START GUIDED MODE
            </button>
          )}
          {onReplayPrologue && (
            <button
              type="button"
              onClick={onReplayPrologue}
              className="btn-secondary w-full mt-2.5 py-2 bg-transparent text-[10px] tracking-[2px] cursor-pointer transition-colors"
              style={{ color: "var(--color-foreground)", border: "1px solid rgba(184,212,160,.25)" }}
            >
              ▶ REPLAY THE PROLOGUE · HOW SHE GOT HERE
            </button>
          )}
          {!firstVisit && (
            <div className="text-center mt-2 text-[var(--color-dim)] text-[10px] tracking-[2px]">
              ⚡ FIRST TRY BONUS · SPEED BONUS · PLOT TWISTS{" "}
              <span className="cursor-blink">█</span>
            </div>
          )}
        </div>
        </>
        )}
      </div>
    </div>
  );
}


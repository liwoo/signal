"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { createHintState, revealNextHint } from "@/lib/game/hints";
import type { HintState } from "@/lib/game/hints";
import { buildReward } from "@/lib/game/reward";
import type { Reward } from "@/lib/game/reward";
import { comboBonus, formatMultiplier, nextCombo } from "@/lib/game/combo";
import { starsFor } from "@/lib/game/stars";
import { buildConsequence, type ConsequenceScene } from "@/lib/game/consequence";
import type { Challenge, ChallengeStep, TimedEvent, JeopardyEvent, KiraVerdict, LanguageId, Pace } from "@/types/game";
import type { ChatMsg } from "@/components/game/ChatPanel";
import { callMayaEngine, callMayaEngineAsync, getStepBank } from "@/lib/ai/engine";
import { chooseHelpReply, isJevStep } from "@/lib/ai/jev";
import { jevJudgeZen, jevRouteHelp } from "@/lib/ai/jev-client";
import { createEventScheduler } from "@/lib/game/events";
import { calculateTotalXP, calculateSpeedXP, calculateLevel } from "@/lib/game/xp";
import {
  createJeopardyState,
  applyJeopardyEvent,
  scrambleCode,
  type JeopardyState,
} from "@/lib/game/jeopardy";
import { INITIAL_HEARTS, loseHeart, buyHeart, canBuyHeart, HEART_COST_XP } from "@/lib/game/hearts";
import { analyzeZen, buildZenMessage, calculateMissedXP, evaluateZenRules } from "@/lib/game/zen";
import { getLanguageService } from "@/lib/lang/registry";
import {
  createLibraryState,
  recordZenResults,
  getMasteredRuleIds,
  type LibraryState,
} from "@/lib/game/library";
import {
  TOKEN_GRANT_CHAPTER_03,
  useToken,
  canUseAI,
  getAISuggestions,
  type AISuggestion,
} from "@/lib/game/ai-tokens";
import {
  createPauseState,
  isPaused,
  shouldQueueEvent,
  startPause as pureStartPause,
  holdForReply,
  markTypingDone,
  resume as pureResume,
  requestExplain as pureRequestExplain,
  resetExplainForNewStep,
  splitMayaMessage,
  type PauseState,
} from "@/lib/game/pause";
import { recordActivity } from "@/lib/classroom/activity";
import {
  trackCodeSubmit,
  trackCodeTest,
  trackStepComplete,
  trackChapterComplete,
  trackGameOver,
  trackZenBonus,
  trackHeartBuy,
  trackChatAsk,
  trackHintReveal,
  trackChatExplain,
  trackAISuggestOpen,
  trackAISuggestUse,
  trackTimerExpire,
  trackTimerBonus,
  trackHeartLost,
  trackJeopardy,
} from "@/lib/analytics";
import { logChatMessage } from "@/lib/supabase/chat-log";
import { clearGameDraft } from "@/lib/storage/local";
import { buildSubmissionFeedback } from "@/lib/game/submission-feedback";
import type { SubmissionFeedback } from "@/types/game";
import type { StepTestConfig } from "@/lib/ai/engine";

/** What the engine needs to grade a step (undefined → Maya's pattern checks only). */
function stepTestFor(step: ChallengeStep): StepTestConfig | undefined {
  return step.testHarness || step.expectedOutput || step.compileModule
    ? { testHarness: step.testHarness, expectedOutput: step.expectedOutput, requiredCode: step.requiredCode, compileModule: step.compileModule }
    : undefined;
}

/**
 * Clearing a step buys time back on the level clock. Getting it right should
 * feel like it pays off, and it keeps the countdown from being pure punishment:
 * every correct answer is a breath of room for the next one. Scaled by the
 * chapter's timingScale alongside the rest of the clock.
 */
/** The chat style each story voice speaks in (Kira's own colour from Act III). */
const SPEAKER_MSG_TYPE: Record<NonNullable<TimedEvent["speaker"]>, ChatMsg["type"]> = {
  MAYA: "maya",
  KIRA: "kira",
  REEVES: "reeves",
  GHOST: "ghost",
  VASIK: "vasik",
};

const STEP_TIME_REWARD_SECONDS = 30;
/** Extra seconds back when the step is cleared on the first attempt. */
const FIRST_TRY_TIME_REWARD_SECONDS = 15;

export interface InitialPersistedState {
  xp: number;
  level: number;
  hearts: number;
  library: LibraryState;
  /** Mid-chapter checkpoint for THIS chapter: start at this step, with this code carried forward. */
  resume?: { stepIndex: number; code?: string } | null;
}

export interface SavePayload {
  xp: number;
  level: number;
  hearts: number;
  library: LibraryState;
  /** The chapter (Challenge id) being played — keys the mid-chapter checkpoint. */
  chapterId?: string;
  completedChapter?: number;
  /** A step was cleared: resume at `stepIndex` (the next step) with this code. */
  checkpoint?: { stepIndex: number; code: string };
  /** Boss 3: the player's verdict on Kira — sets Act IV's branch. */
  kiraVerdict?: KiraVerdict;
  /** AI tokens earned (added to the player's stats). */
  aiTokensEarned?: number;
  /** A step just cleared with this many stars (best per step is kept). */
  stars?: { stepId: string; stars: number };
}

interface Particle {
  id: number;
  amount: number;
}

interface Streak {
  id: number;
  text: string;
}

interface TwistData {
  headline: string;
  lines: string[];
}

export interface GameState {
  phase: "intro" | "playing" | "twist" | "win" | "gameover";
  messages: ChatMsg[];
  code: string;
  chatInput: string;
  busy: boolean;
  xp: number;
  level: number;
  attempts: number;
  inRush: boolean;
  powerCut: boolean;
  interrupt: { who: string; text: string } | null;
  twist: TwistData | null;
  particles: Particle[];
  streaks: Streak[];
  tab: "code" | "mission" | "library" | "notes";
  // Timer
  timerStartMs: number;
  timerLimitSeconds: number;
  timerBonusSeconds: number;
  timerGameOver: boolean;
  timerStopped: boolean;
  // Jeopardy
  jeopardy: JeopardyState;
  // Steps
  currentStepIndex: number;
  totalSteps: number;
  currentStep: ChallengeStep;
  // Hearts
  hearts: number;
  canBuyHeart: boolean;
  heartCostXP: number;
  // Pause
  gamePaused: boolean;
  waitingForContinue: boolean;
  explainUsed: boolean;
  // Library
  library: LibraryState;
  // AI Tokens
  aiTokens: number;
  aiSuggestOpen: boolean;
  aiSuggestions: AISuggestion[];
  // Reward card for the last cleared step (null when none showing)
  reward: Reward | null;
  // Progressive hints
  hints: HintState;
  /** When the current step began (ms) — drives the "stuck" nudge. */
  stepStartedAt: number;
  /** The latest rejected submission, shown next to the code instead of burying it in chat. */
  submissionFeedback: SubmissionFeedback | null;
  /** A TEST run is in flight. */
  testing: boolean;
  /** Clean transmits in a row this round (multiplies step XP from 2). */
  combo: number;
  /** The transmit cam scene for the step that just cleared (shown before the reward card). */
  consequence: ConsequenceScene | null;
}

export interface GameActions {
  /** Start a clean round. Guided UI tours defer Maya until the tour has finished. */
  startGame: (options?: { deferMission?: boolean }) => void;
  /** Begin Maya's mission briefing after an intentionally deferred UI tour. */
  beginMission: () => void;
  sendChat: () => void;
  submitCode: () => void;
  setChatInput: (v: string) => void;
  setCode: (v: string) => void;
  setTab: (t: "code" | "mission" | "library" | "notes") => void;
  dismissInterrupt: () => void;
  dismissTwist: () => void;
  removeParticle: (id: number) => void;
  removeStreak: (id: number) => void;
  retryFromCheckpoint: () => void;
  restartGame: () => void;
  handleTimerExpire: () => void;
  purchaseHeart: () => void;
  addXP: (amount: number) => void;
  onMayaTypingStart: () => void;
  onMayaTypingEnd: () => void;
  resumeFromPause: () => void;
  requestExplain: () => void;
  openAISuggest: () => void;
  closeAISuggest: () => void;
  useAISuggestion: (suggestion: AISuggestion) => void;
  /** Reveal the next hint for the current step (costs XP); Maya posts it in chat. */
  revealHint: () => void;
  dismissReward: () => void;
  dismissSubmissionFeedback: () => void;
  /** Run the mission checks locally without transmitting (no attempt, no Maya). */
  testCode: () => void;
  /** The transmit cam finished (or was tapped through). */
  dismissConsequence: () => void;
}

export function useGame(
  challenge: Challenge,
  twistData: TwistData | null,
  initial?: InitialPersistedState,
  onSave?: (payload: SavePayload) => void,
  timingScale = 1,
  language: LanguageId = "go",
  /** Study: no countdown, no rush, no time rewards — same story. Thriller: the timed escape. */
  pace: Pace = "thriller"
): [GameState, GameActions] {
  const study = pace === "study";
  const [phase, setPhase] = useState<GameState["phase"]>("intro");
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [xp, setXp] = useState(initial?.xp ?? 0);
  const [hintState, setHintState] = useState<HintState>(createHintState);
  const [reward, setReward] = useState<Reward | null>(null);
  const [consequence, setConsequence] = useState<ConsequenceScene | null>(null);
  const [combo, setCombo] = useState(0);
  const comboRef = useRef(0);
  const [submissionFeedback, setSubmissionFeedback] = useState<SubmissionFeedback | null>(null);
  const [testing, setTesting] = useState(false);
  const [stepStartedAt, setStepStartedAt] = useState(0);
  const [level, setLevel] = useState(initial?.level ?? 1);
  const [attempts, setAttempts] = useState(0);
  const [tab, setTab] = useState<"code" | "mission" | "library" | "notes">("code");
  const [library, setLibrary] = useState<LibraryState>(
    () => initial?.library ?? createLibraryState()
  );
  const libraryRef = useRef(library);
  libraryRef.current = library;
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;

  // Step tracking — a returning player picks up at their saved checkpoint.
  const resumeStepIndex = Math.min(
    Math.max(0, initial?.resume?.stepIndex ?? 0),
    Math.max(0, challenge.steps.length - 1),
  );
  const [stepIndex, setStepIndex] = useState(resumeStepIndex);
  const EMPTY_STEP: ChallengeStep = {
    id: "", title: "", brief: "", starterCode: "", expectedBehavior: "",
    hints: [], rushMode: null, xp: { base: 0, firstTryBonus: 0, parTimeSeconds: 0 }, events: [],
  };
  const currentStep = challenge.steps[stepIndex] ?? EMPTY_STEP;
  // A step with starterCode null carries the previous step's code forward —
  // on resume that's the code saved with the checkpoint.
  const [code, setCode] = useState(currentStep.starterCode ?? initial?.resume?.code ?? "");

  const [inRush, setInRush] = useState(false);
  const [powerCut, setPowerCut] = useState(false);
  const [interrupt, setInterrupt] = useState<{ who: string; text: string } | null>(null);
  const [twist, setTwist] = useState<TwistData | null>(null);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [streaks, setStreaks] = useState<Streak[]>([]);

  // Hearts
  const [hearts, setHearts] = useState(initial?.hearts ?? INITIAL_HEARTS);

  // AI Tokens
  const [aiTokens, setAiTokens] = useState(0);
  const [aiSuggestOpen, setAiSuggestOpen] = useState(false);
  const aiIntroShownRef = useRef(false);

  // Timer state
  const [timerStartMs, setTimerStartMs] = useState(0);
  const [timerBonusSeconds, setTimerBonusSeconds] = useState(0);
  const [timerStopped, setTimerStopped] = useState(true);
  const effectiveTimeLimitSeconds = Math.round(challenge.timer.timeLimitSeconds * timingScale);

  // Refs for values needed in timer/rush callbacks to avoid stale closures
  const heartsRef = useRef(hearts);
  heartsRef.current = hearts;
  const xpRef = useRef(xp);
  xpRef.current = xp;
  const levelRef = useRef(level);
  levelRef.current = level;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const timerStoppedRef = useRef(timerStopped);
  timerStoppedRef.current = timerStopped;
  const backgroundPauseStartRef = useRef(0);
  const resumeAfterBackgroundRef = useRef(false);
  // Step ids whose rush bonus has already been added to the main clock, so a
  // re-armed scheduler can never grant the same bonus twice.
  const rushGrantedRef = useRef<Set<string>>(new Set());

  // Step ids that have already paid out a one-time "reached the final
  // checkpoint" time grant, so a retry/replay can't award it twice.
  const finalCheckpointBonusRef = useRef<Set<string>>(new Set());

  // Maya typing → timer pause (mutable ref for synchronous reads)
  const pauseRef = useRef<PauseState>(createPauseState());
  const queuedEventsRef = useRef<TimedEvent[]>([]);

  // Pending message chunks for paced delivery (continue between each)
  const pendingMsgRef = useRef<Array<{
    from: string;
    text: string | null;
    type: ChatMsg["type"];
    animated: boolean;
    onShow?: () => void;
  }>>([]);

  // React state mirrors for rendering
  const [waitingForContinue, setWaitingForContinue] = useState(false);
  const [explainUsed, setExplainUsed] = useState(false);

  // Jeopardy state
  const [jeopardy, setJeopardy] = useState<JeopardyState>(createJeopardyState);

  // Scramble interval ref
  const scrambleRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Two schedulers: one for level-wide events, one for step-scoped events
  const levelSchedulerRef = useRef(createEventScheduler());
  const stepSchedulerRef = useRef(createEventScheduler());
  const startTimeRef = useRef<number>(0);
  const stepStartTimeRef = useRef<number>(0);

  const msgIdCounter = useRef(0);

  const addMsg = useCallback(
    (from: string, text: string, type: ChatMsg["type"], animated = false) => {
      const id = `msg-${++msgIdCounter.current}`;
      setMessages((prev) => [
        ...prev,
        { id, from, text, type, animated },
      ]);
    },
    []
  );

  const idCounter = useRef(0);

  const showStreak = useCallback((text: string) => {
    const id = ++idCounter.current;
    setStreaks((s) => [...s, { id, text }]);
  }, []);

  // Apply a jeopardy event
  const fireJeopardy = useCallback(
    (event: JeopardyEvent) => {
      trackJeopardy(challenge.id, event);
      setJeopardy((prev) => {
        const result = applyJeopardyEvent(prev, event, Date.now());
        if (result.message) {
          addMsg("SYS", `▸ ${result.message}`, "dim");
        }
        return result.jeopardy;
      });
    },
    [addMsg, challenge.id]
  );

  // Handle scramble effect
  useEffect(() => {
    if (jeopardy.scrambleActive && !scrambleRef.current) {
      scrambleRef.current = setInterval(() => {
        setCode((prev) => scrambleCode(prev, jeopardy.scrambleCount));
        addMsg("SYS", "▸ signal corrupted · fix the damage", "dim");
      }, jeopardy.scrambleIntervalMs);
    }
    if (!jeopardy.scrambleActive && scrambleRef.current) {
      clearInterval(scrambleRef.current);
      scrambleRef.current = null;
    }
    return () => {
      if (scrambleRef.current) {
        clearInterval(scrambleRef.current);
        scrambleRef.current = null;
      }
    };
  }, [jeopardy.scrambleActive, jeopardy.scrambleIntervalMs, jeopardy.scrambleCount, addMsg]);

  // Chat lock expiry
  useEffect(() => {
    if (!jeopardy.chatLocked) return;
    const remaining = jeopardy.chatLockUntilMs - Date.now();
    if (remaining <= 0) {
      setJeopardy((prev) => ({ ...prev, chatLocked: false }));
      return;
    }
    const timer = setTimeout(() => {
      setJeopardy((prev) => ({ ...prev, chatLocked: false }));
      addMsg("SYS", "▸ maya back online", "dim");
    }, remaining);
    return () => clearTimeout(timer);
  }, [jeopardy.chatLocked, jeopardy.chatLockUntilMs, addMsg]);

  // Sync ref → React state helper
  const syncPauseState = useCallback((ps: PauseState) => {
    pauseRef.current = ps;
    setWaitingForContinue(ps.waitingForContinue);
    setExplainUsed(ps.explainUsed);
  }, []);

  // Add a Maya message split into paragraph chunks for paced delivery.
  // `answerFirst` puts the remaining chunks at the FRONT of the pending queue —
  // a reply to the player's question must never wait behind queued narration.
  const addMayaChunked = useCallback(
    (from: string, text: string, type: ChatMsg["type"], answerFirst = false) => {
      const chunks = splitMayaMessage(text);
      if (chunks.length === 0) return;
      addMsg(from, chunks[0], type, true);
      const rest = chunks.slice(1).map((chunk) => ({ from, text: chunk, type, animated: true }));
      if (answerFirst) pendingMsgRef.current.unshift(...rest);
      else pendingMsgRef.current.push(...rest);
    },
    [addMsg]
  );

  // The level clock and the timer ref move together, so a hold/resume in the
  // same tick (resume → flush a queued story beat → hold again) reads the
  // truth instead of last render's value.
  const setStopped = useCallback((stopped: boolean) => {
    timerStoppedRef.current = stopped;
    setTimerStopped(stopped);
  }, []);

  /**
   * Freeze the level clock and every timed event while Maya is talking —
   * typing a reply, telling a story beat. Player-active time only: nothing
   * drains while the player is waiting on her or reading. No-op when the clock
   * is already held or not running.
   *
   * `forReply` (the player asked a question): an answer outranks a pending
   * "continue", so that prompt is withdrawn until the reply finishes typing.
   */
  const holdClock = useCallback((forReply = false) => {
    const before = pauseRef.current;
    const result = forReply
      ? holdForReply(before, Date.now(), timerStoppedRef.current)
      : pureStartPause(before, Date.now(), timerStoppedRef.current);
    if (!result || result === before) return;
    syncPauseState(result);
    if (isPaused(before)) return; // already held — only the prompt changed
    setStopped(true);
    levelSchedulerRef.current.pause();
    stepSchedulerRef.current.pause();
  }, [syncPauseState, setStopped]);

  const handleEvent = useCallback(
    (event: TimedEvent) => {
      // Queue events while game is paused (Maya typing + continue wait)
      if (shouldQueueEvent(pauseRef.current) || backgroundPauseStartRef.current > 0) {
        queuedEventsRef.current.push(event);
        return;
      }

      if (event.type === "story") {
        // A story beat is Maya talking: hold the clock while it plays, and
        // queue anything else that comes due until the player continues.
        holdClock();
        const who = event.speaker ?? "MAYA";
        setInterrupt({ who, text: event.message });
        addMsg(who, event.message, SPEAKER_MSG_TYPE[who], true);
      } else if (event.type === "system") {
        setInterrupt({ who: "SYSTEM", text: event.message });
        addMsg("SYS", event.message, "sys", true);
      } else if (event.type === "rush" && !study) {
        // Rush is a pressure *moment*, not a second countdown. It pours its
        // bonus time straight onto the single main clock (granted up front so
        // the player has room to do the harder step) and flips the UI into its
        // red "rush" state. There is no separate rush timer anymore.
        const step = challenge.steps[stepIndex];
        if (step?.rushMode && !rushGrantedRef.current.has(step.id)) {
          rushGrantedRef.current.add(step.id);
          const bonus = Math.round(step.rushMode.bonusTimeSeconds * timingScale);
          setInRush(true);
          setTimerBonusSeconds((prev) => prev + bonus);
          trackTimerBonus(challenge.id, bonus);
          const mins = Math.floor(bonus / 60);
          const secs = bonus % 60;
          const clk = mins > 0 ? `+${mins}:${String(secs).padStart(2, "0")}` : `+${secs}s`;
          addMsg("SYS", `▸ ${step.rushMode.label} · ${clk} on the clock`, "dim");
        }
      } else if (event.type === "powercut") {
        setPowerCut(true);
      }
    },
    [addMsg, challenge.id, challenge.steps, stepIndex, timingScale, holdClock, study]
  );

  // Clean up schedulers on unmount
  useEffect(() => {
    const levelSched = levelSchedulerRef.current;
    const stepSched = stepSchedulerRef.current;
    return () => {
      levelSched.stop();
      stepSched.stop();
    };
  }, []);

  // Start step-scoped events when step changes
  const startStepEvents = useCallback(
    (step: ChallengeStep) => {
      stepSchedulerRef.current.stop();
      stepSchedulerRef.current = createEventScheduler();
      stepStartTimeRef.current = Date.now();
      setStepStartedAt(Date.now());
      setHintState(createHintState());
      if (step.events.length > 0) {
        stepSchedulerRef.current.start(step.events, handleEvent);
        // Step advances happen inside Maya's talk pause; hold the clock until
        // the player has the editor back.
        if (isPaused(pauseRef.current)) stepSchedulerRef.current.pause();
      }
    },
    [handleEvent]
  );

  // Level timer expired. The main clock is the only timer — rush moments just
  // pour bonus time onto it — so its expiry always governs, even mid-rush.
  const handleTimerExpire = useCallback(() => {
    levelSchedulerRef.current.stop();
    stepSchedulerRef.current.stop();
    pauseRef.current = createPauseState();
    queuedEventsRef.current.length = 0;
    pendingMsgRef.current.length = 0;
    setWaitingForContinue(false);
    setExplainUsed(false);
    if (challenge.timer.gameOverOnExpiry) {
      const newHearts = loseHeart(heartsRef.current);
      setHearts(newHearts);
      setPhase("gameover");
      setStopped(true);
      trackTimerExpire(challenge.id, "main");
      trackHeartLost(challenge.id, newHearts, "timer_expired");
      trackGameOver(challenge.id, "timer_expired");
      recordActivity({ kind: "game_over", language, chapterId: challenge.id, stepId: currentStep.id, data: { cause: "timer_expired" } });
      onSaveRef.current?.({ xp: xpRef.current, level: levelRef.current, hearts: newHearts, library: libraryRef.current });
    } else {
      fireJeopardy("energy_drain");
      addMsg("SYS", "▸ TIME EXPIRED · jeopardy active", "dim");
    }
  }, [challenge.timer.gameOverOnExpiry, challenge.id, currentStep.id, language, fireJeopardy, addMsg, setStopped]);

  const beginMission = useCallback(() => {
    const now = Date.now();
    startTimeRef.current = now;
    setTimerStartMs(now);
    setStopped(false);

    addMsg("SYS", "▸ SIGNAL LOCKED · LOCAL", "dim");

    // Intro from the opening step's bank — the saved checkpoint's step when
    // a returning player resumes mid-chapter.
    const firstStep = challenge.steps[stepIndex] ?? challenge.steps[0];
    if (stepIndex > 0) {
      addMsg("SYS", `▸ CHECKPOINT RESTORED · STEP ${stepIndex + 1}/${challenge.steps.length} · ${firstStep.title}`, "dim");
    }
    const { reply } = callMayaEngine(
      firstStep.id,
      stepIndex > 0 ? "next step" : "i got your signal. i'm here.",
      false,
      true,
      false,
      0,
      language
    );
    addMayaChunked("MAYA", reply, "maya");

    // Grant AI tokens for chapter 03 (first time discovering the feature)
    if (challenge.id === "chapter-03" && !aiIntroShownRef.current) {
      aiIntroShownRef.current = true;
      setAiTokens(TOKEN_GRANT_CHAPTER_03);
      pendingMsgRef.current.push({
        from: "MAYA",
        text: "...wait. there's something else on this terminal.\n\na model. some kind of code assistant. it needs tokens to activate — i found " + TOKEN_GRANT_CHAPTER_03 + ". use them wisely.\n\npress the AI button if you want suggestions. each one costs a token.",
        type: "maya",
        animated: true,
      });
    }

    if (challenge.events.length > 0) {
      levelSchedulerRef.current.start(challenge.events, handleEvent);
    }
    startStepEvents(firstStep);
  }, [challenge, stepIndex, addMsg, addMayaChunked, handleEvent, startStepEvents, language, setStopped]);

  const startGame = useCallback((options?: { deferMission?: boolean }) => {
    // A new round is always new. Drafts used to silently restore code, attempts,
    // and a substep from an earlier visit; checkpoints are the only explicit retry.
    clearGameDraft(challenge.id);
    setPhase("playing");
    setSubmissionFeedback(null);
    if (!options?.deferMission) beginMission();
  }, [challenge.id, beginMission]);

  const sendChat = useCallback(() => {
    if (!chatInput.trim() || busy) return;
    if (jeopardy.chatLocked) {
      addMsg("SYS", "▸ chat locked · guard nearby", "dim");
      return;
    }
    const msg = chatInput.trim();
    setChatInput("");

    // A question always gets its answer before anything else happens. Hold the
    // clock *now* (not when the reply's typewriter happens to start) so a timed
    // step event that comes due in the meantime — the footsteps — queues behind
    // the answer instead of landing on top of it. If Maya was already paused on
    // a "continue", drop that prompt until the answer has finished typing so
    // the auto-continue can't resume the clock mid-reply.
    holdClock(true);

    addMsg("YOU", msg, "you");
    trackChatAsk(challenge.id, currentStep.id, msg);

    const { reply: keywordReply } = callMayaEngine(
      currentStep.id,
      msg,
      false,
      false,
      inRush,
      attempts,
      language
    );
    const answer = (reply: string) => {
      addMayaChunked("MAYA", reply, "maya", true);
      logChatMessage({
        step_id: currentStep.id,
        kind: "chat",
        user_message: msg,
        maya_reply: reply,
        is_complete: false,
        attempt: attempts,
      });
    };

    const bank = getStepBank(currentStep.id, language);
    if (!isJevStep(currentStep.id) || !bank) {
      answer(keywordReply);
      return;
    }
    // Act I: Jev reads what the player is really asking (and how stuck they
    // are) and picks which of Maya's authored answers fits. Any failure falls
    // straight back to the keyword reply.
    const firstError = getLanguageService(language).diagnose(code).find((d) => d.severity === "error");
    const diagnostic = firstError ? `line ${firstError.line}: ${firstError.message}` : null;
    void jevRouteHelp({ stepId: currentStep.id, language, message: msg, code, attempts })
      .then((decision) =>
        chooseHelpReply(decision, { bank, attempts, inRush, diagnostic, fallback: keywordReply }).reply
      )
      .catch(() => keywordReply)
      .then(answer);
  }, [chatInput, busy, currentStep, inRush, attempts, jeopardy.chatLocked, addMsg, addMayaChunked, language, challenge.id, holdClock, code]);

  // TEST: run the mission checks locally. Free — it isn't an attempt, doesn't
  // touch the first-try bonus, and Maya never sees it. The clock keeps running,
  // so time is its only cost. TRANSMIT is the one that counts.
  const testCode = useCallback(async () => {
    if (!code.trim() || busy || testing) return;
    setTesting(true);
    const ran = code;
    try {
      const { reply, report } = await callMayaEngineAsync(
        currentStep.id, ran, true, false, false, attempts, stepTestFor(currentStep), language
      );
      trackCodeTest(challenge.id, stepIndex, report?.passed ?? false);
      setSubmissionFeedback({
        ...buildSubmissionFeedback(ran, reply, currentStep.hints[0]?.text, language),
        source: "test",
        code: ran,
        ...(report ? { report } : {}),
      });
    } finally {
      setTesting(false);
    }
  }, [code, busy, testing, currentStep, attempts, language, challenge.id, stepIndex]);

  const submitCode = useCallback(async () => {
    if (!code.trim() || busy || testing) return;
    const isFirst = attempts === 0;
    const wasRush = inRush;
    setAttempts((a) => a + 1);
    setBusy(true);
    addMsg("YOU", `[ transmitting · ${currentStep.title} · attempt ${attempts + 1} ]`, "dim");
    trackCodeSubmit(challenge.id, stepIndex, attempts + 1, false); // success updated below if complete

    // Act I: ask Jev to judge the zen rules while the code compiles, so a
    // passing submission doesn't wait on it. Null (no key, timeout) → heuristics.
    const zenVerdictsPromise = isJevStep(currentStep.id)
      ? jevJudgeZen(currentStep.id, language, code).catch(() => null)
      : Promise.resolve(null);

    const { reply, isComplete, report } = await callMayaEngineAsync(
      currentStep.id,
      code,
      true,
      false,
      inRush,
      attempts,
      stepTestFor(currentStep),
      language
    );

    logChatMessage({
      step_id: currentStep.id,
      kind: "code",
      user_message: code,
      maya_reply: reply,
      is_complete: isComplete,
      attempt: attempts + 1,
    });
    recordActivity({
      kind: "submit",
      language,
      chapterId: challenge.id,
      stepId: currentStep.id,
      data: { success: isComplete, attempt: attempts + 1 },
    });

    if (isComplete) {
      setSubmissionFeedback(null);
      // Stop step-scoped events/rush. The rush bonus was already poured onto
      // the main clock when the rush fired, so clearing it here just drops the
      // red "rush" UI state.
      stepSchedulerRef.current.stop();
      if (wasRush) {
        setInRush(false);
      }

      // Award XP for this step
      const elapsed = (Date.now() - stepStartTimeRef.current) / 1000;
      const speedBonus = calculateSpeedXP(
        currentStep.xp.base,
        elapsed,
        currentStep.xp.parTimeSeconds * timingScale
      );
      // A clean transmit extends the combo; from two in a row it multiplies.
      const comboNow = nextCombo(comboRef.current, "clear");
      comboRef.current = comboNow;
      setCombo(comboNow);
      const bonus = comboBonus(comboNow);
      const earned = calculateTotalXP(
        currentStep.xp.base,
        isFirst,
        speedBonus,
        bonus.multiplier
      );
      if (bonus.label) showStreak(`${bonus.label} ${formatMultiplier(bonus.multiplier)}`);
      const masteredIds = getMasteredRuleIds(libraryRef.current);
      const zenVerdicts = (await zenVerdictsPromise) ?? undefined;
      const zenResult = analyzeZen(currentStep.id, code, masteredIds, language, zenVerdicts);
      const totalEarned = earned + zenResult.bonusXP;

      // Record zen results in library — only rules relevant to the player's code
      const zenOutcomes = evaluateZenRules(currentStep.id, code, language, zenVerdicts).filter((o) => o.relevant);
      // Computed eagerly (not in a setState updater) so the save below
      // persists exactly what the player now holds.
      const nextLibrary = recordZenResults(
        libraryRef.current,
        currentStep.id,
        zenOutcomes.map(({ rule: r, passed }) => ({
          id: r.id,
          principle: r.principle,
          jolt: r.jolt,
          suggestion: r.getSuggestion ? r.getSuggestion(code) : r.suggestion,
          bonusXP: r.bonusXP,
          passed,
        }))
      );
      libraryRef.current = nextLibrary;
      setLibrary(nextLibrary);

      // ★ cleared · ★ first try · ★ every relevant zen rule passed.
      const stars = starsFor({ firstTry: isFirst, cleanCode: zenOutcomes.every((o) => o.passed) });

      // The transmit cam plays what the program did before the reward card.
      setConsequence(
        currentStep.consequence
          ? buildConsequence(currentStep.consequence, report?.actual ?? currentStep.expectedOutput ?? "")
          : null,
      );

      trackCodeSubmit(challenge.id, stepIndex, attempts + 1, true);
      trackStepComplete(challenge.id, stepIndex, currentStep.id, totalEarned);
      recordActivity({ kind: "step_complete", language, chapterId: challenge.id, stepId: currentStep.id, data: { xp: totalEarned, attempts: attempts + 1 } });
      if (zenResult.bonusXP > 0) {
        trackZenBonus(challenge.id, currentStep.id, zenResult.bonusXP, zenResult.jolts.length);
      }

      // Getting it right buys time back on the clock — a tangible reward that
      // also eases the next step. Only meaningful mid-chapter (the clock stops
      // on chapter clear) and only when running out actually costs the player.
      const isLastStep = stepIndex >= challenge.steps.length - 1;
      const timeReward =
        isLastStep || !challenge.timer.gameOverOnExpiry || study
          ? 0
          : Math.round(
              (STEP_TIME_REWARD_SECONDS + (isFirst ? FIRST_TRY_TIME_REWARD_SECONDS : 0)) *
                timingScale
            );
      if (timeReward > 0) {
        setTimerBonusSeconds((prev) => prev + timeReward);
        trackTimerBonus(challenge.id, timeReward);
      }

      // The payoff: one card that says what was earned and why.
      setReward(buildReward({
        stepTitle: currentStep.title,
        stepIndex,
        totalSteps: challenge.steps.length,
        base: currentStep.xp.base,
        firstTry: isFirst,
        speedXP: speedBonus,
        zenXP: zenResult.bonusXP,
        timeBonusSeconds: timeReward,
        comboMultiplier: bonus.multiplier,
        stars,
      }));
      setXp((prev) => {
        const next = prev + totalEarned;
        const newLevel = calculateLevel(next);
        if (newLevel > level) {
          setLevel(newLevel);
          showStreak("LEVEL UP!");
        }
        return next;
      });

      // Persist the moment the step is cleared — not after the player taps
      // through Maya's debrief. Saving used to wait for that tap (and the
      // checkpoint was never saved at all), so leaving at the reward card lost
      // the step's XP and a reload restarted the chapter from its cutscene.
      const savedXp = xpRef.current + totalEarned;
      xpRef.current = savedXp;
      const nextStepIndex = stepIndex + 1;
      const chapterCleared = nextStepIndex >= challenge.steps.length;
      onSaveRef.current?.({
        xp: savedXp,
        level: calculateLevel(savedXp),
        hearts: heartsRef.current,
        library: nextLibrary,
        chapterId: challenge.id,
        stars: { stepId: currentStep.id, stars: stars.stars },
        ...(chapterCleared
          ? { completedChapter: challenge.chapter }
          : { checkpoint: { stepIndex: nextStepIndex, code } }),
      });


      // Chunked delivery: completion reply → zen → next step intro
      // Each chunk pauses for "continue" — no more setTimeout timing hacks
      addMayaChunked("MAYA", reply, "win");

      // Queue zen message chunks
      const missedXP = calculateMissedXP(currentStep.id, zenResult, code, language, zenVerdicts);
      const zenMsg = buildZenMessage(zenResult, missedXP, getLanguageService(language).label.toLowerCase());
      if (zenMsg) {
        const zenChunks = splitMayaMessage(zenMsg);
        for (let i = 0; i < zenChunks.length; i++) {
          pendingMsgRef.current.push({
            from: "MAYA",
            text: zenChunks[i],
            type: "zen",
            animated: true,
            onShow: i === 0 && zenResult.bonusXP > 0 ? () => showStreak("ZEN") : undefined,
          });
        }
      }

      // Queue step advance or chapter complete (already persisted above)
      if (!chapterCleared) {
        const nextStep = challenge.steps[nextStepIndex];
        const { reply: introReply } = callMayaEngine(
          nextStep.id, "next step", false, true, false, 0, language
        );
        // Queue step header (non-animated, triggers state transition)
        pendingMsgRef.current.push({
          from: "SYS",
          text: `▸ STEP ${nextStepIndex + 1}/${challenge.steps.length} · ${nextStep.title}`,
          type: "dim",
          animated: false,
          onShow: () => {
            setStepIndex(nextStepIndex);
            setAttempts(0);
            setSubmissionFeedback(null);
            syncPauseState(resetExplainForNewStep(pauseRef.current));
            if (nextStep.starterCode !== null) setCode(nextStep.starterCode);
            startStepEvents(nextStep);
            showStreak(`STEP ${nextStepIndex + 1}/${challenge.steps.length}`);
            // Reaching the final checkpoint of the variadic round pours two
            // extra minutes onto the single main clock, up front, so there's
            // room to finish the hardest step. One-time, guarded against replay.
            const isFinalCheckpoint = nextStepIndex === challenge.steps.length - 1;
            if (
              challenge.id === "chapter-03" &&
              !study &&
              isFinalCheckpoint &&
              !finalCheckpointBonusRef.current.has(nextStep.id)
            ) {
              finalCheckpointBonusRef.current.add(nextStep.id);
              const bonus = Math.round(120 * timingScale);
              setTimerBonusSeconds((prev) => prev + bonus);
              trackTimerBonus(challenge.id, bonus);
              const mins = Math.floor(bonus / 60);
              const secs = bonus % 60;
              const clk = mins > 0 ? `+${mins}:${String(secs).padStart(2, "0")}` : `+${secs}s`;
              addMsg("SYS", `▸ final checkpoint · ${clk} on the clock`, "dim");
            }
          },
        });
        // Queue intro message chunks
        for (const chunk of splitMayaMessage(introReply)) {
          pendingMsgRef.current.push({ from: "MAYA", text: chunk, type: "maya", animated: true });
        }
      } else {
        // All steps complete — chapter done (the reward card carries the moment)
        trackChapterComplete(challenge.id, challenge.chapter, totalEarned, Date.now() - startTimeRef.current);
        recordActivity({ kind: "chapter_complete", language, chapterId: challenge.id, stepId: currentStep.id, data: { xp: totalEarned } });

        // Zen lessons (learned + missed) are taught in the ZenDebrief screen
        // after the outro cinematic, not as chat chunks here. The chapter clear
        // (and its library) was already persisted when the step was cleared.
        pendingMsgRef.current.push({
          from: "SYS",
          text: null,
          type: "dim",
          animated: false,
          onShow: () => {
            clearGameDraft(challenge.id);
            levelSchedulerRef.current.stop();
            setStopped(true);
            if (twistData) {
              setTwist(twistData);
              setPhase("twist");
            } else {
              setPhase("win");
            }
            syncPauseState(createPauseState());
          },
        });
      }

      setBusy(false);
      return;
    }

    // A rejected attempt is feedback, not a cutscene. Keep the editor live so
    // the player can make the one fix and immediately try again. It breaks the combo.
    comboRef.current = nextCombo(comboRef.current, "miss");
    setCombo(comboRef.current);
    setSubmissionFeedback({
      ...buildSubmissionFeedback(code, reply, currentStep.hints[0]?.text, language),
      source: "transmit",
      code,
      ...(report ? { report } : {}),
    });
    addMsg("MAYA", reply, "err");
    setBusy(false);
  }, [
    code,
    busy,
    testing,
    attempts,
    inRush,
    currentStep,
    stepIndex,
    challenge,
    timingScale,
    level,
    twistData,
    addMsg,
    addMayaChunked,
    showStreak,
    startStepEvents,
    syncPauseState,
    language,
    setStopped,
    study,
  ]);

  const dismissTwist = useCallback(() => {
    setTwist(null);
    setPhase("win");
  }, []);

  const purchaseHeart = useCallback(() => {
    const result = buyHeart(hearts, xp);
    if (result) {
      setHearts(result.hearts);
      setXp(result.xp);
      trackHeartBuy(result.hearts, HEART_COST_XP);
    }
  }, [hearts, xp]);

  const addXP = useCallback((amount: number) => {
    setXp((prev) => prev + amount);
  }, []);

  // Reveal the next hint: pay XP, show it as a Maya message, log it.
  const revealHint = useCallback(() => {
    const result = revealNextHint(currentStep.hints, hintState, xpRef.current);
    if (!result.hint) return;
    setHintState(result.state);
    setXp(result.xp);
    trackHintReveal(challenge.id, currentStep.id, result.hint.level, result.hint.energyCost);
    recordActivity({ kind: "hint", language, chapterId: challenge.id, stepId: currentStep.id, data: { level: result.hint.level } });
    addMayaChunked("MAYA", `hint ${result.hint.level}: ${result.hint.text}`, "maya");
  }, [currentStep.hints, currentStep.id, hintState, challenge.id, addMayaChunked, language]);

  // Hazards count player-active time only: no rush siren the instant the
  // editor unlocks after a briefing.
  const onMayaTypingStart = useCallback(() => holdClock(), [holdClock]);

  const onMayaTypingEnd = useCallback(() => {
    const result = markTypingDone(pauseRef.current);
    if (!result) return;
    syncPauseState(result);
  }, [syncPauseState]);

  const flushQueuedEvents = useCallback(() => {
    const queued = queuedEventsRef.current.splice(0);
    for (const event of queued) {
      handleEvent(event);
    }
  }, [handleEvent]);

  // Mobile browsers commonly suspend the page for calls, app switches, and
  // lock-screen transitions. Compensate the level clock and defer events.
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) {
        if (phaseRef.current === "playing" && !timerStoppedRef.current) {
          backgroundPauseStartRef.current = Date.now();
          resumeAfterBackgroundRef.current = true;
          setStopped(true);
        }
        return;
      }

      const pausedAt = backgroundPauseStartRef.current;
      if (pausedAt === 0) return;
      backgroundPauseStartRef.current = 0;
      setTimerBonusSeconds((prev) => prev + (Date.now() - pausedAt) / 1000);
      if (resumeAfterBackgroundRef.current && !isPaused(pauseRef.current)) {
        setStopped(false);
      }
      resumeAfterBackgroundRef.current = false;
      flushQueuedEvents();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [flushQueuedEvents, setStopped]);

  const resumeFromPause = useCallback(() => {
    // Drain pending message chunks before actually resuming the timer
    if (pendingMsgRef.current.length > 0) {
      syncPauseState({ ...pauseRef.current, waitingForContinue: false });
      while (pendingMsgRef.current.length > 0) {
        const next = pendingMsgRef.current.shift()!;
        if (next.onShow) next.onShow();
        if (!next.text) continue; // action-only entry
        addMsg(next.from, next.text, next.type, next.animated);
        if (next.animated) return; // new pause cycle will start from TypeText callbacks
        // Non-animated: add it and keep draining
      }
      // All remaining items were non-animated — fall through to actual resume
    }

    const result = pureResume(pauseRef.current, Date.now());
    if (!result) return;
    syncPauseState(result.state);
    setTimerBonusSeconds((prev) => prev + result.bonusSeconds);
    setStopped(false);
    levelSchedulerRef.current.resume();
    stepSchedulerRef.current.resume();
    flushQueuedEvents();
  }, [syncPauseState, flushQueuedEvents, addMsg, setStopped]);

  const requestExplain = useCallback(() => {
    const result = pureRequestExplain(pauseRef.current, xp);
    if (!result) return;
    syncPauseState(result.state);
    setXp(result.newXP);
    trackChatExplain(challenge.id, currentStep.id);

    addMsg("YOU", "explain again", "you");
    const { reply } = callMayaEngine(
      currentStep.id,
      "explain again",
      false,
      false,
      inRush,
      attempts,
      language
    );
    addMayaChunked("MAYA", reply, "maya");
    // Maya will type again → onMayaTypingStart/End cycle repeats
  }, [xp, currentStep, inRush, attempts, addMsg, addMayaChunked, syncPauseState, language]);

  const retryFromCheckpoint = useCallback(() => {
    clearGameDraft(challenge.id);
    // A checkpoint is the mission start, not the chapter's opening. Re-enter
    // play directly so a loss never makes the player replay cinematics,
    // warm-ups, or beginner briefings.
    setPhase("playing");
    setMessages([{ id: `msg-${++msgIdCounter.current}`, from: "SYS", text: "▸ CHECKPOINT RESTORED · STEP 1", type: "dim", animated: false }]);
    setStepIndex(0);
    setCode(challenge.steps[0].starterCode ?? "");
    setChatInput("");
    setBusy(false);
    setAttempts(0);
    comboRef.current = 0;
    setCombo(0);
    setConsequence(null);
    setTab("code");
    setInRush(false);
    setPowerCut(false);
    setInterrupt(null);
    setTwist(null);
    setParticles([]);
    setStreaks([]);
    setTimerBonusSeconds(0);
    rushGrantedRef.current.clear();
    finalCheckpointBonusRef.current.clear();
    const now = Date.now();
    startTimeRef.current = now;
    setTimerStartMs(now);
    setStopped(false);
    setSubmissionFeedback(null);
    syncPauseState(createPauseState());
    pendingMsgRef.current.length = 0;

    const firstStep = challenge.steps[0];
    if (challenge.events.length > 0) {
      levelSchedulerRef.current.start(challenge.events, handleEvent);
    }
    startStepEvents(firstStep);

    setJeopardy((prev) => {
      const carried = createJeopardyState();
      for (const effect of prev.activeEffects) {
        if (effect === "guard_entered" || effect === "power_reduced" || effect === "signal_scramble") {
          carried.activeEffects.push(effect);
        }
      }
      if (prev.editorNarrow) carried.editorNarrow = true;
      if (prev.lineNumbersHidden) carried.lineNumbersHidden = true;
      if (prev.scrambleActive) {
        carried.scrambleActive = true;
        carried.scrambleIntervalMs = prev.scrambleIntervalMs * 2;
      }
      return carried;
    });
  }, [challenge.id, challenge.steps, challenge.events, handleEvent, startStepEvents, syncPauseState, setStopped]);

  // Full restart after being captured with no lives left: restore lives and
  // re-enter the mission from step 1. XP/library progress is kept.
  const restartGame = useCallback(() => {
    setHearts(INITIAL_HEARTS);
    onSaveRef.current?.({ xp: xpRef.current, level: levelRef.current, hearts: INITIAL_HEARTS, library: libraryRef.current });
    retryFromCheckpoint();
  }, [retryFromCheckpoint]);

  const state: GameState = {
    phase,
    messages,
    code,
    chatInput,
    busy,
    xp,
    level,
    attempts,
    inRush,
    powerCut,
    interrupt,
    twist,
    particles,
    streaks,
    tab,
    timerStartMs,
    timerLimitSeconds: effectiveTimeLimitSeconds,
    timerBonusSeconds,
    timerGameOver: challenge.timer.gameOverOnExpiry,
    timerStopped,
    jeopardy,
    currentStepIndex: stepIndex,
    totalSteps: challenge.steps.length,
    currentStep,
    hearts,
    canBuyHeart: canBuyHeart(hearts, xp),
    heartCostXP: HEART_COST_XP,
    gamePaused: isPaused(pauseRef.current),
    waitingForContinue,
    explainUsed,
    library,
    aiTokens,
    aiSuggestOpen,
    aiSuggestions: getAISuggestions(currentStep.id, language),
    hints: hintState,
    stepStartedAt,
    submissionFeedback,
    testing,
    reward,
    combo,
    consequence,
  };

  const actions: GameActions = {
    startGame,
    beginMission,
    sendChat,
    submitCode,
    setChatInput,
    setCode,
    setTab,
    dismissInterrupt: () => setInterrupt(null),
    dismissTwist,
    removeParticle: (id) =>
      setParticles((p) => p.filter((x) => x.id !== id)),
    removeStreak: (id) =>
      setStreaks((s) => s.filter((x) => x.id !== id)),
    retryFromCheckpoint,
    restartGame,
    handleTimerExpire,
    purchaseHeart,
    addXP,
    onMayaTypingStart,
    onMayaTypingEnd,
    resumeFromPause,
    requestExplain,
    openAISuggest: () => {
      if (canUseAI(aiTokens)) {
        trackAISuggestOpen(challenge.id, currentStep.id);
        setAiSuggestOpen(true);
      }
    },
    closeAISuggest: () => setAiSuggestOpen(false),
    revealHint,
    dismissReward: () => setReward(null),
    dismissConsequence: () => setConsequence(null),
    dismissSubmissionFeedback: () => setSubmissionFeedback(null),
    testCode,
    useAISuggestion: (suggestion: AISuggestion) => {
      const newTokens = useToken(aiTokens);
      if (newTokens === null) return;
      trackAISuggestUse(challenge.id, currentStep.id, suggestion.label, newTokens);
      setAiTokens(newTokens);
      // Insert snippet at cursor (append to code)
      setCode((prev) => {
        // If code ends with newline, insert directly; otherwise add newline first
        const separator = prev.endsWith("\n") ? "" : "\n";
        return prev + separator + suggestion.code + "\n";
      });
      setAiSuggestOpen(false);
      addMsg("SYS", `AI ASSIST · ${suggestion.label} · ${newTokens} tokens remaining`, "dim");
    },
  };

  return [state, actions];
}
